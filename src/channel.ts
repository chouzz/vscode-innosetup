import * as vscode from 'vscode';
import { getInnoSetupConfig } from './config';

export class InnoSetupChannel implements vscode.Disposable {
    private outputChannel: vscode.OutputChannel;

    constructor() {
        this.outputChannel = vscode.window.createOutputChannel('Inno Setup');
    }

    private shouldAlwaysShow(): boolean {
        return getInnoSetupConfig().alwaysShowOutput;
    }

    public clear(): void {
        this.outputChannel.clear();

        if (this.shouldAlwaysShow()) {
            this.show();
        }
    }

    public dispose(): void {
        this.outputChannel.dispose();
    }

    public append(input: string): void {
        this.outputChannel.append(input);

        if (this.shouldAlwaysShow()) {
            this.show();
        }
    }

    public appendLine(input: string): void {
        this.outputChannel.appendLine(input);

        if (this.shouldAlwaysShow()) {
            this.show();
        }
    }

    public hide(): void {
        this.outputChannel.hide();
    }

    public show(preserveFocus = true): void {
        this.outputChannel.show(preserveFocus);
    }
}
