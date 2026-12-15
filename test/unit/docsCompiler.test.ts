import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';
import { CompiledDocs } from '../../src/docsSchema';
import { compileIsetupXml, xmlToMarkdown } from '../../src/isetupCompiler';

const REPO_ROOT = path.resolve(__dirname, '../../..');

function collectAllMarkdownValues(docs: CompiledDocs): string[] {
    const values: string[] = [];
    values.push(...Object.values(docs.constants));
    for (const section of Object.values(docs.directives)) {
        values.push(...Object.values(section));
    }
    for (const section of Object.values(docs.sectionParams)) {
        values.push(...Object.values(section));
    }
    values.push(...Object.values(docs.commonParams));
    return values;
}

describe('isetupCompiler.xmlToMarkdown', () => {
    it('converts tt with nested tags, links, precode, tables, flaglists, and entities cleanly', () => {
        const xml = `
<p>Version <tt><i>major</i>.<i>minor</i></tt> &lt;value&gt; &amp; &#269;.</p>
<p>See <extlink href="https://example.com/docs">Docs</extlink>.</p>
<precode>
[Setup]
AppName=My App &lt;1&gt;
</precode>
<table>
<tr><td>Col A</td><td><u>Col B</u></td></tr>
<tr><td><tt>fast</tt></td><td>32 KB</td></tr>
</table>
<flaglist>
<flag name="ignoreversion">
<p>Ignore version &lt;always&gt;.</p>
</flag>
</flaglist>
`;
        const md = xmlToMarkdown(xml);
        assert.match(md, /`major\.minor`/);
        assert.match(md, /<value> & č\./);
        assert.match(md, /\[Docs\]\(https:\/\/example\.com\/docs\)/);
        assert.match(md, /```inno\n\[Setup\]\nAppName=My App <1>\n```/);
        assert.match(md, /\| Col A \| \*Col B\* \|/);
        assert.match(md, /\| `fast` \| 32 KB \|/);
        assert.match(md, /- \*\*`ignoreversion`\*\*: Ignore version <always>\./);
        assert.equal(/<(?:tt|extlink|precode|table|flaglist|flag)\b/i.test(md), false);
    });
});

describe('isetupCompiler.compileIsetupXml', () => {
    const xml = fs.readFileSync(path.join(REPO_ROOT, 'isetup.xml'), 'utf8');
    const docs = compileIsetupXml(xml);

    it('extracts all constants including multi-dt, parameterized, backslash, and auto constants', () => {
        const expectedConstants = [
            '{userappdata}',
            '{commonappdata}',
            '{userdesktop}',
            '{commondesktop}',
            '{userdocs}',
            '{commondocs}',
            '{userprograms}',
            '{userstartmenu}',
            '{userstartup}',
            '{usertemplates}',
            '{sysuserinfoname}',
            '{sysuserinfoorg}',
            '{userinfoname}',
            '{userinfoorg}',
            '{userinfoserial}',
            '{\\}',
            '{autoappdata}',
            '{autopf64}',
            '{%}',
            '{drive:}',
            '{ini:}',
            '{cm:}',
            '{reg:}',
            '{param:}',
        ];
        for (const key of expectedConstants) {
            assert.ok(docs.constants[key], `Missing constant doc for ${key}`);
        }

        // Regression test for fixed line-571 </dd> bug
        assert.equal(docs.constants['{commondocs}'].includes('desktop folder'), false);
        assert.match(docs.constants['{commondocs}'], /My Documents folder/);
        assert.match(docs.constants['{commondesktop}'], /desktop folder/);
        assert.match(docs.constants['{autoappdata}'], /\{commonappdata\}/);
        assert.match(docs.constants['{autoappdata}'], /\{userappdata\}/);
    });

    it('extracts Setup and LangOptions directives including BackColor2', () => {
        const setupCount = Object.keys(docs.directives.setup).length;
        assert.ok(setupCount >= 160, `Expected >=160 setup directives, got ${setupCount}`);
        assert.ok(docs.directives.setup.usesetupldr);
        assert.ok(docs.directives.setup.appname);
        assert.ok(docs.directives.setup.backcolor);
        assert.ok(docs.directives.setup.backcolor2);

        for (const key of ['languagename', 'languageid', 'dialogfontname', 'dialogfontsize', 'righttoleft']) {
            assert.ok(docs.directives.langoptions[key], `Missing [LangOptions] directive ${key}`);
        }
    });

    it('indexes section parameters separately per section and includes common params', () => {
        assert.match(docs.sectionParams.files.flags, /ignoreversion/);
        assert.match(docs.sectionParams.run.flags, /nowait/);
        assert.match(docs.sectionParams.registry.flags, /uninsdeletekey/);
        assert.notEqual(docs.sectionParams.files.flags, docs.sectionParams.run.flags);

        assert.ok(docs.sectionParams.installdelete.type);
        assert.ok(docs.sectionParams.uninstallrun.filename);

        for (const common of ['languages', 'minversion', 'onlybelowversion', 'components', 'tasks']) {
            assert.ok(docs.commonParams[common], `Missing common param ${common}`);
        }
    });

    it('leaves zero raw custom XML wrapper tags in compiled Markdown output', () => {
        const allValues = collectAllMarkdownValues(docs);
        const forbiddenTagRegex = /<\/?(?:dd|dt|body|setupvalid|setupdefault|setupformat|flaglist|flag|link|extlink|indent|tt|precode|heading|example|examples)\b/i;
        for (const value of allValues) {
            assert.equal(forbiddenTagRegex.test(value), false, `Found raw XML tag in:\n${value.slice(0, 200)}`);
        }
    });

    it('matches generated data/docs.json on disk', () => {
        const builtPath = path.join(REPO_ROOT, 'data', 'docs.json');
        assert.equal(fs.existsSync(builtPath), true);
        const builtDocs = JSON.parse(fs.readFileSync(builtPath, 'utf8')) as CompiledDocs;
        assert.deepEqual(builtDocs, docs);
    });
});
