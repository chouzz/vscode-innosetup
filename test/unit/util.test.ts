import { resetVscodeMock, setConfigValues } from './helpers/vscodeMock';
import { beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import { getConfig } from '../../src/util';

describe('util.getConfig', () => {
    beforeEach(() => {
        resetVscodeMock();
    });

    it('returns configured value when present', () => {
        setConfigValues({ pathToIscc: 'C:\\Program Files\\Inno Setup 6\\ISCC.exe' });
        assert.equal(getConfig<string>('pathToIscc'), 'C:\\Program Files\\Inno Setup 6\\ISCC.exe');
    });

    it('falls back to defaultValue when setting is unset', () => {
        assert.equal(getConfig<boolean>('alwaysShowOutput', true), true);
        assert.equal(getConfig<string>('pathToIscc', 'ISCC.exe'), 'ISCC.exe');
    });

    it('returns undefined when setting is unset and no defaultValue is passed', () => {
        assert.equal(getConfig<string>('scriptPath'), undefined);
    });
});
