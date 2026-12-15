import * as path from 'path';
import * as vscode from 'vscode';

export const DEFAULT_ISCC_PATH = 'ISCC.exe';

export const PROBLEM_MATCHERS = ['$innosetup-6-error', '$innosetup-5-error', '$innosetup-5-warning'];

export interface InnoSetupConfig {
    pathToIscc: string;
    scriptPath: string | undefined;
    showNotifications: boolean;
    alwaysShowOutput: boolean;
    alwaysOpenBuildTask: boolean;
    useWineToRun: boolean;
}

export function getInnoSetupConfig(scope?: vscode.ConfigurationScope): InnoSetupConfig {
    const config = vscode.workspace.getConfiguration('innosetup', scope);
    const rawPathToIscc = config.get<string>('pathToIscc', DEFAULT_ISCC_PATH).trim();
    const rawScriptPath = config.get<string>('scriptPath')?.trim();

    return {
        pathToIscc: rawPathToIscc || DEFAULT_ISCC_PATH,
        scriptPath: rawScriptPath ? rawScriptPath : undefined,
        showNotifications: config.get<boolean>('showNotifications', true),
        alwaysShowOutput: config.get<boolean>('alwaysShowOutput', true),
        alwaysOpenBuildTask: config.get<boolean>('alwaysOpenBuildTask', true),
        useWineToRun: config.get<boolean>('useWineToRun', false),
    };
}

export function resolveWorkspaceFolder(uri?: vscode.Uri): vscode.WorkspaceFolder | undefined {
    return (uri ? vscode.workspace.getWorkspaceFolder(uri) : undefined) ?? vscode.workspace.workspaceFolders?.[0];
}

export function resolveScriptFile(
    activeFile: string | undefined,
    scriptPath?: string,
    workspaceRoot?: string,
): string | undefined {
    const trimmed = scriptPath?.trim();
    if (trimmed) {
        if (path.isAbsolute(trimmed)) {
            return trimmed;
        }
        if (workspaceRoot) {
            return path.join(workspaceRoot, trimmed);
        }
        if (activeFile) {
            return path.join(path.dirname(activeFile), trimmed);
        }
        return trimmed;
    }

    return activeFile;
}
