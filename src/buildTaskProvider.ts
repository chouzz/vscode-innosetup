import * as vscode from 'vscode';
import * as path from 'path';
import * as cp from 'child_process';
import { getInnoSetupConfig, PROBLEM_MATCHERS, resolveWorkspaceFolder } from './config';
import * as telemetry from './telemetry';

export interface BuildTaskDefinition extends vscode.TaskDefinition {
    type: string;
    label?: string;
    command?: string;
    args?: string[];
    options?: cp.ExecOptions;
    detail?: string;
}

interface TaskBuildOptions {
    compilerPath: string;
    args: string[];
    definition?: BuildTaskDefinition;
    scope: vscode.WorkspaceFolder | vscode.TaskScope;
    label?: string;
    cwd?: string;
    problemMatchers?: string[];
    detail?: string;
    group?: vscode.TaskGroup;
}

export class BuildTaskProvider implements vscode.TaskProvider {
    static buildScriptType = 'innosetup-build';
    static buildSourceStr = 'innosetup';

    public provideTasks(_token?: vscode.CancellationToken): vscode.ProviderResult<vscode.Task[]> {
        telemetry.sendTelemetryEvent('innosetup.tasks.provideTasks');

        const editor = vscode.window.activeTextEditor;
        const workspaceFolder = resolveWorkspaceFolder(editor?.document.uri);
        const config = getInnoSetupConfig(workspaceFolder?.uri);

        const isInnoDoc = Boolean(
            editor &&
                (editor.document.languageId === 'innosetup' ||
                    path.extname(editor.document.fileName).toLowerCase() === '.iss'),
        );

        if (!isInnoDoc && !config.scriptPath) {
            return [];
        }

        const args = [config.scriptPath ?? '${file}'];
        return [
            this.createTask({
                compilerPath: config.pathToIscc,
                args,
                scope: workspaceFolder ?? vscode.TaskScope.Workspace,
            }),
        ];
    }

    public resolveTask(task: vscode.Task, _token?: vscode.CancellationToken): vscode.ProviderResult<vscode.Task> {
        telemetry.sendTelemetryEvent('innosetup.tasks.resolveTask');

        if (task.definition.type !== BuildTaskProvider.buildScriptType) {
            return undefined;
        }

        const def = task.definition as BuildTaskDefinition;
        const scope = task.scope ?? vscode.TaskScope.Workspace;
        const scopeUri = typeof scope === 'object' && 'uri' in scope ? scope.uri : undefined;
        const config = getInnoSetupConfig(scopeUri);

        const compilerPath = def.command?.trim() || config.pathToIscc;
        const args = def.args && def.args.length > 0 ? def.args : [config.scriptPath ?? '${file}'];
        const label = def.label?.trim() || task.name || 'compile script';
        const cwd =
            typeof def.options?.cwd === 'string' && def.options.cwd.trim() ? def.options.cwd : '${workspaceFolder}';
        const detail = def.detail ?? task.detail ?? `compiler: ${compilerPath}`;
        const problemMatchers =
            task.problemMatchers && task.problemMatchers.length > 0 ? task.problemMatchers : [...PROBLEM_MATCHERS];

        return this.createTask({
            compilerPath,
            args,
            definition: def,
            scope,
            label,
            cwd,
            problemMatchers,
            detail,
            group: task.group ?? vscode.TaskGroup.Build,
        });
    }

    private createTask(options: TaskBuildOptions): vscode.Task {
        const label = options.label ?? 'compile script';
        const cwd = options.cwd ?? '${workspaceFolder}';
        const definition: BuildTaskDefinition = options.definition ?? {
            type: BuildTaskProvider.buildScriptType,
            label,
            command: options.compilerPath,
            args: options.args,
            options: { cwd },
        };
        const problemMatchers = options.problemMatchers ?? [...PROBLEM_MATCHERS];

        const task = new vscode.Task(
            definition,
            options.scope,
            label,
            BuildTaskProvider.buildSourceStr,
            new vscode.ShellExecution(options.compilerPath, options.args, { cwd }),
            problemMatchers,
        );
        task.group = options.group ?? vscode.TaskGroup.Build;
        task.detail = options.detail ?? `compiler: ${options.compilerPath}`;

        return task;
    }
}
