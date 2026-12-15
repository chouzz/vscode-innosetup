import {
    getVscodeMockState,
    resetVscodeMock,
    setActiveTextEditor,
    setConfigValues,
    setWorkspaceFolders,
} from './helpers/vscodeMock';
import { afterEach, beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { createTask, mergeTasksJson, MergeTasksResult } from '../../src/task';

function expectTaskContent(result: MergeTasksResult, expectedStatus: 'created' | 'merged'): string {
    assert.equal(result.status, expectedStatus);
    if (result.status !== expectedStatus) {
        assert.fail(`Expected status ${expectedStatus}, got ${result.status}`);
    }
    return result.content;
}

describe('task.mergeTasksJson', () => {
    it('creates fresh tasks.json with problemMatcher and ${file} default arg', () => {
        const content = expectTaskContent(mergeTasksJson(undefined, 'ISCC.exe'), 'created');
        const parsed = JSON.parse(content) as {
            version: string;
            tasks: Array<Record<string, unknown>>;
        };
        assert.equal(parsed.version, '2.0.0');
        assert.equal(parsed.tasks.length, 1);
        assert.deepEqual(parsed.tasks[0], {
            label: 'Inno Setup: Compile Script',
            type: 'process',
            command: 'ISCC.exe',
            args: ['${file}'],
            presentation: { reveal: 'always', echo: false },
            problemMatcher: ['$innosetup-6-error', '$innosetup-5-error', '$innosetup-5-warning'],
            group: { kind: 'build', isDefault: true },
        });
    });

    it('uses configured scriptPath when provided and ignores blank whitespace', () => {
        const withPathContent = expectTaskContent(
            mergeTasksJson(undefined, 'C:\\Inno\\ISCC.exe', ' installer/main.iss '),
            'created',
        );
        const parsedWithPath = JSON.parse(withPathContent) as { tasks: Array<{ args: string[] }> };
        assert.deepEqual(parsedWithPath.tasks[0].args, ['installer/main.iss']);

        const withBlankContent = expectTaskContent(mergeTasksJson(undefined, 'ISCC.exe', '   '), 'created');
        const parsedWithBlank = JSON.parse(withBlankContent) as { tasks: Array<{ args: string[] }> };
        assert.deepEqual(parsedWithBlank.tasks[0].args, ['${file}']);
    });

    it('merges into existing tasks.json while preserving other tasks and top-level fields', () => {
        const existing = JSON.stringify(
            {
                version: '2.0.0',
                presentation: { clear: true },
                tasks: [
                    {
                        label: 'npm: test',
                        type: 'shell',
                        command: 'npm test',
                    },
                ],
            },
            null,
            2,
        );

        const content = expectTaskContent(mergeTasksJson(existing, 'ISCC.exe'), 'merged');
        const parsed = JSON.parse(content) as {
            version: string;
            presentation: { clear: boolean };
            tasks: Array<Record<string, unknown>>;
        };
        assert.deepEqual(parsed.presentation, { clear: true });
        assert.equal(parsed.tasks.length, 2);
        assert.equal(parsed.tasks[0].label, 'npm: test');
        assert.equal(parsed.tasks[1].label, 'Inno Setup: Compile Script');
        assert.deepEqual(parsed.tasks[1].group, { kind: 'build', isDefault: true });
    });

    it('uses non-default build group when another default build task already exists', () => {
        const existing = JSON.stringify({
            version: '2.0.0',
            tasks: [
                {
                    label: 'Build App',
                    type: 'shell',
                    command: 'npm run build',
                    group: { kind: 'build', isDefault: true },
                },
            ],
        });

        const content = expectTaskContent(mergeTasksJson(existing, 'ISCC.exe'), 'merged');
        const parsed = JSON.parse(content) as { tasks: Array<Record<string, unknown>> };
        assert.equal(parsed.tasks[1].group, 'build');
    });

    it('returns already-exists when Inno Setup Compile Script or innosetup-build task exists', () => {
        const byLabel = JSON.stringify({
            version: '2.0.0',
            tasks: [{ label: 'Inno Setup: Compile Script', type: 'process', command: 'ISCC.exe' }],
        });
        assert.deepEqual(mergeTasksJson(byLabel, 'ISCC.exe'), { status: 'already-exists' });

        const byType = JSON.stringify({
            version: '2.0.0',
            tasks: [{ label: 'compile script', type: 'innosetup-build', command: 'ISCC.exe' }],
        });
        assert.deepEqual(mergeTasksJson(byType, 'ISCC.exe'), { status: 'already-exists' });
    });

    it('returns unparseable for JSONC with comments or invalid JSON', () => {
        const jsonc = `{
  // User comment that must not be stripped
  "version": "2.0.0",
  "tasks": []
}`;
        assert.deepEqual(mergeTasksJson(jsonc, 'ISCC.exe'), { status: 'unparseable' });
        assert.deepEqual(mergeTasksJson('{ invalid json', 'ISCC.exe'), { status: 'unparseable' });
        assert.deepEqual(mergeTasksJson('[]', 'ISCC.exe'), { status: 'unparseable' });
        assert.deepEqual(mergeTasksJson('{"tasks": "not-an-array"}', 'ISCC.exe'), { status: 'unparseable' });
    });
});

describe('task.createTask', () => {
    let tempDirs: string[] = [];

    function createTempWorkspace(): string {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vscode-innosetup-task-'));
        tempDirs.push(dir);
        return dir;
    }

    beforeEach(() => {
        resetVscodeMock();
    });

    afterEach(() => {
        for (const dir of tempDirs) {
            fs.rmSync(dir, { recursive: true, force: true });
        }
        tempDirs = [];
    });

    it('shows error when no workspace folder is open', async () => {
        await createTask();
        const state = getVscodeMockState();
        assert.equal(state.messages.length, 1);
        assert.equal(state.messages[0].level, 'error');
    });

    it('creates .vscode/tasks.json in a fresh workspace', async () => {
        const root = createTempWorkspace();
        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setConfigValues({ pathToIscc: 'ISCC.exe', alwaysOpenBuildTask: true });

        await createTask();

        const tasksFile = path.join(root, '.vscode', 'tasks.json');
        assert.equal(fs.existsSync(tasksFile), true);
        const parsed = JSON.parse(fs.readFileSync(tasksFile, 'utf8')) as { tasks: Array<{ label: string }> };
        assert.equal(parsed.tasks.length, 1);
        assert.equal(parsed.tasks[0].label, 'Inno Setup: Compile Script');
        assert.deepEqual(getVscodeMockState().shownDocuments, [tasksFile]);
    });

    it('leaves commented tasks.json untouched on disk and shows a warning', async () => {
        const root = createTempWorkspace();
        const dotVscode = path.join(root, '.vscode');
        fs.mkdirSync(dotVscode, { recursive: true });
        const tasksFile = path.join(dotVscode, 'tasks.json');
        const originalContent = '{\n  // Keep my comment!\n  "version": "2.0.0",\n  "tasks": []\n}\n';
        fs.writeFileSync(tasksFile, originalContent, 'utf8');

        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setConfigValues({ alwaysOpenBuildTask: false });

        await createTask();

        assert.equal(fs.readFileSync(tasksFile, 'utf8'), originalContent);
        const state = getVscodeMockState();
        assert.equal(state.messages.length, 1);
        assert.equal(state.messages[0].level, 'warning');
        assert.deepEqual(state.shownDocuments, []);
    });

    it('preserves existing valid tasks while appending the Inno Setup task', async () => {
        const root = createTempWorkspace();
        const dotVscode = path.join(root, '.vscode');
        fs.mkdirSync(dotVscode, { recursive: true });
        const tasksFile = path.join(dotVscode, 'tasks.json');
        fs.writeFileSync(
            tasksFile,
            JSON.stringify({
                version: '2.0.0',
                tasks: [{ label: 'Existing Task', type: 'shell', command: 'echo hi' }],
            }),
            'utf8',
        );

        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setConfigValues({ pathToIscc: 'ISCC.exe', alwaysOpenBuildTask: false });

        await createTask();

        const parsed = JSON.parse(fs.readFileSync(tasksFile, 'utf8')) as {
            tasks: Array<{ label: string }>;
        };
        assert.deepEqual(
            parsed.tasks.map((t) => t.label),
            ['Existing Task', 'Inno Setup: Compile Script'],
        );
    });

    it('does not modify tasks.json and shows info message when task already exists', async () => {
        const root = createTempWorkspace();
        const dotVscode = path.join(root, '.vscode');
        fs.mkdirSync(dotVscode, { recursive: true });
        const tasksFile = path.join(dotVscode, 'tasks.json');
        const original = JSON.stringify({
            version: '2.0.0',
            tasks: [{ label: 'Inno Setup: Compile Script', type: 'process', command: 'custom-iscc' }],
        });
        fs.writeFileSync(tasksFile, original, 'utf8');

        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setConfigValues({ alwaysOpenBuildTask: false });

        await createTask();

        assert.equal(fs.readFileSync(tasksFile, 'utf8'), original);
        const state = getVscodeMockState();
        assert.equal(state.messages.length, 1);
        assert.equal(state.messages[0].level, 'info');
    });

    it('targets the workspace folder containing the active editor in multi-root workspaces', async () => {
        const rootA = createTempWorkspace();
        const rootB = createTempWorkspace();
        const activeFile = path.join(rootB, 'setup.iss');
        setWorkspaceFolders([{ uri: { fsPath: rootA } }, { uri: { fsPath: rootB } }]);
        setActiveTextEditor({
            document: {
                uri: { fsPath: activeFile },
                fileName: activeFile,
                save: async () => true,
            },
        });
        setConfigValues({ alwaysOpenBuildTask: false });

        await createTask();

        assert.equal(fs.existsSync(path.join(rootA, '.vscode', 'tasks.json')), false);
        assert.equal(fs.existsSync(path.join(rootB, '.vscode', 'tasks.json')), true);
    });
});
