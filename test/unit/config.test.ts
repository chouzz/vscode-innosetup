import {
    resetVscodeMock,
    setConfigValues,
    setScopedConfigValues,
    setWorkspaceFolders,
} from './helpers/vscodeMock';
import { beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as path from 'path';
import {
    DEFAULT_ISCC_PATH,
    getInnoSetupConfig,
    resolveScriptFile,
    resolveWorkspaceFolder,
} from '../../src/config';

describe('config.getInnoSetupConfig', () => {
    beforeEach(() => {
        resetVscodeMock();
    });

    it('returns default values when no settings are configured', () => {
        assert.deepEqual(getInnoSetupConfig(), {
            pathToIscc: DEFAULT_ISCC_PATH,
            scriptPath: undefined,
            showNotifications: true,
            alwaysShowOutput: true,
            alwaysOpenBuildTask: true,
            useWineToRun: false,
        });
    });

    it('trims whitespace and treats blank pathToIscc or scriptPath as unset', () => {
        setConfigValues({
            pathToIscc: '   ',
            scriptPath: '  \t ',
            showNotifications: false,
            alwaysShowOutput: false,
            alwaysOpenBuildTask: false,
            useWineToRun: true,
        });

        assert.deepEqual(getInnoSetupConfig(), {
            pathToIscc: DEFAULT_ISCC_PATH,
            scriptPath: undefined,
            showNotifications: false,
            alwaysShowOutput: false,
            alwaysOpenBuildTask: false,
            useWineToRun: true,
        });
    });

    it('returns trimmed overrides and reads scoped configuration when provided', () => {
        const folderUri = { fsPath: path.resolve('/ws/app-b') };
        setConfigValues({ pathToIscc: 'ISCC.exe', scriptPath: 'global.iss' });
        setScopedConfigValues(folderUri.fsPath, {
            pathToIscc: '  /opt/iscc/ISCC.exe  ',
            scriptPath: '  installer/main.iss  ',
        });

        assert.deepEqual(getInnoSetupConfig(folderUri as never), {
            pathToIscc: '/opt/iscc/ISCC.exe',
            scriptPath: 'installer/main.iss',
            showNotifications: true,
            alwaysShowOutput: true,
            alwaysOpenBuildTask: true,
            useWineToRun: false,
        });
    });
});

describe('config.resolveWorkspaceFolder', () => {
    beforeEach(() => {
        resetVscodeMock();
    });

    it('matches the containing folder in a multi-root workspace', () => {
        const rootA = path.resolve('/ws/root-a');
        const rootB = path.resolve('/ws/root-b');
        setWorkspaceFolders([{ uri: { fsPath: rootA } }, { uri: { fsPath: rootB } }]);

        const folder = resolveWorkspaceFolder({ fsPath: path.join(rootB, 'sub', 'setup.iss') } as never);
        assert.equal(folder?.uri.fsPath, rootB);
    });

    it('falls back to the first workspace folder when uri is omitted or outside roots', () => {
        const rootA = path.resolve('/ws/root-a');
        const rootB = path.resolve('/ws/root-b');
        setWorkspaceFolders([{ uri: { fsPath: rootA } }, { uri: { fsPath: rootB } }]);

        assert.equal(resolveWorkspaceFolder()?.uri.fsPath, rootA);
        assert.equal(resolveWorkspaceFolder({ fsPath: path.resolve('/outside/file.iss') } as never)?.uri.fsPath, rootA);
    });

    it('returns undefined when no workspace folders are open', () => {
        assert.equal(resolveWorkspaceFolder(), undefined);
    });
});

describe('config.resolveScriptFile', () => {
    it('returns activeFile when scriptPath is unset or blank', () => {
        assert.equal(resolveScriptFile('/ws/app.iss'), '/ws/app.iss');
        assert.equal(resolveScriptFile('/ws/app.iss', '   '), '/ws/app.iss');
        assert.equal(resolveScriptFile(undefined, '   '), undefined);
    });

    it('returns absolute scriptPath as-is', () => {
        const absPath = path.resolve('/other/main.iss');
        assert.equal(resolveScriptFile('/ws/sub.pas', absPath, '/ws'), absPath);
    });

    it('joins relative scriptPath with workspaceRoot when provided', () => {
        assert.equal(
            resolveScriptFile('/ws/src/helper.pas', 'installer/main.iss', '/ws'),
            path.join('/ws', 'installer/main.iss'),
        );
        assert.equal(
            resolveScriptFile(undefined, 'installer/main.iss', '/ws'),
            path.join('/ws', 'installer/main.iss'),
        );
    });

    it('falls back to activeFile directory or raw scriptPath when workspaceRoot is omitted', () => {
        assert.equal(
            resolveScriptFile('/ws/installer/helper.pas', 'main.iss'),
            path.join('/ws/installer', 'main.iss'),
        );
        assert.equal(resolveScriptFile(undefined, 'main.iss'), 'main.iss');
    });
});
