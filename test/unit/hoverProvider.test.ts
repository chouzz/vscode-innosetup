import { resetVscodeMock } from './helpers/vscodeMock';
import { beforeEach, describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as path from 'path';
import * as vscode from 'vscode';
import {
    activate,
    findCurrentSection,
    InnoSetupHoverProvider,
    loadCompiledDocs,
    lookupHover,
} from '../../src/hoverProvider';

const REPO_ROOT = path.resolve(__dirname, '../../..');

function createMockDocument(lines: string[]): vscode.TextDocument {
    return {
        lineCount: lines.length,
        lineAt: (line: number) => ({ text: lines[line] }),
    } as unknown as vscode.TextDocument;
}

function hoverAt(
    provider: InnoSetupHoverProvider,
    lines: string[],
    line: number,
    character: number,
    cancelled = false,
): Promise<vscode.Hover | null | undefined> {
    const doc = createMockDocument(lines);
    const pos = new vscode.Position(line, character);
    const token = { isCancellationRequested: cancelled } as vscode.CancellationToken;
    return Promise.resolve(provider.provideHover(doc, pos, token));
}

function markdownText(hover: vscode.Hover | null | undefined): string {
    assert.ok(hover, 'Expected hover result');
    const md = hover.contents as unknown as vscode.MarkdownString;
    assert.equal(md.supportHtml, false, 'Hover MarkdownString should not rely on supportHtml');
    return md.value;
}

describe('hoverProvider.findCurrentSection', () => {
    it('finds the nearest preceding section header case-insensitively and handles comments', () => {
        const lines = [
            '; file header',
            '[Setup]',
            'AppName=Test',
            '  [Files] ; file entries',
            'Source: "a.exe"; DestDir: "{app}"',
            '[Code]',
            'begin',
        ];
        assert.equal(findCurrentSection(lines, 1), undefined);
        assert.equal(findCurrentSection(lines, 2), 'setup');
        assert.equal(findCurrentSection(lines, 4), 'files');
        assert.equal(findCurrentSection(lines, 6), 'code');
    });
});

describe('hoverProvider.InnoSetupHoverProvider', async () => {
    const docs = await loadCompiledDocs(REPO_ROOT);
    const provider = new InnoSetupHoverProvider(docs);

    beforeEach(() => {
        resetVscodeMock();
    });

    it('resolves constants case-insensitively including multi-dt, auto, parameterized, and backslash constants', async () => {
        const lines = [
            '[Files]',
            'Source: "a.exe"; DestDir: "{app}\\bin"',
            'Source: "b.exe"; DestDir: "{APP}\\bin"',
            'Source: "c.exe"; DestDir: "{UserDesktop}\\sub"',
            'Source: "d.exe"; DestDir: "{CommonDesktop}\\sub"',
            'Source: "e.exe"; DestDir: "{CommonDocs}\\sub"',
            'Source: "f.exe"; DestDir: "{autoappdata}\\sub"',
            'Source: "g.exe"; DestDir: "{autopf64}\\sub"',
            'Source: "h.exe"; DestDir: "{cm:LaunchProgram,MyApp}"',
            'Source: "i.exe"; DestDir: "{reg:HKLM\\Software\\Foo,Bar|default}"',
            'Source: "j.exe"; DestDir: "{%PATH|default}"',
            'Source: "k.exe"; DestDir: "{ini:a.ini,s,k|def}"',
            'Source: "l.exe"; DestDir: "{drive:C:\\path}"',
            'Source: "m.exe"; DestDir: "{param:foo|bar}"',
            'Source: "n.exe"; DestDir: "{app}{\\}sub"',
        ];

        assert.match(markdownText(await hoverAt(provider, lines, 1, 29)), /application directory/);
        assert.match(markdownText(await hoverAt(provider, lines, 2, 29)), /application directory/);
        assert.match(markdownText(await hoverAt(provider, lines, 3, 30)), /desktop folder/);
        assert.match(markdownText(await hoverAt(provider, lines, 4, 30)), /desktop folder/);

        const commonDocsMd = markdownText(await hoverAt(provider, lines, 5, 30));
        assert.match(commonDocsMd, /My Documents folder/);
        assert.equal(commonDocsMd.includes('desktop folder'), false);

        assert.match(markdownText(await hoverAt(provider, lines, 6, 30)), /commonappdata/);
        assert.match(markdownText(await hoverAt(provider, lines, 7, 30)), /commonpf64/);
        assert.match(markdownText(await hoverAt(provider, lines, 8, 30)), /CustomMessages/);
        assert.match(markdownText(await hoverAt(provider, lines, 9, 30)), /Registry/i);
        assert.match(markdownText(await hoverAt(provider, lines, 10, 30)), /environment variable/i);
        assert.match(markdownText(await hoverAt(provider, lines, 11, 30)), /\.INI/i);
        assert.match(markdownText(await hoverAt(provider, lines, 12, 30)), /drive letter/i);
        assert.match(markdownText(await hoverAt(provider, lines, 13, 30)), /command line parameter/i);
        assert.match(markdownText(await hoverAt(provider, lines, 14, 33)), /backslash/i);
    });

    it('resolves [Setup] and [LangOptions] directives case-insensitively and ignores RHS values', async () => {
        const lines = [
            '[Setup]',
            'AppName=My App',
            'appname=My App',
            'BACKCOLOR=clBlue',
            'BackColor2=clWhite',
            'OutputDir=Output',
            '[LangOptions]',
            'LanguageName=English',
            'en.DialogFontName=Tahoma',
        ];

        const appHit = await hoverAt(provider, lines, 1, 2);
        assert.match(markdownText(appHit), /`AppName`/);
        assert.deepEqual(appHit?.range, new vscode.Range(1, 0, 1, 7));

        assert.match(markdownText(await hoverAt(provider, lines, 2, 2)), /`AppName`/);
        assert.match(markdownText(await hoverAt(provider, lines, 3, 2)), /BackColor/);
        assert.match(markdownText(await hoverAt(provider, lines, 4, 2)), /BackColor2/);

        // Hovering RHS value "Output" must NOT trigger OutputDir directive hover
        assert.equal(await hoverAt(provider, lines, 5, 12), null);

        assert.match(markdownText(await hoverAt(provider, lines, 7, 3)), /LanguageName/);
        const langFontHit = await hoverAt(provider, lines, 8, 5);
        assert.match(markdownText(langFontHit), /DialogFontName/);
        assert.deepEqual(langFontHit?.range, new vscode.Range(8, 3, 8, 17));
    });

    it('distinguishes section-specific parameters and supports shared sections and common params', async () => {
        const lines = [
            '[Files]',
            'Source: "a.exe"; DestDir: "{app}"; Flags: ignoreversion; Languages: en',
            '[Run]',
            'Filename: "{app}\\a.exe"; Flags: nowait',
            '[Registry]',
            'Root: HKLM; Subkey: "Software\\Test"; Flags: uninsdeletekey',
            '[InstallDelete]',
            'Type: files; Name: "{app}\\old.exe"',
            '[UninstallRun]',
            'Filename: "{app}\\unins.exe"; RunOnceId: "Cleanup"; Tasks: mytask',
        ];

        assert.match(markdownText(await hoverAt(provider, lines, 1, 37)), /ignoreversion/);
        assert.match(markdownText(await hoverAt(provider, lines, 1, 59)), /language names/i);
        assert.match(markdownText(await hoverAt(provider, lines, 3, 28)), /nowait/);
        assert.match(markdownText(await hoverAt(provider, lines, 5, 40)), /uninsdeletekey/);

        assert.match(markdownText(await hoverAt(provider, lines, 7, 1)), /`Type`/);
        assert.match(markdownText(await hoverAt(provider, lines, 7, 14)), /`Name`/);
        assert.match(markdownText(await hoverAt(provider, lines, 9, 2)), /`Filename`/);
        assert.match(markdownText(await hoverAt(provider, lines, 9, 32)), /`RunOnceId`/);
        assert.match(markdownText(await hoverAt(provider, lines, 9, 54)), /`Tasks`/);
    });

    it('resolves Inno Setup 6.7 directives and Check/BeforeInstall/AfterInstall parameters', async () => {
        const lines = [
            '[Setup]',
            'WizardBackColor=clWhite',
            'WizardBackImageFileDynamicDark=bg-dark.png',
            'WizardImageFileDynamicDark=side-dark.png',
            'WizardImageOpacity=200',
            '[Files]',
            'Source: "app.exe"; DestDir: "{app}"; Check: ShouldInstall; BeforeInstall: PreStep; AfterInstall: PostStep',
        ];

        assert.match(markdownText(await hoverAt(provider, lines, 1, 4)), /WizardBackColor/);
        assert.match(markdownText(await hoverAt(provider, lines, 2, 4)), /WizardBackImageFileDynamicDark/);
        assert.match(markdownText(await hoverAt(provider, lines, 3, 4)), /WizardImageFileDynamicDark/);
        assert.match(markdownText(await hoverAt(provider, lines, 4, 4)), /WizardImageOpacity/);
        assert.match(markdownText(await hoverAt(provider, lines, 6, 38)), /boolean/i);
        assert.match(markdownText(await hoverAt(provider, lines, 6, 62)), /BeforeInstall/);
        assert.match(markdownText(await hoverAt(provider, lines, 6, 86)), /AfterInstall/);
    });

    it('avoids false positives in comments, section headers, quoted text, and [Code] Pascal code', async () => {
        const lines = [
            '; AppName=ShouldNotTrigger',
            '// AppName=ShouldNotTriggerEither',
            '[Files]',
            'Source: "a.exe"; DestName: "Flags: not a param"; DestDir: "{app}"',
            '[Code]',
            'var Name, Flags, Type, StringVal: string;',
            'procedure Test();',
            'begin',
            '  { comment mentioning {app} }',
            '  ExpandConstant(\'{app}\');',
            'end;',
        ];

        assert.equal(await hoverAt(provider, lines, 0, 4), null);
        assert.equal(await hoverAt(provider, lines, 1, 5), null);
        assert.equal(await hoverAt(provider, lines, 2, 3), null);
        // "Flags:" inside DestName string literal
        assert.equal(await hoverAt(provider, lines, 3, 29), null);
        // Pascal variables in [Code]
        assert.equal(await hoverAt(provider, lines, 5, 5), null);
        assert.equal(await hoverAt(provider, lines, 5, 11), null);
        assert.equal(await hoverAt(provider, lines, 5, 18), null);
        // Pascal comment { ... }
        assert.equal(await hoverAt(provider, lines, 8, 24), null);
        // Constant inside Pascal string literal in [Code] SHOULD work
        assert.match(markdownText(await hoverAt(provider, lines, 9, 20)), /application directory/);
    });

    it('skips ISPP directive lines except valid un-commented constants', () => {
        const lines = [
            '#define MyDir "{app}" ; comment {tmp}',
            '#emit "{app}" /* {tmp} */',
        ];
        assert.ok(lookupHover(docs, lines, 0, 17));
        assert.equal(lookupHover(docs, lines, 0, 34), undefined);
        assert.ok(lookupHover(docs, lines, 1, 8));
        assert.equal(lookupHover(docs, lines, 1, 18), undefined);
    });

    it('loads docs lazily on first hover and caches subsequent calls', async () => {
        let loadCount = 0;
        const lazyProvider = new InnoSetupHoverProvider(async () => {
            loadCount += 1;
            return await loadCompiledDocs(REPO_ROOT);
        });

        assert.equal(loadCount, 0);
        assert.match(markdownText(await hoverAt(lazyProvider, ['[Setup]', 'AppName=Foo'], 1, 2)), /`AppName`/);
        assert.equal(loadCount, 1);

        assert.match(markdownText(await hoverAt(lazyProvider, ['[Setup]', 'AppVersion=1.0'], 1, 2)), /`AppVersion`/);
        assert.equal(loadCount, 1);

        // Cancelled token returns null without loading
        const cancelledProvider = new InnoSetupHoverProvider(async () => {
            loadCount += 1;
            return docs;
        });
        assert.equal(await hoverAt(cancelledProvider, ['[Setup]', 'AppName=Foo'], 1, 2, true), null);
        assert.equal(loadCount, 1);
    });

    it('activate registers hover provider synchronously without blocking on disk IO', () => {
        const subscriptions: Array<{ dispose(): void }> = [];
        const fakeContext = {
            extensionPath: REPO_ROOT,
            subscriptions,
        } as unknown as vscode.ExtensionContext;

        activate(fakeContext);
        assert.equal(subscriptions.length, 1);
    });
});
