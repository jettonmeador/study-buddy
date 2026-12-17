// The page and the tutor must use exactly the same reading.
// If you edit a paragraph, edit it in both index.html and worker/src/reading.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PARAGRAPHS } from '../worker/src/reading.js';
import { SYSTEM_PROMPT } from '../worker/src/prompt.js';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const norm = s => s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const pagePars = [...html.matchAll(/<li class="sb-para" id="para-(\d)"[^>]*>.*?<p>(.*?)<\/p><\/li>/g)].map(m => ({ n: Number(m[1]), text: norm(m[2]) }));

test('the page shows 6 numbered paragraphs', () => {
  assert.deepEqual(pagePars.map(p => p.n), [1, 2, 3, 4, 5, 6]);
});

test('each paragraph on the page matches the tutor’s copy word for word', () => {
  PARAGRAPHS.forEach((text, i) => assert.equal(pagePars[i].text, norm(text), `paragraph ${i + 1} differs`));
});

test('the system prompt contains every paragraph, numbered', () => {
  PARAGRAPHS.forEach((text, i) => {
    assert.ok(SYSTEM_PROMPT.includes(`<paragraph number="${i + 1}">\n${text}\n</paragraph>`), `paragraph ${i + 1}`);
  });
});
