// The page and the tutor must use exactly the same reading, in both versions.
// The reading lives in worker/src/reading.js. After editing it, run
// `node scripts/build-reading.mjs` to rebuild the paragraphs in index.html.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PARAGRAPHS, EASY_PARAGRAPHS } from '../worker/src/reading.js';
import { SYSTEM_PROMPT } from '../worker/src/prompt.js';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const norm = s => s.replace(/<[^>]+>/g, '').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const pagePars = [...html.matchAll(/<li class="sb-para" id="para-(\d)"[^>]*>(.*?)<\/li>/g)].map(m => ({
  n: Number(m[1]),
  std: norm((m[2].match(/<p class="sb-para__std">(.*?)<\/p>/) || [])[1] || ''),
  easy: norm((m[2].match(/<p class="sb-para__easy" hidden>(.*?)<\/p>/) || [])[1] || '')
}));

test('the page shows 6 numbered paragraphs', () => {
  assert.deepEqual(pagePars.map(p => p.n), [1, 2, 3, 4, 5, 6]);
});

test('each paragraph on the page matches the tutor’s copy word for word', () => {
  PARAGRAPHS.forEach((text, i) => assert.equal(pagePars[i].std, norm(text), `paragraph ${i + 1} differs`));
});

test('each easier paragraph on the page matches the tutor’s copy, and starts hidden', () => {
  EASY_PARAGRAPHS.forEach((text, i) => assert.equal(pagePars[i].easy, norm(text), `easier paragraph ${i + 1} differs`));
});

test('the system prompt contains every paragraph in both versions, numbered', () => {
  PARAGRAPHS.forEach((text, i) => {
    assert.ok(SYSTEM_PROMPT.includes(`<paragraph number="${i + 1}">\n${text}\n</paragraph>`), `paragraph ${i + 1}`);
    assert.ok(SYSTEM_PROMPT.includes(EASY_PARAGRAPHS[i]), `easier paragraph ${i + 1}`);
  });
});
