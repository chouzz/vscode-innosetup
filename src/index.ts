import * as vscode from 'vscode';
import { BuildTaskProvider } from './buildTaskProvider';
import { InnoSetupChannel } from './channel';
import * as hoverProvider from './hoverProvider';
import { build } from './iscc';
import { createTask } from './task';
import * as telemetry from './telemetry';

async function activate(context: vscode.ExtensionContext): Promise<void> {
    telemetry.activate(context);

    const channel = new InnoSetupChannel();
    context.subscriptions.push(channel);

    context.subscriptions.push(
        vscode.commands.registerCommand('extension.innosetup.compile', async () => {
            telemetry.sendTelemetryEvent('innosetup.compile');
            return await build(channel);
        }),
    );
    context.subscriptions.push(
        vscode.commands.registerCommand('extension.innosetup.create-build-task', async () => {
            telemetry.sendTelemetryEvent('innosetup.create-build-task');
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
