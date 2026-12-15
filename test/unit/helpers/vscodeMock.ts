import * as Module from 'module';
import * as path from 'path';

export interface MockTextDocument {
    uri: { fsPath: string };
    fileName: string;
    languageId?: string;
    isDirty?: boolean;
    save: () => Promise<boolean>;
}

export interface MockTextEditor {
    document: MockTextDocument;
}

export interface MockWorkspaceFolder {
    uri: { fsPath: string };
    name?: string;
    index?: number;
}

export interface RecordedMessage {
    level: 'info' | 'warning' | 'error';
    message: string;
    items: string[];
}

export interface MockOutputChannel {
    clear: () => void;
    append: (value: string) => void;
    appendLine: (value: string) => void;
    show: (preserveFocus?: boolean) => void;
    hide: () => void;
    dispose: () => void;
}

type LoadFn = (request: string, parent: NodeModule | null, isMain: boolean) => unknown;

interface VscodeMockState {
    configValues: Record<string, unknown>;
    scopedConfigValues: Record<string, Record<string, unknown>>;
    workspaceFolders: MockWorkspaceFolder[] | undefined;
    activeTextEditor: MockTextEditor | undefined;
    textDocuments: MockTextDocument[];
    rootPath: string | undefined;
    messages: RecordedMessage[];
    openedDocuments: string[];
    shownDocuments: string[];
    outputBuffer: string;
    outputShown: boolean;
    outputClearedCount: number;
    messageChoice: string | undefined;
}

const state: VscodeMockState = {
    configValues: {},
    scopedConfigValues: {},
    workspaceFolders: undefined,
    activeTextEditor: undefined,
    textDocuments: [],
    rootPath: undefined,
    messages: [],
    openedDocuments: [],
    shownDocuments: [],
    outputBuffer: '',
    outputShown: false,
    outputClearedCount: 0,
    messageChoice: undefined,
};

const outputChannelMock: MockOutputChannel = {
    clear: () => {
        state.outputBuffer = '';
        state.outputClearedCount += 1;
    },
    append: (value: string) => {
        state.outputBuffer += value;
    },
    appendLine: (value: string) => {
        state.outputBuffer += `${value}\n`;
    },
    show: () => {
        state.outputShown = true;
    },
    hide: () => {
        state.outputShown = false;
    },
    dispose: () => {
        // no-op
    },
};

export const vscodeMock = {
    Uri: {
        file: (fsPath: string) => ({ fsPath }),
    },
    TaskScope: {
        Global: 1,
        Workspace: 2,
    },
    TaskGroup: {
        Build: { id: 'build', isDefault: false },
    },
    ShellExecution: class ShellExecution {
        constructor(
            public commandLine: string,
            public args?: string[],
            public options?: { cwd?: string },
        ) {}
    },
    Task: class Task {
        group?: unknown;
        detail?: string;
        constructor(
            public definition: unknown,
            public scope: unknown,
            public name: string,
            public source: string,
            public execution?: unknown,
            public problemMatchers?: string[],
        ) {}
    },
    Position: class Position {
        constructor(
            public readonly line: number,
            public readonly character: number,
        ) {}
    },
    Range: class Range {
        public readonly start: { line: number; character: number };
        public readonly end: { line: number; character: number };
        constructor(
            startOrLine: number | { line: number; character: number },
            startCharOrEnd: number | { line: number; character: number },
            endLine?: number,
            endCharacter?: number,
        ) {
            if (typeof startOrLine === 'number' && typeof startCharOrEnd === 'number') {
                this.start = { line: startOrLine, character: startCharOrEnd };
                this.end = { line: endLine ?? startOrLine, character: endCharacter ?? startCharOrEnd };
            } else {
                this.start = startOrLine as { line: number; character: number };
                this.end = startCharOrEnd as { line: number; character: number };
            }
        }
    },
    MarkdownString: class MarkdownString {
        supportHtml = false;
        constructor(public value = '') {}
    },
    Hover: class Hover {
        constructor(
            public contents: unknown,
            public range?: unknown,
        ) {}
    },
    window: {
        get activeTextEditor(): MockTextEditor | undefined {
            return state.activeTextEditor;
        },
        createOutputChannel: (): MockOutputChannel => outputChannelMock,
        showInformationMessage: async (message: string, ...items: string[]): Promise<string | undefined> => {
            state.messages.push({ level: 'info', message, items });
            return state.messageChoice;
        },
        showWarningMessage: async (message: string, ...items: string[]): Promise<string | undefined> => {
            state.messages.push({ level: 'warning', message, items });
            return state.messageChoice;
        },
        showErrorMessage: async (message: string, ...items: string[]): Promise<string | undefined> => {
            state.messages.push({ level: 'error', message, items });
            return state.messageChoice;
        },
        showTextDocument: async (doc: { fileName?: string; uri?: { fsPath: string } }): Promise<void> => {
            const target = doc.fileName ?? doc.uri?.fsPath ?? '';
            state.shownDocuments.push(target);
        },
    },
    workspace: {
        get rootPath(): string | undefined {
            return state.rootPath;
        },
        get workspaceFolders(): MockWorkspaceFolder[] | undefined {
            return state.workspaceFolders;
        },
        get textDocuments(): MockTextDocument[] {
            return state.textDocuments;
        },
        getConfiguration: (_section?: string, scope?: unknown) => ({
            get: <T>(key: string, defaultValue?: T): T | undefined => {
                const scopePath =
                    scope && typeof scope === 'object' && 'fsPath' in scope
                        ? String((scope as { fsPath: string }).fsPath)
                        : undefined;
                if (scopePath && state.scopedConfigValues[scopePath]) {
                    const scoped = state.scopedConfigValues[scopePath];
                    if (Object.prototype.hasOwnProperty.call(scoped, key) && scoped[key] !== undefined) {
                        return scoped[key] as T;
                    }
                }
                if (Object.prototype.hasOwnProperty.call(state.configValues, key)) {
                    const value = state.configValues[key];
                    if (value !== undefined) {
                        return value as T;
                    }
                }
                return defaultValue;
            },
        }),
        getWorkspaceFolder: (uri: { fsPath: string }): MockWorkspaceFolder | undefined => {
            if (!state.workspaceFolders) {
                return undefined;
            }
            const target = path.resolve(uri.fsPath);
            return state.workspaceFolders.find((folder) => {
                const root = path.resolve(folder.uri.fsPath);
                return target === root || target.startsWith(`${root}${path.sep}`);
            });
        },
        openTextDocument: async (filePath: string): Promise<MockTextDocument> => {
            state.openedDocuments.push(filePath);
            return {
                uri: { fsPath: filePath },
                fileName: filePath,
                save: async () => true,
            };
        },
    },
    commands: {
        registerCommand: () => ({ dispose: () => undefined }),
        registerTextEditorCommand: () => ({ dispose: () => undefined }),
    },
    tasks: {
        registerTaskProvider: () => ({ dispose: () => undefined }),
    },
    languages: {
        registerHoverProvider: () => ({ dispose: () => undefined }),
    },
};

let installed = false;

export function installVscodeMock(): void {
    if (installed) {
        return;
    }
    const moduleWithLoad = Module as unknown as { _load: LoadFn };
    const originalLoad = moduleWithLoad._load;
    moduleWithLoad._load = function (request: string, parent: NodeModule | null, isMain: boolean): unknown {
        if (request === 'vscode') {
            return vscodeMock;
        }
        return originalLoad.call(this, request, parent, isMain);
    };
    installed = true;
}

export function resetVscodeMock(): void {
    state.configValues = {};
    state.scopedConfigValues = {};
    state.workspaceFolders = undefined;
    state.activeTextEditor = undefined;
    state.textDocuments = [];
    state.rootPath = undefined;
    state.messages = [];
    state.openedDocuments = [];
    state.shownDocuments = [];
    state.outputBuffer = '';
    state.outputShown = false;
    state.outputClearedCount = 0;
    state.messageChoice = undefined;
}

export function setConfigValues(values: Record<string, unknown>): void {
    state.configValues = { ...values };
}

export function setScopedConfigValues(scopeFsPath: string, values: Record<string, unknown>): void {
    state.scopedConfigValues[scopeFsPath] = { ...values };
}

export function setWorkspaceFolders(folders: MockWorkspaceFolder[] | undefined): void {
    state.workspaceFolders = folders;
    state.rootPath = folders?.[0]?.uri.fsPath;
}

export function setActiveTextEditor(editor: MockTextEditor | undefined): void {
    state.activeTextEditor = editor;
}

export function setTextDocuments(docs: MockTextDocument[]): void {
    state.textDocuments = docs;
}

export function setMessageChoice(choice: string | undefined): void {
    state.messageChoice = choice;
}

export function getVscodeMockState(): Readonly<VscodeMockState> {
    return state;
}

installVscodeMock();
