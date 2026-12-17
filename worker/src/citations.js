// Tidies paragraph references in the tutor's reply into the exact form
// (para N), which is the form the page turns into a link.
//
// The prompt asks for (para N), and the model follows it most of the time,
// but it still sometimes writes "paragraph 3" or "para 3" in a sentence.
// This runs after every reply, so students always get the exact form.
// It only rewrites references to paragraphs 1 to 6 and never adds or
// removes anything else.

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const N = '([1-6]|one|two|three|four|five|six)';
const num = s => String(WORDS[String(s).toLowerCase()] || s);
const cites = list => list.map(n => `(para ${num(n)})`).join(' and ');

export function tidyCitations(text) {
  let t = String(text);

  // 1. Brackets in another form: "(paragraph 3)", "(para. 3)", "(paras 2 and 3)", "(para 2-3)".
  t = t.replace(new RegExp(`\\((?:para(?:graph)?s?\\.?)\\s*${N}(?:\\s*(?:,|and|&|or)\\s*${N})?(?:\\s*(?:to|-|–)\\s*${N})?\\)`, 'gi'),
    (m, a, b, c) => {
      if (c) {
        const out = [];
        for (let i = Number(num(a)); i <= Number(num(c)); i++) out.push(i);
        return cites(out);
      }
      return cites(b ? [a, b] : [a]);
    });

  // 2. A bare reference right before its own citation: "paragraph 3 (para 3)".
  t = t.replace(new RegExp(`\\b(?:paragraph|para)\\.?\\s+${N}\\s+\\(para ([1-6])\\)`, 'gi'),
    (m, a, b) => (num(a) === b ? `(para ${b})` : m));

  // 3. At the start of a sentence, "Paragraph 3 covers..." becomes
  //    "This part of the reading (para 3) covers...", which still reads well.
  t = t.replace(new RegExp(`(^|[.?!]["”’)]?\\s+)(?:paragraphs?|paras?)\\.?\\s+${N}(?:\\s*(?:,|and|&|or)\\s*${N})?\\b`, 'gi'),
    (m, start, a, b) => `${start}This part of the reading ${cites(b ? [a, b] : [a])}`);

  // 4. Anywhere else: "in paragraph 3", "para 3", "paragraphs 2 and 3".
  t = t.replace(new RegExp(`(?<!\\()\\b(?:paragraphs?|paras?)\\.?\\s+${N}(?:\\s*(?:,|and|&|or)\\s*${N})?\\b`, 'gi'),
    (m, a, b) => cites(b ? [a, b] : [a]));

  // 5. The same citation twice in one sentence: keep the first.
  t = t.split(/(?<=[.?!]["”’)]?)(?=\s)/).map(sentence => {
    const seen = new Set();
    return sentence.replace(/(\s*)\(para ([1-6])\)/g, (m, space, n) => {
      if (seen.has(n)) return '';
      seen.add(n);
      return m;
    });
  }).join('');

  // Tidy any space left before punctuation.
  return t.replace(/\s+([.,?!;:])/g, '$1');
}
