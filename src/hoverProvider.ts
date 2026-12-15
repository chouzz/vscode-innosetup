import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { CompiledDocs } from './docsSchema';

export interface HoverLookupResult {
    markdown: string;
    startChar: number;
    endChar: number;
}

const SECTION_HEADER_REGEX = /^\s*\[([a-zA-Z]+)\]\s*(?:;.*)?$/;
const FULL_LINE_COMMENT_REGEX = /^\s*(?:;|\/\/)/;
const NON_DIRECTIVE_SECTIONS = new Set(['code', 'messages', 'custommessages']);

export async function loadCompiledDocs(extensionPath: string): Promise<CompiledDocs> {
    const docsPath = path.join(extensionPath, 'data', 'docs.json');
    const content = await fs.promises.readFile(docsPath, 'utf8');
    return JSON.parse(content) as CompiledDocs;
}

export function findCurrentSection(lines: readonly string[], lineIndex: number): string | undefined {
    const start = Math.min(lineIndex - 1, lines.length - 1);
    for (let i = start; i >= 0; i--) {
        const match = SECTION_HEADER_REGEX.exec(lines[i]);
        if (match) {
            return match[1].toLowerCase();
        }
    }
    return undefined;
}

function getPascalStringSpans(line: string): Array<[number, number]> {
    const spans: Array<[number, number]> = [];
    let inString = false;
    let stringStart = -1;
    let inBraceComment = false;
    let inParenComment = false;

    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        const next = line[i + 1];

        if (inBraceComment) {
            if (ch === '}') {
                inBraceComment = false;
            }
            continue;
        }
        if (inParenComment) {
            if (ch === '*' && next === ')') {
                inParenComment = false;
                i += 1;
            }
            continue;
        }
        if (inString) {
            if (ch === '\'') {
                if (next === '\'') {
                    i += 1;
                } else {
                    spans.push([stringStart, i + 1]);
                    inString = false;
                    stringStart = -1;
                }
            }
            continue;
        }

        if (ch === '/' && next === '/') {
            break;
        }
        if (ch === '{') {
            inBraceComment = true;
            continue;
        }
        if (ch === '(' && next === '*') {
            inParenComment = true;
            i += 1;
            continue;
        }
        if (ch === '\'') {
            inString = true;
            stringStart = i;
        }
    }

    if (inString && stringStart !== -1) {
        spans.push([stringStart, line.length]);
    }

    return spans;
}

function isInsideIsppComment(line: string, targetPos: number): boolean {
    let quote: '"' | '\'' | undefined;
    let inBlockComment = false;

    for (let i = 0; i < line.length && i <= targetPos; i++) {
        const ch = line[i];
        const next = line[i + 1];

        if (inBlockComment) {
            if (ch === '*' && next === '/') {
                if (targetPos <= i + 1) {
                    return true;
                }
                inBlockComment = false;
                i += 1;
            }
            continue;
        }

        if (quote) {
            if (ch === quote) {
                quote = undefined;
            }
            continue;
        }

        if (ch === '"' || ch === '\'') {
            quote = ch;
            continue;
        }

        if (ch === ';') {
            return true;
        }

        if (ch === '/' && next === '*') {
            inBlockComment = true;
            i += 1;
        }
    }

    return inBlockComment;
}

function maskDoubleQuotedStrings(line: string): string {
    const chars = Array.from(line);
    let inQuote = false;

    for (let i = 0; i < chars.length; i++) {
        if (chars[i] === '"') {
            chars[i] = ' ';
            if (inQuote && chars[i + 1] === '"') {
                chars[i + 1] = ' ';
                i += 1;
            } else {
                inQuote = !inQuote;
            }
        } else if (inQuote) {
            chars[i] = ' ';
        }
    }

    return chars.join('');
}

function lookupConstantDoc(docs: CompiledDocs, token: string): string | undefined {
    const lower = token.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(docs.constants, lower)) {
        return docs.constants[lower];
    }
    if (lower.startsWith('{%')) {
        return docs.constants['{%}'];
    }
    const prefixMatch = /^\{([a-z]+):/.exec(lower);
    if (prefixMatch) {
        return docs.constants[`{${prefixMatch[1]}:}`];
    }
    return undefined;
}

function findConstantHover(
    docs: CompiledDocs,
    line: string,
    character: number,
    section: string | undefined,
    isIsppLine: boolean,
): HoverLookupResult | undefined {
    const pascalSpans = section === 'code' ? getPascalStringSpans(line) : undefined;
    const constRegex = /\{[^}\r\n]+\}/g;
    let match: RegExpExecArray | null;

    while ((match = constRegex.exec(line)) !== null) {
        const startChar = match.index;
        const endChar = startChar + match[0].length;
        if (character < startChar || character > endChar) {
            continue;
        }

        if (pascalSpans && !pascalSpans.some(([s, e]) => startChar > s && endChar < e)) {
            continue;
        }
        if (isIsppLine && isInsideIsppComment(line, startChar)) {
            continue;
        }

        const markdown = lookupConstantDoc(docs, match[0]);
        if (markdown) {
            return { markdown, startChar, endChar };
        }
    }

    return undefined;
}

function findDirectiveHover(
    docs: CompiledDocs,
    line: string,
    character: number,
    section: string | undefined,
): HoverLookupResult | undefined {
    const regex =
        section === 'langoptions'
            ? /^(\s*(?:[a-zA-Z]{2}\.)?)([a-zA-Z][a-zA-Z0-9]*)\s*=/
            : /^(\s*)([a-zA-Z][a-zA-Z0-9]*)\s*=/;

    const match = regex.exec(line);
    if (!match) {
        return undefined;
    }

    const startChar = match[1].length;
    const endChar = startChar + match[2].length;
    if (character < startChar || character > endChar) {
        return undefined;
    }

    const directiveMap = docs.directives[section ?? 'setup'];
    const markdown = directiveMap?.[match[2].toLowerCase()];
    return markdown ? { markdown, startChar, endChar } : undefined;
}

function findParamHover(
    docs: CompiledDocs,
    line: string,
    character: number,
    section: string | undefined,
): HoverLookupResult | undefined {
    const masked = maskDoubleQuotedStrings(line);
    const paramRegex = /((?:^|;)\s*)([a-zA-Z][a-zA-Z0-9]*)(?=\s*:)/g;
    let match: RegExpExecArray | null;

    while ((match = paramRegex.exec(masked)) !== null) {
        const startChar = match.index + match[1].length;
        const endChar = startChar + match[2].length;
        if (character < startChar || character > endChar) {
            continue;
        }

        const paramLower = match[2].toLowerCase();
        let markdown: string | undefined;

        if (section) {
            const sectionMap = docs.sectionParams[section];
            if (sectionMap) {
                markdown = sectionMap[paramLower] ?? docs.commonParams[paramLower];
            }
        } else {
            markdown = docs.commonParams[paramLower];
            if (!markdown) {
                for (const sectionMap of Object.values(docs.sectionParams)) {
                    if (sectionMap[paramLower]) {
                        markdown = sectionMap[paramLower];
                        break;
                    }
                }
            }
        }

        if (markdown) {
            return { markdown, startChar, endChar };
        }
    }

    return undefined;
}

export function lookupHover(
    docs: CompiledDocs,
    lines: readonly string[],
    lineIndex: number,
    character: number,
): HoverLookupResult | undefined {
    if (lineIndex < 0 || lineIndex >= lines.length || character < 0) {
        return undefined;
    }

    const line = lines[lineIndex];
    if (FULL_LINE_COMMENT_REGEX.test(line) || SECTION_HEADER_REGEX.test(line)) {
        return undefined;
    }

    const section = findCurrentSection(lines, lineIndex);
    const isIsppLine = /^\s*#/.test(line);

    const constantHit = findConstantHover(docs, line, character, section, isIsppLine);
    if (constantHit) {
        return constantHit;
    }

    if ((section && NON_DIRECTIVE_SECTIONS.has(section)) || isIsppLine) {
        return undefined;
    }

    if (section === 'setup' || section === 'langoptions' || section === undefined) {
        const directiveHit = findDirectiveHover(docs, line, character, section);
        if (directiveHit) {
            return directiveHit;
        }
    }

    if (section !== 'setup' && section !== 'langoptions') {
        return findParamHover(docs, line, character, section);
    }

    return undefined;
}

export class InnoSetupHoverProvider implements vscode.HoverProvider {
    private docsPromise: Promise<CompiledDocs> | undefined;

    constructor(private readonly docsOrLoader: CompiledDocs | (() => Promise<CompiledDocs>)) {}

    private getDocs(): Promise<CompiledDocs> {
        if (typeof this.docsOrLoader !== 'function') {
            return Promise.resolve(this.docsOrLoader);
        }
        if (!this.docsPromise) {
            this.docsPromise = this.docsOrLoader().catch((error: unknown) => {
                this.docsPromise = undefined;
                throw error;
            });
        }
        return this.docsPromise;
    }

    public async provideHover(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken,
    ): Promise<vscode.Hover | null> {
        if (token.isCancellationRequested) {
            return null;
        }

        let docs: CompiledDocs;
        try {
            docs = await this.getDocs();
        } catch {
            return null;
        }

        if (token.isCancellationRequested) {
            return null;
        }

        const lines: string[] = [];
        for (let i = 0; i <= position.line; i++) {
            lines.push(document.lineAt(i).text);
        }

        const hit = lookupHover(docs, lines, position.line, position.character);
        if (!hit) {
            return null;
        }

        const markdown = new vscode.MarkdownString(hit.markdown);
        const range = new vscode.Range(position.line, hit.startChar, position.line, hit.endChar);
        return new vscode.Hover(markdown, range);
    }
}

export function activate(context: vscode.ExtensionContext): void {
    const hoverProvider = new InnoSetupHoverProvider(() => loadCompiledDocs(context.extensionPath));
    context.subscriptions.push(vscode.languages.registerHoverProvider({ language: 'innosetup' }, hoverProvider));
}
