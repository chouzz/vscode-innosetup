import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';

interface SnippetEntry {
    prefix: string;
    body: string | string[];
    description?: string;
}

type SnippetMap = Record<string, SnippetEntry>;

function loadSnippets(relativePath: string): SnippetMap {
    const fullPath = path.resolve(__dirname, '../../..', relativePath);
    return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as SnippetMap;
}

function bodyToString(body: string | string[]): string {
    return Array.isArray(body) ? body.join('\n') : body;
}

function assertValidBasics(snippets: SnippetMap, fileName: string): void {
    for (const [key, entry] of Object.entries(snippets)) {
        assert.equal(typeof entry.prefix, 'string', `${fileName}:${key} prefix must be a string`);
        assert.ok(entry.prefix.trim().length > 0, `${fileName}:${key} prefix must be non-empty`);

        const body = bodyToString(entry.body);
        assert.ok(body.trim().length > 0, `${fileName}:${key} body must be non-empty`);

        const openBraces = (body.match(/\{/g) ?? []).length;
        const closeBraces = (body.match(/\}/g) ?? []).length;
        assert.equal(openBraces, closeBraces, `${fileName}:${key} has unbalanced braces: ${body}`);

        const nonNumericPlaceholders = body.match(/\$\{[a-zA-Z_][^}]*\}/g);
        assert.equal(
            nonNumericPlaceholders,
            null,
            `${fileName}:${key} has non-numeric placeholder(s): ${nonNumericPlaceholders?.join(', ')}`,
        );
    }
}

describe('snippets validation', () => {
    it('inno-pascal.json has valid basics and unique contiguous tabstops 1..N', () => {
        const snippets = loadSnippets('snippets/inno-pascal.json');
        assertValidBasics(snippets, 'inno-pascal.json');

        for (const [key, entry] of Object.entries(snippets)) {
            const body = bodyToString(entry.body);
            const tabstops = Array.from(body.matchAll(/\$\{(\d+):/g), (match) => Number(match[1]));
            const unique = new Set(tabstops);
            assert.equal(unique.size, tabstops.length, `inno-pascal.json:${key} has duplicate tabstop numbers`);

            const sorted = Array.from(unique).sort((a, b) => a - b);
            sorted.forEach((value, idx) => {
                assert.equal(value, idx + 1, `inno-pascal.json:${key} has non-contiguous tabstops: ${sorted.join(',')}`);
            });
        }
    });

    it('inno-setup.json has valid basics and matching Directive=value snippet bodies', () => {
        const snippets = loadSnippets('snippets/inno-setup.json');
        assertValidBasics(snippets, 'inno-setup.json');

        for (const [key, entry] of Object.entries(snippets)) {
            const eqMatch = /^(\w+)=(\w+)/.exec(key);
            if (eqMatch) {
                const expectedPrefix = `${eqMatch[1]}=${eqMatch[2]}`;
                const body = bodyToString(entry.body);
                assert.ok(
                    body.startsWith(expectedPrefix),
                    `inno-setup.json:${key} body "${body}" should start with "${expectedPrefix}"`,
                );
            }
        }
    });
});
