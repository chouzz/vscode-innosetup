import { CompiledDocs } from './docsSchema';
import { SUPPLEMENTAL_DOCS } from './supplementalDocs';

const SECTION_TOPIC_MAP: Record<string, string[]> = {
    typessection: ['types'],
    componentssection: ['components'],
    taskssection: ['tasks'],
    dirssection: ['dirs'],
    filessection: ['files'],
    iconssection: ['icons'],
    inisection: ['ini'],
    languagessection: ['languages'],
    registrysection: ['registry'],
    runsection: ['run', 'uninstallrun'],
    uninstalldeletesection: ['uninstalldelete', 'installdelete'],
};

const COMMON_PARAM_TOPICS = new Set(['commonparams', 'componentstasksparams']);

const NAMED_ENTITIES: Record<string, string> = {
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&',
    '&quot;': '"',
    '&apos;': '\'',
    '&nbsp;': ' ',
    '&copy;': '©',
};

function decodeEntities(text: string): string {
    return text.replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z]+));/g, (full, hex, dec, name) => {
        if (hex) {
            return String.fromCodePoint(parseInt(hex, 16));
        }
        if (dec) {
            return String.fromCodePoint(parseInt(dec, 10));
        }
        const key = `&${name};`;
        return NAMED_ENTITIES[key] ?? full;
    });
}

function stripXmlTags(text: string): string {
    return text.replace(/<\/?[a-zA-Z][^>]*>/g, '');
}

function wrapInlineMarker(inner: string, marker: string): string {
    const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    if (!match || !match[2]) {
        return inner;
    }
    return `${match[1]}${marker}${match[2]}${marker}${match[3]}`;
}

function wrapCodeSpan(text: string): string {
    const normalized = text.replace(/\s+/g, ' ').trim();
    if (!normalized) {
        return '';
    }
    return normalized.includes('`') ? `\`\` ${normalized} \`\`` : `\`${normalized}\``;
}

function convertTableToMarkdown(tableBody: string): string {
    const rows: string[][] = [];
    const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let trMatch: RegExpExecArray | null;
    while ((trMatch = trRegex.exec(tableBody)) !== null) {
        const cells: string[] = [];
        const tdRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
        let tdMatch: RegExpExecArray | null;
        while ((tdMatch = tdRegex.exec(trMatch[1])) !== null) {
            const cellMd = convertXmlFragment(tdMatch[1])
                .replace(/\r?\n+/g, ' ')
                .replace(/\s+/g, ' ')
                .replace(/\|/g, '\\|')
                .trim();
            cells.push(cellMd);
        }
        if (cells.length > 0) {
            rows.push(cells);
        }
    }

    if (rows.length === 0) {
        return '';
    }

    const colCount = Math.max(...rows.map((row) => row.length));
    const normalizedRows = rows.map((row) => {
        const padded = [...row];
        while (padded.length < colCount) {
            padded.push('');
        }
        return padded;
    });

    const header = `| ${normalizedRows[0].join(' | ')} |`;
    const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
    const bodyRows = normalizedRows.slice(1).map((row) => `| ${row.join(' | ')} |`);
    return [header, separator, ...bodyRows].join('\n');
}

function convertXmlFragment(xmlFragment: string): string {
    const preBlocks: string[] = [];
    const tableBlocks: string[] = [];

    let text = xmlFragment.replace(/<(precode|pre)[^>]*>([\s\S]*?)<\/\1>/gi, (_full, _tag, body: string) => {
        const cleaned = stripXmlTags(body).replace(/^\r?\n+|\r?\n+$/g, '');
        const token = `@@INNO_PRE_${preBlocks.length}@@`;
        preBlocks.push(cleaned ? `\n\n\`\`\`inno\n${cleaned}\n\`\`\`\n\n` : '');
        return token;
    });

    text = text.replace(/<table[^>]*>([\s\S]*?)<\/table>/gi, (_full, body: string) => {
        const tableMd = convertTableToMarkdown(body);
        const token = `@@INNO_TABLE_${tableBlocks.length}@@`;
        tableBlocks.push(tableMd ? `\n\n${tableMd}\n\n` : '');
        return token;
    });

    text = text.replace(/<flag\s+name="([^"]+)"[^>]*>([\s\S]*?)<\/flag>/gi, (_full, name: string, body: string) => {
        const bodyMd = convertXmlFragment(body);
        if (!bodyMd) {
            return `\n- **\`${name}\`**\n`;
        }
        const indented = bodyMd.replace(/\n/g, '\n  ');
        return `\n- **\`${name}\`**: ${indented}\n`;
    });

    text = text.replace(/<\/?flaglist[^>]*>/gi, '\n');

    text = text.replace(/<dl[^>]*>([\s\S]*?)<\/dl>/gi, (_full, dlBody: string) => {
        const items: string[] = [];
        const dtDdRegex = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)(?:<\/dd>|(?=<dt[^>]*>)|$)/gi;
        let match: RegExpExecArray | null;
        while ((match = dtDdRegex.exec(dlBody)) !== null) {
            const term = convertXmlFragment(match[1]).replace(/\s+/g, ' ').trim();
            const desc = convertXmlFragment(match[2]).replace(/\n/g, '\n  ');
            if (term && desc) {
                items.push(`- **${term}**: ${desc}`);
            } else if (term) {
                items.push(`- **${term}**`);
            }
        }
        return items.length > 0 ? `\n\n${items.join('\n')}\n\n` : '';
    });

    text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_full, body: string) => {
        const itemMd = convertXmlFragment(body).replace(/\n/g, '\n  ');
        return itemMd ? `\n- ${itemMd}` : '';
    });
    text = text.replace(/<\/?(?:ul|ol)[^>]*>/gi, '\n');

    text = text.replace(/<heading[^>]*>([\s\S]*?)<\/heading>/gi, (_full, body: string) => {
        const heading = convertXmlFragment(body).replace(/\s+/g, ' ').trim();
        return heading ? `\n\n### ${heading}\n\n` : '';
    });

    text = text.replace(/<extlink\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/extlink>/gi, (_full, href: string, body: string) => {
        const label = convertXmlFragment(body).replace(/\s+/g, ' ').trim();
        return label ? `[${label}](${href})` : href;
    });

    text = text.replace(/<tt[^>]*>([\s\S]*?)<\/tt>/gi, (_full, body: string) => {
        return wrapCodeSpan(stripXmlTags(body));
    });

    text = text.replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, (_full, body: string) => wrapInlineMarker(body, '**'));
    text = text.replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, (_full, body: string) => wrapInlineMarker(body, '*'));
    text = text.replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, (_full, body: string) => wrapInlineMarker(body, '*'));

    text = text.replace(/<br\s*\/?>/gi, '  \n');
    text = text.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '\n\n$1\n\n');

    text = stripXmlTags(text);

    text = text.replace(/@@INNO_TABLE_(\d+)@@/g, (_full, idx: string) => tableBlocks[Number(idx)] ?? '');
    text = text.replace(/@@INNO_PRE_(\d+)@@/g, (_full, idx: string) => preBlocks[Number(idx)] ?? '');

    return text
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]+\n/g, (spaces) => (spaces.startsWith('  ') ? '  \n' : '\n'))
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

export function xmlToMarkdown(xmlFragment: string): string {
    return decodeEntities(convertXmlFragment(xmlFragment));
}

function indexConstantTokens(dtRaw: string, ddRaw: string, constants: Record<string, string>): void {
    const dtPlain = decodeEntities(stripXmlTags(dtRaw)).trim();
    const tokens = dtPlain.match(/\{[^}\r\n]+\}/g);
    if (!tokens || tokens.length === 0) {
        return;
    }

    const signatureLines = dtPlain
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.length > 0)
        .map((line) => line.replace(/\{[^}\r\n]+\}/g, (token) => wrapCodeSpan(token)));

    const bodyMd = xmlToMarkdown(ddRaw);
    if (!bodyMd) {
        return;
    }

    const doc = `${signatureLines.join(' / ')}\n\n${bodyMd}`;

    for (const token of tokens) {
        const lower = token.toLowerCase();
        if (/^\{\w+\}$/.test(lower) || lower === '{\\}') {
            constants[lower] = doc;
        } else if (lower.startsWith('{%')) {
            constants['{%}'] = doc;
        } else {
            const prefixMatch = /^\{([a-z]+):/.exec(lower);
            if (prefixMatch) {
                constants[`{${prefixMatch[1]}:}`] = doc;
            }
        }
    }
}

function parseConstantsTopic(constsBody: string, constants: Record<string, string>): void {
    const dtDdRegex = /<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)(?:<\/dd>|(?=<dt>)|(?=<\/dl>))/gi;
    let match: RegExpExecArray | null;
    while ((match = dtDdRegex.exec(constsBody)) !== null) {
        indexConstantTokens(match[1], match[2], constants);
    }

    const autoRowRegex =
        /<tr><td><tt><a\s+name="(auto\w+)">[^<]*<\/a><\/tt><\/td><td><tt>(\w+)<\/tt><\/td><td><tt>(\w+)<\/tt><\/td><\/tr>/gi;
    let autoMatch: RegExpExecArray | null;
    while ((autoMatch = autoRowRegex.exec(constsBody)) !== null) {
        const autoName = autoMatch[1];
        const commonName = autoMatch[2];
        const userName = autoMatch[3];
        const key = `{${autoName.toLowerCase()}}`;
        constants[key] = [
            `\`{${autoName}}\``,
            '',
            `Automatically maps to \`{${commonName}}\` in administrative install mode, or \`{${userName}}\` in non-administrative install mode.`,
            '',
            'It is recommended to always use "auto" constants when possible to avoid mistakes.',
        ].join('\n');
    }
}

function parseSetupDirectives(xml: string, setupDirectives: Record<string, string>): void {
    const setupTopicRegex = /<setuptopic\s+([^>]+)>([\s\S]*?)<\/setuptopic>/gi;
    let match: RegExpExecArray | null;
    while ((match = setupTopicRegex.exec(xml)) !== null) {
        const attrs = match[1];
        const content = match[2];

        const directiveAttr = /directive="(\w+)"/i.exec(attrs);
        if (!directiveAttr) {
            continue;
        }

        const directiveNames = [directiveAttr[1]];
        const titleAttr = /title="([^"]+)"/i.exec(attrs);
        if (titleAttr) {
            for (const part of titleAttr[1].split(',')) {
                const candidate = part.trim();
                if (/^\w+$/.test(candidate) && !directiveNames.includes(candidate)) {
                    directiveNames.push(candidate);
                }
            }
        }

        const formatMatch = /<setupformat>([\s\S]*?)<\/setupformat>/i.exec(content);
        const validMatch = /<setupvalid>([\s\S]*?)<\/setupvalid>/i.exec(content);
        const defaultMatch = /<setupdefault>([\s\S]*?)<\/setupdefault>/i.exec(content);
        const bodyMatch = /<body>([\s\S]*?)<\/body>/i.exec(content);

        const bodyMd = bodyMatch ? xmlToMarkdown(bodyMatch[1]) : '';
        if (!bodyMd) {
            continue;
        }

        const metadataLines: string[] = [];
        if (formatMatch) {
            const fmt = xmlToMarkdown(formatMatch[1]).replace(/\s+/g, ' ').trim();
            if (fmt) {
                metadataLines.push(`- **Format:** ${fmt}`);
            }
        }
        if (validMatch) {
            const valid = xmlToMarkdown(validMatch[1]).replace(/\s+/g, ' ').trim();
            if (valid) {
                metadataLines.push(`- **Valid values:** ${valid}`);
            }
        }
        if (defaultMatch) {
            const defVal = xmlToMarkdown(defaultMatch[1]).replace(/\s+/g, ' ').trim();
            if (defVal) {
                metadataLines.push(`- **Default:** ${defVal}`);
            }
        }

        const header = `**\`${directiveNames.join(', ')}\`** (\`[Setup]\` directive)`;
        const parts = [header];
        if (metadataLines.length > 0) {
            parts.push(metadataLines.join('\n'));
        }
        parts.push(bodyMd);
        const markdown = parts.join('\n\n');

        for (const name of directiveNames) {
            setupDirectives[name.toLowerCase()] = markdown;
        }
    }
}

function parseLangOptionsDirectives(langOptionsBody: string, langOptionsDirectives: Record<string, string>): void {
    const pRegex = /<p>([\s\S]*?)<\/p>/gi;
    let pMatch: RegExpExecArray | null;
    while ((pMatch = pRegex.exec(langOptionsBody)) !== null) {
        const names: string[] = [];
        const anchorRegex = /<b><a\s+name="(\w+)">[^<]*<\/a><\/b>/gi;
        let anchorMatch: RegExpExecArray | null;
        while ((anchorMatch = anchorRegex.exec(pMatch[1])) !== null) {
            names.push(anchorMatch[1]);
        }

        if (names.length === 0) {
            continue;
        }

        const bodyMd = xmlToMarkdown(pMatch[1]);
        if (!bodyMd) {
            continue;
        }

        const header = `**\`${names.join(', ')}\`** (\`[LangOptions]\` directive)`;
        const markdown = `${header}\n\n${bodyMd}`;

        for (const name of names) {
            langOptionsDirectives[name.toLowerCase()] = markdown;
        }
    }
}

function parseParamsBlock(topicBody: string): Array<{ key: string; markdown: string }> {
    const results: Array<{ key: string; markdown: string }> = [];
    const paramRegex = /<param\s+name="(\w+)"([^>]*)>([\s\S]*?)<\/param>/gi;
    let match: RegExpExecArray | null;
    while ((match = paramRegex.exec(topicBody)) !== null) {
        const name = match[1];
        const attrs = match[2];
        const required = /required="y"/i.test(attrs);
        const bodyMd = xmlToMarkdown(match[3]);
        if (!bodyMd) {
            continue;
        }

        const header = required ? `**\`${name}\`** *(required)*` : `**\`${name}\`**`;
        results.push({
            key: name.toLowerCase(),
            markdown: `${header}\n\n${bodyMd}`,
        });
    }
    return results;
}

export function compileIsetupXml(xml: string): CompiledDocs {
    const docs: CompiledDocs = {
        constants: {},
        directives: {
            setup: {},
            langoptions: {},
        },
        sectionParams: {},
        commonParams: {},
    };

    parseSetupDirectives(xml, docs.directives.setup);

    const topicRegex = /<topic\s+([^>]+)>([\s\S]*?)<\/topic>/gi;
    let topicMatch: RegExpExecArray | null;
    while ((topicMatch = topicRegex.exec(xml)) !== null) {
        const nameMatch = /name="([^"]+)"/i.exec(topicMatch[1]);
        if (!nameMatch) {
            continue;
        }

        const topicName = nameMatch[1].toLowerCase();
        const topicBody = topicMatch[2];

        if (topicName === 'consts') {
            parseConstantsTopic(topicBody, docs.constants);
        } else if (topicName === 'langoptionssection') {
            parseLangOptionsDirectives(topicBody, docs.directives.langoptions);
        } else if (COMMON_PARAM_TOPICS.has(topicName)) {
            for (const entry of parseParamsBlock(topicBody)) {
                docs.commonParams[entry.key] = entry.markdown;
            }
        } else if (Object.prototype.hasOwnProperty.call(SECTION_TOPIC_MAP, topicName)) {
            const entries = parseParamsBlock(topicBody);
            for (const section of SECTION_TOPIC_MAP[topicName]) {
                if (!docs.sectionParams[section]) {
                    docs.sectionParams[section] = {};
                }
                for (const entry of entries) {
                    docs.sectionParams[section][entry.key] = entry.markdown;
                }
            }
        }
    }

    for (const [key, doc] of Object.entries(SUPPLEMENTAL_DOCS.constants)) {
        if (!Object.prototype.hasOwnProperty.call(docs.constants, key)) {
            docs.constants[key] = doc;
        }
    }
    for (const [key, doc] of Object.entries(SUPPLEMENTAL_DOCS.setupDirectives)) {
        if (!Object.prototype.hasOwnProperty.call(docs.directives.setup, key)) {
            docs.directives.setup[key] = doc;
        }
    }
    for (const [key, doc] of Object.entries(SUPPLEMENTAL_DOCS.commonParams)) {
        if (!Object.prototype.hasOwnProperty.call(docs.commonParams, key)) {
            docs.commonParams[key] = doc;
        }
    }

    return docs;
}
