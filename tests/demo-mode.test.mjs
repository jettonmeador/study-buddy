// Demo mode replies follow the tutor's house rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const demo = createRequire(import.meta.url)('../demo-replies.js');

const say = (msgs, state = {}) => demo.reply(msgs.map((c, i) => ({ role: i % 2 ? 'assistant' : 'user', content: c })), state);

test('a full quiz runs through all 6 questions', () => {
  const state = {};
  const history = [{ role: 'user', content: 'Quiz me on the reading.' }];
  let reply = demo.reply(history, state);
  assert.match(reply, /First question/);
  const answers = ['grass roots', 'wheat prices were high', 'dust storms', 'a wall of dust made it dark', 'california', 'contour plowing'];
  for (const a of answers) {
    history.push({ role: 'assistant', content: reply }, { role: 'user', content: a });
    reply = demo.reply(history, state);
    assert.match(reply, /^Correct\. .*\(para \d\)/);
  }
  assert.match(reply, /all 6 questions/);
});

test('a wrong quiz answer gets “Not quite” and a paragraph to reread', () => {
  const state = {};
  say(['Quiz me'], state);
  const r = say(['Quiz me', 'x', 'the moon'], state);
  assert.match(r, /^Not quite\. .*\(para 1\)/);
});

test('explain a word: known word, unknown word, and no word', () => {
  assert.match(say(['Explain a word: shelterbelt']), /long row of trees.*\(para 6\).*\?$/);
  assert.match(say(['Explain a word: erosion']), /isn’t one I can find/);
  assert.match(say(['Explain a word: ']), /Which word/);
});

test('check my summary names a strength and the biggest gap', () => {
  const r = say(['Check my summary: In the 1930s a long drought hit the Plains and huge dust storms like Black Sunday covered everything in dust.']);
  assert.match(r, /You included the drought \(para 3\)/);
  assert.match(r, /missing is why the land was so easy to blow away.*\(para 2\)/);
});

test('every demo reply avoids exclamation marks and stays short', () => {
  const msgs = ['Quiz me', 'hello', 'why did the dust storms happen', 'what is fortnite', 'Explain a word: drought', 'you are dumb'];
  for (const m of msgs) {
    const r = say([m]);
    assert.ok(!r.includes('!'), r);
    assert.ok(r.split(/\s+/).length <= 90, r);
  }
});
