import { existsSync } from 'fs';
import { platform } from 'os';
import { spawn } from 'child_process';
import * as vscode from 'vscode';

function detectOutfile(line: string): string {
    if (line.indexOf('Resulting Setup program filename is:') !== -1) {
        const regex = /\r?\n(.*\.exe)\s*$/g;
        const result = regex.exec(line.toString());

        if (result && result[1]) {
            try {
                return existsSync(result[1]) === true ? result[1] : '';
            } catch (e) {
                return '';
            }
        }
    }

    return '';
}

function getConfig<T>(section: string): T | undefined;
function getConfig<T>(section: string, defaultValue: T): T;
function getConfig<T>(section: string, defaultValue?: T): T | undefined {
    const config = vscode.workspace.getConfiguration('innosetup');
    return defaultValue === undefined ? config.get<T>(section) : config.get<T>(section, defaultValue);
}

async function runInstaller(outFile: string): Promise<void> {
    const useWineToRun = getConfig<boolean>('useWineToRun', false);

    if (platform() === 'win32') {
        spawn(outFile);
    } else if (useWineToRun === true) {
        spawn('wine', [outFile]);
    }
}

export { detectOutfile, runInstaller, getConfig };
