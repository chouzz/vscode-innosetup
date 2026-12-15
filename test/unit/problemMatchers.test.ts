import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'fs';
import * as path from 'path';

interface ProblemPattern {
    regexp: string;
    file?: number;
    line?: number;
    location?: number;
    column?: number;
    message?: number;
}

interface ProblemMatcher {
    name: string;
    severity: string;
    fileLocation: string;
    pattern: ProblemPattern[];
}

function loadProblemMatchers(): Map<string, ProblemMatcher> {
    const pkgPath = path.resolve(__dirname, '../../../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
        contributes: { problemMatchers: ProblemMatcher[] };
    };
    return new Map(pkg.contributes.problemMatchers.map((matcher) => [matcher.name, matcher]));
}

describe('package.json problemMatchers', () => {
    const matchers = loadProblemMatchers();

    it('innosetup-5-error uses line instead of location and captures file, line, column, message', () => {
        const matcher = matchers.get('innosetup-5-error');
        assert.ok(matcher);
        assert.equal(matcher.pattern.length, 2);

        const headerPattern = matcher.pattern[0];
        assert.equal(headerPattern.location, undefined);
        assert.equal(headerPattern.line, 1);
        assert.equal(headerPattern.file, 2);
        assert.equal(headerPattern.column, 3);

        const line1Match = new RegExp(headerPattern.regexp).exec(
            'Error on line 42 in C:\\proj\\my app\\setup.iss: Column 10:',
        );
        assert.ok(line1Match);
        assert.equal(line1Match[headerPattern.line!], '42');
        assert.equal(line1Match[headerPattern.file!], 'C:\\proj\\my app\\setup.iss');
        assert.equal(line1Match[headerPattern.column!], '10');

        const messagePattern = matcher.pattern[1];
        const line2Match = new RegExp(messagePattern.regexp).exec('Parameter "Source" cannot be empty.');
        assert.ok(line2Match);
        assert.equal(line2Match[messagePattern.message!], 'Parameter "Source" cannot be empty.');
    });

    it('innosetup-5-warning captures file, line, column, and message', () => {
        const matcher = matchers.get('innosetup-5-warning');
        assert.ok(matcher);
        const pattern = matcher.pattern[0];
        const match = new RegExp(pattern.regexp).exec(
            'Warning: C:\\proj\\setup.iss, Line 12, Column 5: Something deprecated',
        );
        assert.ok(match);
        assert.equal(match[pattern.file!], 'C:\\proj\\setup.iss');
        assert.equal(match[pattern.line!], '12');
        assert.equal(match[pattern.column!], '5');
        assert.equal(match[pattern.message!], 'Something deprecated');
    });

    it('innosetup-6-error separates line and column capture groups and handles optional column', () => {
        const matcher = matchers.get('innosetup-6-error');
        assert.ok(matcher);
        const pattern = matcher.pattern[0];
        assert.notEqual(pattern.line, pattern.column);

        const regex = new RegExp(pattern.regexp);

        const withoutColumn = regex.exec('Error on line 50 in C:\\proj\\setup.iss: Parameter "Source" is empty.');
        assert.ok(withoutColumn);
        assert.equal(withoutColumn[pattern.line!], '50');
        assert.equal(withoutColumn[pattern.file!], 'C:\\proj\\setup.iss');
        assert.equal(withoutColumn[pattern.column!], undefined);
        assert.equal(withoutColumn[pattern.message!], 'Parameter "Source" is empty.');

        const withColumn = regex.exec('Error on line 50 in C:\\proj\\setup.iss: Column 12: Unknown identifier \'Foo\'');
        assert.ok(withColumn);
        assert.equal(withColumn[pattern.line!], '50');
        assert.equal(withColumn[pattern.file!], 'C:\\proj\\setup.iss');
        assert.equal(withColumn[pattern.column!], '12');
        assert.equal(withColumn[pattern.message!], 'Unknown identifier \'Foo\'');

        const iscc5HeaderOnly = regex.exec('Error on line 50 in C:\\proj\\setup.iss: Column 12:');
        assert.equal(iscc5HeaderOnly, null);
    });
});
