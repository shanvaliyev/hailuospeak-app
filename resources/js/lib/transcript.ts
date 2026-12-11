/** One sentence read out of pasted text: an English line, the Chinese line under it, and the words that were bold. */
export type PastedSentence = {
    english: string;
    chinese: string;
    featuredWords: string[];
};

/** What copying out of Google Docs or WeChat leaves in a line: odd spaces, curly and spaced-out apostrophes. */
function normalizeLine(line: string): string {
    return line
        .replace(/\u00a0/g, ' ')
        .replace(/[\u200b-\u200d\ufeff]/g, '')
        .replace(/\s+([’ʼ＇])/g, '$1')
        .replace(/[‘’ʼ＇]/g, "'")
        .replace(/(\p{L})\s*'\s*(?=(?:s|d|ll|re|ve|m|t|n)\b)/giu, "$1'")
        .replace(/\b([odl])\s*'\s+(?=\p{L})/giu, "$1'")
        .replace(/[ \t]+/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .trim();
}

function normalizePastedText(text: string): string {
    return text.replace(/\r\n?/g, '\n').split('\n').map(normalizeLine).join('\n').trim();
}

function lines(text: string): string[] {
    return normalizePastedText(text)
        .split('\n')
        .filter((line) => line !== '');
}

function isBold(element: Element): boolean {
    const style = element.getAttribute('style') ?? '';
    // Google Docs wraps a whole paste in a <b> it then switches off with a style.
    if (/font-weight\s*:\s*(?:normal|[1-5]00)/i.test(style)) {
        return false;
    }

    return element.tagName === 'B' || element.tagName === 'STRONG' || /font-weight\s*:\s*(?:bold|[6-9]00)/i.test(style);
}

const BLOCKS = new Set(['DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI', 'P', 'TD']);

/** The bold phrases of each English line, found by walking the clipboard's HTML in step with the lines. */
function boldPhrases(html: string, english: string[]): string[][] {
    const found = english.map((): string[] => []);
    if (html === '') {
        return found;
    }

    const body = new DOMParser().parseFromString(html, 'text/html').body;
    const phrases = Array.from(body.querySelectorAll('b, strong, [style]'))
        .filter(isBold)
        .filter((element) => !Array.from(element.children).some(isBold))
        .map((element) => {
            let block = element.parentElement;
            while (block && block !== body && !BLOCKS.has(block.tagName)) {
                block = block.parentElement;
            }

            return {
                phrase: normalizeLine(element.textContent ?? '').replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, ''),
                source: block && block !== body ? normalizeLine(block.textContent ?? '').toLocaleLowerCase() : '',
            };
        })
        .filter(({ phrase }) => phrase !== '');

    let from = 0;
    for (const { phrase, source } of phrases) {
        const index = english.findIndex((line, index) => {
            const text = line.toLocaleLowerCase();
            if (index < from || !text.includes(phrase.toLocaleLowerCase())) {
                return false;
            }

            return source === '' || source.includes(text) || text.includes(source);
        });
        if (index === -1) {
            continue;
        }

        if (!found[index].includes(phrase)) {
            found[index].push(phrase);
        }
        from = index;
    }

    return found;
}

/**
 * Reads pasted lines as sentences: an English line, then its Chinese line, with blank lines ignored. Pass the
 * clipboard's HTML to pick up bold text as each sentence's featured words.
 */
export function sentencesFromPaste(text: string, html = ''): PastedSentence[] {
    const all = lines(text);
    const english = all.filter((_, index) => index % 2 === 0);
    const bold = boldPhrases(html, english);

    return english.map((line, index) => ({
        english: line,
        chinese: all[index * 2 + 1] ?? '',
        featuredWords: bold[index],
    }));
}
