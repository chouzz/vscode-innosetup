import * as vscode from 'vscode';
import { BuildTaskProvider } from './buildTaskProvider';
import { InnoSetupChannel } from './channel';
import * as hoverProvider from './hoverProvider';
import { build } from './iscc';
import { createTask } from './task';

async function activate(context: vscode.ExtensionContext): Promise<void> {
    const channel = new InnoSetupChannel();
    context.subscriptions.push(channel);

    context.subscriptions.push(
        vscode.commands.registerCommand('extension.innosetup.compile', async () => {
            return await build(channel);
        }),
    );
    context.subscriptions.push(
        vscode.commands.registerCommand('extension.innosetup.create-build-task', async () => {
            return await createTask();
        }),
    );
    context.subscriptions.push(
        vscode.tasks.registerTaskProvider(BuildTaskProvider.buildScriptType, new BuildTaskProvider()),
    );

    hoverProvider.activate(context);
}

function deactivate(): void {
    // Disposables are managed through context.subscriptions
}

export { activate, deactivate };
