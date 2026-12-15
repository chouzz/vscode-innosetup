import { window, workspace } from 'vscode';

import * as path from 'path';
import { platform } from 'os';
import { spawn } from 'child_process';
import { DEFAULT_ISCC_PATH, getInnoSetupConfig, resolveScriptFile, resolveWorkspaceFolder } from './config';
import { extractOutfileFromOutput, runInstaller } from './util';
import { InnoSetupChannel } from './channel';

async function build(channel?: InnoSetupChannel): Promise<void> {
    const activeDoc = window.activeTextEditor?.document;
    const workspaceFolder = resolveWorkspaceFolder(activeDoc?.uri);
    const config = getInnoSetupConfig(workspaceFolder?.uri);

    if (config.pathToIscc === DEFAULT_ISCC_PATH && platform() !== 'win32') {
        window.showWarningMessage(
            'This command is only available on Windows. See README for workarounds on non-Windows.',
        );
        return;
    }

    const scriptFile = resolveScriptFile(activeDoc?.fileName, config.scriptPath, workspaceFolder?.uri.fsPath);
    if (!scriptFile) {
        window.showWarningMessage('No active Inno Setup script or "innosetup.scriptPath" configured.');
        return;
    }

    if (activeDoc) {
        const saved = await activeDoc.save();
        if (!saved) {
            return;
        }
    }

    if (!activeDoc || path.resolve(scriptFile) !== path.resolve(activeDoc.fileName)) {
        const targetDoc = workspace.textDocuments.find(
            (openDoc) => openDoc.isDirty && path.resolve(openDoc.fileName) === path.resolve(scriptFile),
        );
        if (targetDoc) {
            const targetSaved = await targetDoc.save();
            if (!targetSaved) {
                return;
            }
        }
    }

    const targetChannel = channel ?? new InnoSetupChannel();
    targetChannel.clear();

    return new Promise<void>((resolve) => {
        const iscc = spawn(config.pathToIscc, [scriptFile]);
        let stdoutBuffer = '';
        let hasErrored = false;

        iscc.stdout.on('data', (chunk: Buffer) => {
            const text = chunk.toString();
            stdoutBuffer += text;
            targetChannel.append(text);
        });

        iscc.stderr.on('data', (chunk: Buffer) => {
            targetChannel.append(chunk.toString());
        });

        iscc.on('error', (err: NodeJS.ErrnoException) => {
            hasErrored = true;
            const errorMessage =
                err.code === 'ENOENT'
                    ? `Unable to start ISCC compiler (${config.pathToIscc}). Check your "innosetup.pathToIscc" setting or PATH.`
                    : `Failed to start ISCC compiler: ${err.message}`;

            targetChannel.appendLine(errorMessage);
            targetChannel.show(true);

            if (config.showNotifications) {
                window.showErrorMessage(errorMessage);
            }
            resolve();
        });

        iscc.on('close', (code) => {
            if (hasErrored) {
                resolve();
                return;
            }

            const outFile = platform() === 'win32' && code === 0 ? extractOutfileFromOutput(stdoutBuffer) : '';
            const openButton = platform() === 'win32' && outFile !== '' ? 'Run' : undefined;

            if (code === 0) {
                if (config.showNotifications) {
                    const message = `Successfully compiled '${scriptFile}'`;
                    if (openButton) {
                        window.showInformationMessage(message, openButton).then(async (choice) => {
                            if (choice === 'Run') {
                                await runInstaller(outFile);
                            }
                        });
                    } else {
                        window.showInformationMessage(message);
                    }
                }
            } else {
                targetChannel.show(true);
                if (config.showNotifications) {
                    window.showErrorMessage('Compilation failed, see output for details');
                }
            }

            resolve();
        });
    });
}

function getScriptFile(activeFile: string, scriptPath?: string, workspaceRoot?: string): string {
    return resolveScriptFile(activeFile, scriptPath, workspaceRoot) ?? activeFile;
}

export { build, getScriptFile };
