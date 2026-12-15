import {
    resetVscodeMock,
    setActiveTextEditor,
    setConfigValues,
    setScopedConfigValues,
    setWorkspaceFolders,
} from './helpers/vscodeMock';
import { beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as path from 'path';
import * as vscode from 'vscode';
import { BuildTaskDefinition, BuildTaskProvider } from '../../src/buildTaskProvider';
import { PROBLEM_MATCHERS } from '../../src/config';

describe('BuildTaskProvider', () => {
    beforeEach(() => {
        resetVscodeMock();
    });

    it('returns empty tasks when no editor and no scriptPath, or on non-Inno files without scriptPath', () => {
        const provider = new BuildTaskProvider();
        assert.deepEqual(provider.provideTasks(), []);

        setActiveTextEditor({
            document: {
                uri: { fsPath: '/ws/notes.txt' },
                fileName: '/ws/notes.txt',
                languageId: 'plaintext',
                save: async () => true,
            },
        });
        assert.deepEqual(provider.provideTasks(), []);
    });

    it('provides task for .iss files and dynamically reflects config and active file changes without stale cache', () => {
        const provider = new BuildTaskProvider();
        const root = path.resolve('/ws/app');
        const issFile = path.join(root, 'setup.iss');
        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setActiveTextEditor({
            document: {
                uri: { fsPath: issFile },
                fileName: issFile,
                languageId: 'innosetup',
                save: async () => true,
            },
        });
        setConfigValues({ pathToIscc: 'C:\\Inno5\\ISCC.exe' });

        const firstTasks = provider.provideTasks() as vscode.Task[];
        assert.equal(firstTasks.length, 1);
        const firstExec = firstTasks[0].execution as vscode.ShellExecution;
        assert.equal(firstExec.command, undefined);
        assert.equal((firstExec as unknown as { commandLine: string }).commandLine, 'C:\\Inno5\\ISCC.exe');
        assert.deepEqual(firstExec.args, ['${file}']);
        assert.equal(firstTasks[0].detail, 'compiler: C:\\Inno5\\ISCC.exe');
        assert.deepEqual(firstTasks[0].problemMatchers, PROBLEM_MATCHERS);

        // Update pathToIscc & scriptPath and verify provideTasks does not serve cached values
        setConfigValues({ pathToIscc: 'C:\\Inno6\\ISCC.exe', scriptPath: 'installer/main.iss' });
        const secondTasks = provider.provideTasks() as vscode.Task[];
        assert.equal(secondTasks.length, 1);
        const secondExec = secondTasks[0].execution as unknown as { commandLine: string; args: string[] };
        assert.equal(secondExec.commandLine, 'C:\\Inno6\\ISCC.exe');
        assert.deepEqual(secondExec.args, ['installer/main.iss']);

        // Clear scriptPath and switch to a non-.iss file -> must return []
        setConfigValues({ pathToIscc: 'C:\\Inno6\\ISCC.exe' });
        setActiveTextEditor({
            document: {
                uri: { fsPath: path.join(root, 'README.md') },
                fileName: path.join(root, 'README.md'),
                languageId: 'markdown',
                save: async () => true,
            },
        });
        assert.deepEqual(provider.provideTasks(), []);
    });

    it('provides task with scriptPath when editing a .pas file or when no editor is active', () => {
        const provider = new BuildTaskProvider();
        setConfigValues({ pathToIscc: 'ISCC.exe', scriptPath: 'setup/main.iss' });

        // No active editor
        const noEditorTasks = provider.provideTasks() as vscode.Task[];
        assert.equal(noEditorTasks.length, 1);
        assert.deepEqual((noEditorTasks[0].execution as unknown as { args: string[] }).args, ['setup/main.iss']);

        // Editing helper .pas file
        setActiveTextEditor({
            document: {
                uri: { fsPath: '/ws/setup/helper.pas' },
                fileName: '/ws/setup/helper.pas',
                languageId: 'pascal',
                save: async () => true,
            },
        });
        const pasTasks = provider.provideTasks() as vscode.Task[];
        assert.equal(pasTasks.length, 1);
        assert.deepEqual((pasTasks[0].execution as unknown as { args: string[] }).args, ['setup/main.iss']);
    });

    it('resolveTask preserves user definition fields, identity, scope, detail, and problemMatchers', () => {
        const provider = new BuildTaskProvider();
        const folderScope = { uri: { fsPath: path.resolve('/ws/proj') }, name: 'proj', index: 0 } as vscode.WorkspaceFolder;
        const userDef: BuildTaskDefinition = {
            type: BuildTaskProvider.buildScriptType,
            label: 'Custom Build',
            command: '/custom/ISCC.exe',
            args: ['/Qp', 'installer.iss'],
            options: { cwd: '${workspaceFolder}/installer' },
            detail: 'Custom Inno Build',
        };
        const inputTask = new vscode.Task(
            userDef,
            folderScope,
            'Custom Build',
            'Workspace',
            undefined,
            ['$innosetup-6-error'],
        );

        const resolved = provider.resolveTask(inputTask) as vscode.Task;
        assert.ok(resolved);
        assert.equal(resolved.definition, userDef);
        assert.equal(resolved.name, 'Custom Build');
        assert.equal(resolved.scope, folderScope);
        assert.equal(resolved.detail, 'Custom Inno Build');
        assert.deepEqual(resolved.problemMatchers, ['$innosetup-6-error']);

        const exec = resolved.execution as unknown as {
            commandLine: string;
            args: string[];
            options: { cwd?: string };
        };
        assert.equal(exec.commandLine, '/custom/ISCC.exe');
        assert.deepEqual(exec.args, ['/Qp', 'installer.iss']);
        assert.equal(exec.options.cwd, '${workspaceFolder}/installer');
    });

    it('resolveTask fills missing fields from scoped config defaults and ignores unrelated task types', () => {
        const provider = new BuildTaskProvider();
        const folderPath = path.resolve('/ws/scoped');
        const folderScope = { uri: { fsPath: folderPath }, name: 'scoped', index: 0 } as vscode.WorkspaceFolder;
        setScopedConfigValues(folderPath, {
            pathToIscc: '/opt/inno/ISCC.exe',
            scriptPath: 'build/app.iss',
        });

        const minimalDef: BuildTaskDefinition = { type: BuildTaskProvider.buildScriptType };
        const minimalTask = new vscode.Task(minimalDef, folderScope, 'Build Installer', 'Workspace');
        const resolved = provider.resolveTask(minimalTask) as vscode.Task;

        assert.ok(resolved);
        assert.equal(resolved.definition, minimalDef);
        assert.equal(resolved.name, 'Build Installer');
        assert.deepEqual(resolved.problemMatchers, PROBLEM_MATCHERS);
        assert.equal(resolved.detail, 'compiler: /opt/inno/ISCC.exe');

        const exec = resolved.execution as unknown as {
            commandLine: string;
            args: string[];
            options: { cwd?: string };
        };
        assert.equal(exec.commandLine, '/opt/inno/ISCC.exe');
        assert.deepEqual(exec.args, ['build/app.iss']);
        assert.equal(exec.options.cwd, '${workspaceFolder}');

        const unrelatedTask = new vscode.Task({ type: 'shell' }, vscode.TaskScope.Workspace, 'Other', 'Workspace');
        assert.equal(provider.resolveTask(unrelatedTask), undefined);
    });
});
