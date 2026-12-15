import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import { CompiledDocs } from '../../src/docsSchema';

const REPO_ROOT = path.resolve(__dirname, '../../..');

function extractGroupList(source: string, pattern: RegExp, label: string): string[] {
    const match = pattern.exec(source);
    assert.ok(match && match[1], `Could not locate ${label} in inno-setup.tmLanguage`);
    return match[1].split('|').map((item) => item.toLowerCase());
}

describe('docs and grammar synchronization', () => {
    const docs = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'data', 'docs.json'), 'utf8')) as CompiledDocs;
    const grammar = fs.readFileSync(path.join(REPO_ROOT, 'syntaxes', 'inno-setup.tmLanguage'), 'utf8');

    it('keeps all Setup and LangOptions directives synchronized between compiled docs and grammar', () => {
        const activeDirectives = extractGroupList(
            grammar,
            /\(\?i\)\((AllowCancelDuringInstall\|[^)]+)\)/,
            'active directives',
        );
        const obsoleteDirectives = extractGroupList(
            grammar,
            /\(\?i\)\((DisableAppendDir\|[^)]+)\)/,
            'obsolete directives',
        );
        const grammarDirectives = new Set([...activeDirectives, ...obsoleteDirectives]);

        const docDirectives = new Set([
            ...Object.keys(docs.directives.setup),
            ...Object.keys(docs.directives.langoptions),
        ]);

        const inGrammarNotDocs = Array.from(grammarDirectives).filter((d) => !docDirectives.has(d));
        const inDocsNotGrammar = Array.from(docDirectives).filter((d) => !grammarDirectives.has(d));

        assert.deepEqual(inGrammarNotDocs, []);
        assert.deepEqual(inDocsNotGrammar, []);
    });

    it('keeps all simple {word} constants synchronized between compiled docs and grammar', () => {
        const grammarConsts = new Set(
            extractGroupList(grammar, /\(\?i\)\\\{\((app\|[^)]+)\)\\\}/, 'constants repository rule'),
        );
        const docSimpleConsts = new Set(
            Object.keys(docs.constants)
                .filter((key) => /^\{\w+\}$/.test(key))
                .map((key) => key.slice(1, -1)),
        );

        const inGrammarNotDocs = Array.from(grammarConsts).filter((c) => !docSimpleConsts.has(c));
        const inDocsNotGrammar = Array.from(docSimpleConsts).filter((c) => !grammarConsts.has(c));

        assert.deepEqual(inGrammarNotDocs, []);
        assert.deepEqual(inDocsNotGrammar, []);
    });

    it('keeps all section and common parameters synchronized between compiled docs and grammar', () => {
        const grammarParams = new Set(
            extractGroupList(grammar, /\(\?i\)\((AfterInstall\|[^)]+)\)\(\?=\\s\*:\)/, 'section parameters'),
        );
        const docParams = new Set([
            ...Object.keys(docs.commonParams),
            ...Object.values(docs.sectionParams).flatMap((sectionMap) => Object.keys(sectionMap)),
        ]);

        const inGrammarNotDocs = Array.from(grammarParams).filter((p) => !docParams.has(p));
        const inDocsNotGrammar = Array.from(docParams).filter((p) => !grammarParams.has(p));

        assert.deepEqual(inGrammarNotDocs, []);
        assert.deepEqual(inDocsNotGrammar, []);
    });
});
