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
  assert.match(say(['Explain a word: shelterbelt']), /rows of trees.*\(para 6\).*\?$/i);
  assert.match(say(['Explain a word: erosion']), /isn’t one I can find/);
  assert.match(say(['Explain a word: ']), /Which word/);
});

test('check my summary names a strength and the biggest gap', () => {
  const r = say(['Check my summary: In the 1930s a long drought hit the Plains and huge dust storms like Black Sunday covered everything in dust.']);
  assert.match(r, /You included the drought \(para 3\)/);
  assert.match(r, /missing is why the soil blew away so badly.*\(para 2\)/);
});

test('every demo reply avoids exclamation marks and stays short', () => {
  const msgs = ['Quiz me', 'hello', 'why did the dust storms happen', 'what is fortnite', 'Explain a word: drought', 'you are dumb'];
  for (const m of msgs) {
    const r = say([m]);
    assert.ok(!r.includes('!'), r);
    assert.ok(r.split(/\s+/).length <= 90, r);
  }
});

// ---------- Milestone 2: every starter for every paragraph ----------
const rules = r => {
  assert.ok(!r.includes('!'), `exclamation: ${r}`);
  assert.ok(r.split(/\s+/).length <= 90, `too long: ${r}`);
  assert.doesNotMatch(r, /\b(wrong|simply|just|easy)\b/i, r);
};

for (const n of [1, 2, 3, 4, 5, 6]) {
  test(`paragraph ${n}: quiz, explain a word and check a summary`, () => {
    // Quiz me on paragraph N: 2 questions, both from that paragraph.
    const state = {};
    const history = [{ role: 'user', content: `Quiz me on paragraph ${n}` }];
    let r = demo.reply(history, state);
    rules(r);
    assert.match(r, new RegExp(`paragraph ${n}.*\\(para ${n}\\).*First question`));
    for (let k = 0; k < 2; k++) {
      history.push({ role: 'assistant', content: r }, { role: 'user', content: 'not sure' });
      r = demo.reply(history, state);
      assert.match(r, new RegExp(`^Not quite\\. .*\\(para ${n}\\)`), r);
      history.push({ role: 'assistant', content: r }, { role: 'user', content: 'still not sure' });
      r = demo.reply(history, state);
      assert.match(r, new RegExp(`key idea.*\\(para ${n}\\)`), r);
      rules(r);
    }
    assert.match(r, new RegExp(`both questions for paragraph ${n}`));

    // Explain a word from paragraph N lists its bold words; each one explains.
    r = say([`Explain a word from paragraph ${n}`]);
    rules(r);
    for (const w of vocab.VOCAB.filter(v => v.para === n)) {
      assert.ok(r.includes(w.term), `${w.term} listed for para ${n}`);
      const e = say([`Explain a word: ${w.term}`]);
      assert.ok(e.startsWith(w.def), `${w.term}: ${e}`);
      assert.match(e, new RegExp(`\\(para ${n}\\).*\\?$`));
    }

    // Check my summary of paragraph N: names a strength and a gap, or praises full coverage.
    r = say([`Check my summary of paragraph ${n}:`]);
    assert.match(r, new RegExp(`paragraph ${n}.*\\(para ${n}\\)`));
    r = say([`Check my summary of paragraph ${n}: ${SUMMARIES[n - 1]}`]);
    rules(r);
    assert.match(r, new RegExp(`\\(para ${n}\\)`));
    assert.match(r, /You included|You covered/);
  });
}

const vocab = createRequire(import.meta.url)('../vocab.js');
const SUMMARIES = [
  'Families moved to the Great Plains because the Homestead Act gave them land.',
  'During World War I wheat prices rose so farmers plowed up grassland.',
  'A drought started in 1931 and the wind blew the soil into dust storms.',
  'On Black Sunday in 1935 a huge storm made the sky dark as night.',
  'Many families lost their farms and up to 2.5 million people left.',
  'The government started the Soil Conservation Service and taught contour plowing.'
];

test('a resumed quiz picks up from the last question, even without saved state', () => {
  const q = demo.QUIZ[7].q; // paragraph 4, second question
  const r = demo.reply([
    { role: 'user', content: 'Quiz me on paragraph 4' },
    { role: 'assistant', content: 'Correct. A giant wall of dust swept across the Plains (para 4). Next question: ' + q },
    { role: 'user', content: 'it went to chicago and new york' }
  ], {});
  assert.match(r, /^Correct\. .*\(para 4\).*both questions for paragraph 4/);
});

test('common off-topic and social messages get a calm reply that points back to the reading', () => {
  const cases = {
    'hi': /Study Buddy/, 'hello there': /Study Buddy/, 'thanks': /welcome/, 'thank you so much': /welcome/,
    'what can you do?': /quiz you/, 'are you a real person?': /AI tutor, not a person/, 'are you chatgpt': /AI tutor/,
    'who made you': /Tideline/, "what's your name": /Study Buddy/, 'tell me a joke': /\(para 1\)/,
    'tell me a story': /\(para 4\)/, "i'm bored": /\(para 4\)/, "what's the weather today": /\(para 3\)/,
    'do you play fortnite': /\(para 6\)/, 'who won the football game': /\(para 2\)/, 'do you like taylor swift': /\(para 5\)/,
    'can you help with my science homework': /teacher/, 'what is your favorite food': /\(para 3\)/,
    'how are you': /ready to help/, 'what does paragraph 5 say': /\(para 5\)/, 'who was fdr': /doesn’t give that/
  };
  for (const [m, re] of Object.entries(cases)) {
    const r = say([m]);
    assert.match(r, re, `${m} -> ${r}`);
    rules(r);
  }
});

test('a thank you in the middle of a quiz is not graded as an answer', () => {
  const state = {};
  say(['Quiz me'], state);
  const r = say(['Quiz me', 'x', 'thanks'], state);
  assert.match(r, /welcome/);
});
