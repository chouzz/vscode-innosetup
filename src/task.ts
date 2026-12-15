import * as vscode from 'vscode';

import { promises as fs } from 'fs';
import { join } from 'path';
import { getConfig } from './util';

export interface InnoSetupTaskConfig {
    label: string;
    type: string;
    command: string;
    args: string[];
    presentation: {
        reveal: string;
        echo: boolean;
    };
    problemMatcher: string[];
    group: { kind: string; isDefault: boolean } | string;
}

export type MergeTasksResult =
    | { status: 'created'; content: string }
    | { status: 'merged'; content: string }
    | { status: 'already-exists' }
    | { status: 'unparseable' };

function buildInnoSetupTask(pathToIscc: string, scriptPath?: string, isDefault = true): InnoSetupTaskConfig {
    const trimmedScript = scriptPath?.trim();
    return {
        label: 'Inno Setup: Compile Script',
        type: 'process',
        command: pathToIscc,
        args: [trimmedScript ? trimmedScript : '${file}'],
        presentation: {
            reveal: 'always',
            echo: false,
        },
        problemMatcher: ['$innosetup-6-error', '$innosetup-5-error', '$innosetup-5-warning'],
        group: isDefault ? { kind: 'build', isDefault: true } : 'build',
    };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergeTasksJson(
    existingContent: string | undefined,
    pathToIscc: string,
    scriptPath?: string,
): MergeTasksResult {
    if (existingContent === undefined) {
        const taskFile = {
            version: '2.0.0',
            tasks: [buildInnoSetupTask(pathToIscc, scriptPath, true)],
        };
        return {
            status: 'created',
            content: `${JSON.stringify(taskFile, null, 2)}\n`,
        };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(existingContent);
    } catch {
        return { status: 'unparseable' };
    }

    if (!isRecord(parsed)) {
        return { status: 'unparseable' };
    }

    if (parsed.tasks !== undefined && !Array.isArray(parsed.tasks)) {
        return { status: 'unparseable' };
    }

    const tasks: unknown[] = Array.isArray(parsed.tasks) ? parsed.tasks : [];

    const hasExistingInnoTask = tasks.some(
        (task) => isRecord(task) && (task.label === 'Inno Setup: Compile Script' || task.type === 'innosetup-build'),
    );
    if (hasExistingInnoTask) {
        return { status: 'already-exists' };
    }

    const hasDefaultBuildTask = tasks.some(
        (task) => isRecord(task) && isRecord(task.group) && task.group.kind === 'build' && task.group.isDefault === true,
    );

    const newTask = buildInnoSetupTask(pathToIscc, scriptPath, !hasDefaultBuildTask);
    const merged = {
        ...parsed,
        tasks: [...tasks, newTask],
    };

    return {
        status: 'merged',
        content: `${JSON.stringify(merged, null, 2)}\n`,
    };
}

async function readExistingTasksFile(filePath: string): Promise<string | undefined> {
    try {
        return await fs.readFile(filePath, 'utf8');
    } catch (error) {
        if (error instanceof Error && (error as NodeJS.ErrnoException).code === 'ENOENT') {
            return undefined;
        }
        throw error;
    }
}

async function createTask(): Promise<void> {
    const activeUri = vscode.window.activeTextEditor?.document.uri;
    const workspaceFolder =
        (activeUri ? vscode.workspace.getWorkspaceFolder(activeUri) : undefined) ??
        vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
        vscode.window.showErrorMessage(
            'Task support is only available when working on a workspace folder. It is not available when editing single files.',
        );
        return;
    }

    const alwaysOpenBuildTask = getConfig<boolean>('alwaysOpenBuildTask', true);
    const pathToIscc = getConfig<string>('pathToIscc', 'ISCC.exe');
    const scriptPath = getConfig<string>('scriptPath');

    const dotFolder: string = join(workspaceFolder.uri.fsPath, '.vscode');
    const buildFile: string = join(dotFolder, 'tasks.json');

    let existingContent: string | undefined;
    try {
        existingContent = await readExistingTasksFile(buildFile);
    } catch (error) {
        vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error));
        return;
    }

    const result = mergeTasksJson(existingContent, pathToIscc, scriptPath);

    if (result.status === 'unparseable') {
        vscode.window.showWarningMessage(
            'Existing .vscode/tasks.json could not be updated automatically (it may contain comments or invalid JSON). Please add the Inno Setup task manually.',
        );
    } else if (result.status === 'already-exists') {
        vscode.window.showInformationMessage('An Inno Setup build task already exists in .vscode/tasks.json.');
    } else {
        try {
            await fs.mkdir(dotFolder, { recursive: true });
            await fs.writeFile(buildFile, result.content, 'utf8');
        } catch (error) {
            vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error));
            return;
        }
    }

    if (alwaysOpenBuildTask === false) {
        return;
    }

    // Open tasks.json
    const doc = await vscode.workspace.openTextDocument(buildFile);
    vscode.window.showTextDocument(doc);
}

export { buildInnoSetupTask, createTask, mergeTasksJson };
