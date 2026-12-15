import * as vscode from 'vscode';
import { getConfig } from './util';

class Channel {
    private outputChannel: vscode.OutputChannel;

    constructor() {
        this.outputChannel = vscode.window.createOutputChannel('Inno Setup');
    }

    private shouldAlwaysShow(): boolean {
        return getConfig<boolean>('alwaysShowOutput', true);
    }

    public clear(): void {
        this.outputChannel.clear();

        if (this.shouldAlwaysShow()) {
            this.show();
        }
    }

    dispose(): void {
        this.outputChannel.dispose();
    }

    append(input: string): void {
        this.outputChannel.append(input);

        if (this.shouldAlwaysShow()) {
            this.show();
        }
    }

    appendLine(input: string): void {
        this.outputChannel.appendLine(input);

        if (this.shouldAlwaysShow()) {
            this.show();
        }
    }

    hide(): void {
        this.outputChannel.hide();
    }

    show(preserveFocus = true): void {
        this.outputChannel.show(preserveFocus);
    }
}

export const outputChannel = new Channel();
