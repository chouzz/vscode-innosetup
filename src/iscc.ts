import { window, workspace } from 'vscode';

import * as path from 'path';
import { platform } from 'os';
import { spawn } from 'child_process';
import { extractOutfileFromOutput, getConfig, runInstaller } from './util';
import { outputChannel } from './channel';

async function build(): Promise<void> {
    const pathToIscc = getConfig<string>('pathToIscc', 'ISCC.exe');
    const showNotifications = getConfig<boolean>('showNotifications', true);
    const scriptPath = getConfig<string>('scriptPath');

    if (pathToIscc === 'ISCC.exe' && platform() !== 'win32') {
        window.showWarningMessage(
            'This command is only available on Windows. See README for workarounds on non-Windows.',
        );
        return;
    }

    const editor = window.activeTextEditor;
    if (!editor) {
        return;
    }

    const doc = editor.document;
    const workspaceRoot =
        workspace.getWorkspaceFolder(doc.uri)?.uri.fsPath ?? workspace.workspaceFolders?.[0]?.uri.fsPath;
    const scriptFile = getScriptFile(doc.fileName, scriptPath, workspaceRoot);

    const saved = await doc.save();
    if (!saved) {
        return;
    }

    if (path.resolve(scriptFile) !== path.resolve(doc.fileName)) {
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

    outputChannel.clear();

    return new Promise<void>((resolve) => {
        const iscc = spawn(pathToIscc, [scriptFile]);
        let stdoutBuffer = '';
        let hasErrored = false;

        iscc.stdout.on('data', (chunk: Buffer) => {
            const text = chunk.toString();
            stdoutBuffer += text;
            outputChannel.append(text);
        });

        iscc.stderr.on('data', (chunk: Buffer) => {
            outputChannel.append(chunk.toString());
        });

        iscc.on('error', (err: NodeJS.ErrnoException) => {
            hasErrored = true;
            const errorMessage =
                err.code === 'ENOENT'
                    ? `Unable to start ISCC compiler (${pathToIscc}). Check your "innosetup.pathToIscc" setting or PATH.`
                    : `Failed to start ISCC compiler: ${err.message}`;

            outputChannel.appendLine(errorMessage);
            outputChannel.show(true);

            if (showNotifications) {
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
                if (showNotifications) {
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
                outputChannel.show(true);
                if (showNotifications) {
                    window.showErrorMessage('Compilation failed, see output for details');
                }
            }

            resolve();
        });
    });
}

function getScriptFile(activeFile: string, scriptPath?: string, workspaceRoot?: string): string {
    const trimmed = scriptPath?.trim();
    if (!trimmed) {
        return activeFile;
    }

    if (path.isAbsolute(trimmed)) {
        return trimmed;
    }

    const root = workspaceRoot || path.dirname(activeFile);
    return path.join(root, trimmed);
}

export { build, getScriptFile };
