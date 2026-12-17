// Every bold word has a short definition and appears in its paragraph.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { PARAGRAPHS, EASY_PARAGRAPHS } from '../worker/src/reading.js';

const require = createRequire(import.meta.url);
const { VOCAB, find, byId } = require('../vocab.js');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('every word appears in both versions of its paragraph, and is bold on the page', () => {
  for (const w of VOCAB) {
    const stem = w.term.toLowerCase().replace(/s$/, '');
    assert.ok(PARAGRAPHS[w.para - 1].toLowerCase().includes(stem), `${w.term} in para ${w.para}`);
    assert.ok(EASY_PARAGRAPHS[w.para - 1].toLowerCase().includes(stem), `${w.term} in easier para ${w.para}`);
    assert.equal((html.match(new RegExp(`data-term="${w.id}"`, 'g')) || []).length, 2, `${w.id} bold in both versions`);
  }
});

test('definitions are short, plain and calm', () => {
  for (const w of VOCAB) {
    assert.ok(w.def.split(/\s+/).length <= 30, `${w.term} definition is too long`);
    assert.doesNotMatch(w.def, /!|\bsimply\b|\bjust\b|\beasy\b/i, w.term);
  }
});

test('lookups find words by id and by what students type', () => {
  assert.equal(byId('drought').term, 'drought');
  assert.equal(find('what does topsoil mean').id, 'topsoil');
  assert.equal(find('Okies?').id, 'okies');
  assert.equal(find('banana'), null);
});
