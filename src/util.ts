import { existsSync } from 'fs';
import { platform } from 'os';
import { ChildProcess, spawn } from 'child_process';
import * as vscode from 'vscode';
import { getInnoSetupConfig } from './config';

const OUTFILE_REGEX = /Resulting Setup program filename is:\r?\n([^\r\n]+\.exe)[ \t]*(?:\r?\n|$)/i;

function extractOutfileFromOutput(output: string, fileExists: (filePath: string) => boolean = existsSync): string {
    const match = OUTFILE_REGEX.exec(output);
    if (!match || !match[1]) {
        return '';
    }

    const candidate = match[1].trim();
    try {
        return fileExists(candidate) ? candidate : '';
    } catch {
        return '';
    }
}

function detectOutfile(line: string): string {
    return extractOutfileFromOutput(line);
}

function getConfig<T>(section: string): T | undefined;
function getConfig<T>(section: string, defaultValue: T): T;
function getConfig<T>(section: string, defaultValue?: T): T | undefined {
    const config = vscode.workspace.getConfiguration('innosetup');
    return defaultValue === undefined ? config.get<T>(section) : config.get<T>(section, defaultValue);
}

async function runInstaller(outFile: string): Promise<void> {
    const { useWineToRun } = getInnoSetupConfig();

    let child: ChildProcess | undefined;
    if (platform() === 'win32') {
        child = spawn(outFile, [], { detached: true, stdio: 'ignore' });
    } else if (useWineToRun === true) {
        child = spawn('wine', [outFile], { detached: true, stdio: 'ignore' });
    }

    if (child) {
        child.on('error', (err) => {
            vscode.window.showErrorMessage(`Failed to run installer '${outFile}': ${err.message}`);
        });
        child.unref();
    }
}

export { detectOutfile, extractOutfileFromOutput, getConfig, runInstaller };
