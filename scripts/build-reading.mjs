// Writes the reading into index.html from worker/src/reading.js, so the page
// and the tutor always share one source. Bold vocabulary words come from
// vocab.js. Run after editing the reading:  node scripts/build-reading.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { PARAGRAPHS, EASY_PARAGRAPHS } from '../worker/src/reading.js';

const { VOCAB } = createRequire(import.meta.url)('../vocab.js');
const file = new URL('../index.html', import.meta.url);
const html = fs.readFileSync(file, 'utf8');

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const curly = s => s.replace(/"([^"]*)"/g, '“$1”');

function markTerms(text, para) {
  let out = esc(curly(text));
  for (const v of VOCAB.filter(v => v.para === para)) {
    const re = new RegExp(`(?<![\\w-])(${v.term.replace(/[-]/g, '\\-')})(?![\\w-])`, 'i');
    if (!re.test(out)) throw new Error(`Paragraph ${para} doesn't contain the term "${v.term}"`);
    out = out.replace(re, `<strong class="sb-term" data-term="${v.id}">$1</strong>`);
  }
  return out;
}

const items = PARAGRAPHS.map((text, i) => {
  const n = i + 1;
  return `        <li class="sb-para" id="para-${n}" tabindex="-1"><span class="sb-para__num"><span class="sb-visually-hidden">Paragraph </span>${n}</span>` +
    `<div class="sb-para__text"><p class="sb-para__std">${markTerms(text, n)}</p>` +
    `<p class="sb-para__easy" hidden>${markTerms(EASY_PARAGRAPHS[i], n)}</p></div></li>`;
}).join('\n');

const start = html.indexOf('<ol class="sb-paras">');
const end = html.indexOf('</ol>', start);
if (start < 0 || end < 0) throw new Error('Could not find the reading list in index.html');
fs.writeFileSync(file, html.slice(0, start) + '<ol class="sb-paras">\n' + items + '\n      ' + html.slice(end));
console.log('Wrote 6 paragraphs (standard and easier) into index.html');
