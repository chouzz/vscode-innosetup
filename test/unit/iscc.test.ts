import {
    getVscodeMockState,
    resetVscodeMock,
    setActiveTextEditor,
    setConfigValues,
    setTextDocuments,
    setWorkspaceFolders,
} from './helpers/vscodeMock';
import { beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as path from 'path';
import { InnoSetupChannel } from '../../src/channel';
import { build, getScriptFile } from '../../src/iscc';
import { extractOutfileFromOutput } from '../../src/util';

describe('util.extractOutfileFromOutput', () => {
    it('extracts executable path from single chunk output', () => {
        const output = 'Resulting Setup program filename is:\nC:\\dist\\mysetup.exe';
        assert.equal(extractOutfileFromOutput(output, () => true), 'C:\\dist\\mysetup.exe');
    });

    it('extracts executable path across concatenated stdout chunks and trailing lines', () => {
        const chunk1 = 'Creating setup files\r\nResulting Setup program filename is:\r\nC:\\Program ';
        const chunk2 = 'Files\\My App\\Output\\setup.exe   \r\nSuccessful compile (1.234 sec).\r\n';
        assert.equal(
            extractOutfileFromOutput(chunk1 + chunk2, (file) => file === 'C:\\Program Files\\My App\\Output\\setup.exe'),
            'C:\\Program Files\\My App\\Output\\setup.exe',
        );
    });

    it('supports Unix LF line endings', () => {
        const output = 'Compiling...\nResulting Setup program filename is:\n/tmp/out/setup.exe\nDone.\n';
        assert.equal(extractOutfileFromOutput(output, () => true), '/tmp/out/setup.exe');
    });

    it('returns empty string when fileExists returns false', () => {
        const output = 'Resulting Setup program filename is:\nC:\\dist\\missing.exe\n';
        assert.equal(extractOutfileFromOutput(output, () => false), '');
    });

    it('returns empty string without throwing when pattern is absent or fileExists throws', () => {
        assert.equal(extractOutfileFromOutput('Some unrelated compiler output', () => true), '');
        assert.equal(
            extractOutfileFromOutput('Resulting Setup program filename is:\nC:\\dist\\setup.exe\n', () => {
                throw new Error('EACCES');
            }),
            '',
        );
    });
});

describe('iscc.getScriptFile', () => {
    it('returns activeFile when scriptPath is unset or whitespace', () => {
        assert.equal(getScriptFile('/ws/app.iss'), '/ws/app.iss');
        assert.equal(getScriptFile('/ws/app.iss', '   '), '/ws/app.iss');
    });

    it('returns absolute scriptPath as-is', () => {
        const absPath = path.resolve('/other/main.iss');
        assert.equal(getScriptFile('/ws/sub.pas', absPath, '/ws'), absPath);
    });

    it('joins relative scriptPath with workspaceRoot when provided', () => {
        assert.equal(
            getScriptFile('/ws/src/helper.pas', 'installer/main.iss', '/ws'),
            path.join('/ws', 'installer/main.iss'),
        );
    });

    it('falls back to activeFile directory when workspaceRoot is omitted', () => {
        assert.equal(
            getScriptFile('/ws/installer/helper.pas', 'main.iss'),
            path.join('/ws/installer', 'main.iss'),
        );
    });
});

describe('channel.InnoSetupChannel', () => {
    beforeEach(() => {
        resetVscodeMock();
    });

    it('reads alwaysShowOutput dynamically without caching constructor value', () => {
        const channel = new InnoSetupChannel();
        setConfigValues({ alwaysShowOutput: false });
        channel.appendLine('quiet line');
        assert.equal(getVscodeMockState().outputShown, false);

        setConfigValues({ alwaysShowOutput: true });
        channel.append('loud chunk');
        assert.equal(getVscodeMockState().outputShown, true);
    });
});

describe('iscc.build', () => {
    beforeEach(() => {
        resetVscodeMock();
    });

    it('saves dirty target scriptPath and handles missing compiler ENOENT without crashing', async () => {
        let activeSaved = false;
        let targetSaved = false;
        const root = path.resolve('/tmp/innosetup-project');
        const activeFile = path.join(root, 'helpers.pas');
        const targetFile = path.join(root, 'main.iss');

        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setConfigValues({
            pathToIscc: '__nonexistent_iscc_compiler_for_test__',
            scriptPath: 'main.iss',
            showNotifications: true,
            alwaysShowOutput: false,
        });
        setActiveTextEditor({
            document: {
                uri: { fsPath: activeFile },
                fileName: activeFile,
                isDirty: true,
                save: async () => {
                    activeSaved = true;
                    return true;
                },
            },
        });
        setTextDocuments([
            {
                uri: { fsPath: targetFile },
                fileName: targetFile,
                isDirty: true,
                save: async () => {
                    targetSaved = true;
                    return true;
                },
            },
        ]);

        const channel = new InnoSetupChannel();
        await build(channel);

        assert.equal(activeSaved, true);
        assert.equal(targetSaved, true);
        const state = getVscodeMockState();
        assert.equal(state.outputShown, true);
        assert.equal(state.messages.length, 1);
        assert.equal(state.messages[0].level, 'error');
        assert.match(state.messages[0].message, /Unable to start ISCC compiler/);
    });

    it('aborts compilation if saving active document returns false', async () => {
        setActiveTextEditor({
            document: {
                uri: { fsPath: '/tmp/setup.iss' },
                fileName: '/tmp/setup.iss',
                isDirty: true,
                save: async () => false,
            },
        });
        setConfigValues({ pathToIscc: '__nonexistent_iscc_compiler_for_test__' });

        const channel = new InnoSetupChannel();
        await build(channel);

        const state = getVscodeMockState();
        assert.equal(state.outputClearedCount, 0);
        assert.equal(state.messages.length, 0);
    });

    it('compiles configured scriptPath even when activeTextEditor is undefined', async () => {
        let targetSaved = false;
        const root = path.resolve('/tmp/innosetup-project');
        const targetFile = path.join(root, 'main.iss');

        setWorkspaceFolders([{ uri: { fsPath: root } }]);
        setConfigValues({
            pathToIscc: '__nonexistent_iscc_compiler_for_test__',
            scriptPath: 'main.iss',
            showNotifications: true,
        });
        setTextDocuments([
            {
                uri: { fsPath: targetFile },
                fileName: targetFile,
                isDirty: true,
                save: async () => {
                    targetSaved = true;
                    return true;
                },
            },
        ]);

        const channel = new InnoSetupChannel();
        await build(channel);

        assert.equal(targetSaved, true);
        const state = getVscodeMockState();
        assert.equal(state.messages.length, 1);
        assert.equal(state.messages[0].level, 'error');
        assert.match(state.messages[0].message, /Unable to start ISCC compiler/);
    });

    it('shows warning when neither activeTextEditor nor scriptPath is configured', async () => {
        setConfigValues({ pathToIscc: '__nonexistent_iscc_compiler_for_test__' });
        const channel = new InnoSetupChannel();
        await build(channel);

        const state = getVscodeMockState();
        assert.equal(state.messages.length, 1);
        assert.equal(state.messages[0].level, 'warning');
        assert.match(state.messages[0].message, /No active Inno Setup script/);
    });
});
