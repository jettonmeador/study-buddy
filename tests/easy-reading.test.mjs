// The easier reading must keep every fact and number of the original,
// with shorter sentences.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PARAGRAPHS, EASY_PARAGRAPHS, KEY_FACTS } from '../worker/src/reading.js';

const numbers = s => (s.match(/\d[\d,.]*\d|\d/g) || []).map(n => n.replace(/[.,]$/, '')).sort();
const sentences = s => s.split(/(?<=[.?!][”"]?)\s+(?=[A-Z“"])/).filter(Boolean);
const avgWords = s => { const ss = sentences(s); return s.split(/\s+/).length / ss.length; };

test('there are 6 easier paragraphs', () => {
  assert.equal(EASY_PARAGRAPHS.length, 6);
  assert.equal(KEY_FACTS.length, 6);
});

test('both versions of each paragraph contain every key fact', () => {
  KEY_FACTS.forEach((facts, i) => facts.forEach(re => {
    assert.match(PARAGRAPHS[i], re, `standard para ${i + 1} is missing ${re}`);
    assert.match(EASY_PARAGRAPHS[i], re, `easier para ${i + 1} is missing ${re}`);
  }));
});

test('both versions use exactly the same numbers and dates', () => {
  PARAGRAPHS.forEach((p, i) => assert.deepEqual(numbers(EASY_PARAGRAPHS[i]), numbers(p), `para ${i + 1}`));
});

test('easier paragraphs have shorter sentences on average', () => {
  PARAGRAPHS.forEach((p, i) => {
    const a = avgWords(p), b = avgWords(EASY_PARAGRAPHS[i]);
    assert.ok(b < a, `para ${i + 1}: easier ${b.toFixed(1)} vs standard ${a.toFixed(1)} words per sentence`);
    assert.ok(b <= 14, `para ${i + 1}: easier sentences average ${b.toFixed(1)} words`);
  });
});
