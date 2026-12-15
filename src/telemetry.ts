import * as vscode from 'vscode';
import TelemetryReporter from '@vscode/extension-telemetry';

// the application insights key (also known as instrumentation key)
const key = 'a15c4e5b-976a-40c3-8b1e-8e2636062784';

let reporter: TelemetryReporter | undefined;

export function activate(context: vscode.ExtensionContext): void {
    reporter = new TelemetryReporter(key);
    context.subscriptions.push(reporter);
}

export function sendTelemetryEvent(
    eventName: string,
    properties?: Record<string, string>,
    measurements?: Record<string, number>,
): void {
    reporter?.sendTelemetryEvent(eventName, properties, measurements);
}
