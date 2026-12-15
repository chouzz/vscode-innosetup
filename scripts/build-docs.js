'use strict';

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const rootDir = path.resolve(__dirname, '..');
const compilerEntry = path.join(rootDir, 'src', 'isetupCompiler.ts');
const xmlPath = path.join(rootDir, 'isetup.xml');
const outDir = path.join(rootDir, 'data');
const outFile = path.join(outDir, 'docs.json');

const bundled = esbuild.buildSync({
    entryPoints: [compilerEntry],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
});

const mod = { exports: {} };
const fn = new Function('exports', 'require', 'module', bundled.outputFiles[0].text);
fn(mod.exports, require, mod);

const { compileIsetupXml } = mod.exports;
const xml = fs.readFileSync(xmlPath, 'utf8');
const docs = compileIsetupXml(xml);

fs.mkdirSync(outDir, { recursive: true });
const json = JSON.stringify(docs);
fs.writeFileSync(outFile, json, 'utf8');

const sectionParamCount = Object.values(docs.sectionParams).reduce(
    (sum, params) => sum + Object.keys(params).length,
    0,
);
const summary = {
    constants: Object.keys(docs.constants).length,
    setupDirectives: Object.keys(docs.directives.setup || {}).length,
    langOptionsDirectives: Object.keys(docs.directives.langoptions || {}).length,
    sectionCount: Object.keys(docs.sectionParams).length,
    sectionParams: sectionParamCount,
    commonParams: Object.keys(docs.commonParams).length,
    sizeKB: Number((Buffer.byteLength(json, 'utf8') / 1024).toFixed(1)),
};

console.log(`Built ${path.relative(rootDir, outFile)}:`, JSON.stringify(summary));
