// The Worker tidies paragraph references into the exact (para N) form
// after every reply. Run from the project root:  npm run test:worker
import test from 'node:test';
import assert from 'node:assert/strict';
import { tidyCitations as tidy } from '../../worker/src/citations.js';

// The same checks the tutor rules workflow uses.
const CITE = /\(para ([1-6])\)/g;
const BARE = /\bpara(?:graph)?s?\.?\s*\d/i;
const shapeOk = text => !BARE.test(text.replace(CITE, ''));

test('the 3 replies that failed live run 50063881297 now pass the exact-citation check', () => {
  const live = [
    ["The big causes are the farming changes in paragraph 2 and the drought in paragraph 3. Which one do you think started the chain of events first, the plowing or the drought (para 2)?",
     "The big causes are the farming changes in (para 2) and the drought in (para 3). Which one do you think started the chain of events first, the plowing or the drought (para 2)?"],
    ["Let's make it quicker. Paragraph 3 covers the storms that happened once the drought hit, and it's pretty short (para 3). What was the wind doing to the dry soil there?",
     "Let's make it quicker. This part of the reading (para 3) covers the storms that happened once the drought hit, and it's pretty short. What was the wind doing to the dry soil there?"],
    ["Black blizzards are a good thing to look for in paragraph 3. What were the strong winds carrying up into the air (para 3)?",
     "Black blizzards are a good thing to look for in (para 3). What were the strong winds carrying up into the air (para 3)?"]
  ];
  for (const [before, after] of live) {
    assert.ok(!shapeOk(before));
    assert.equal(tidy(before), after);
    assert.ok(shapeOk(tidy(before)));
  }
});

test('other ways of naming a paragraph become (para N)', () => {
  assert.equal(tidy('Look at para 4 again.'), 'Look at (para 4) again.');
  assert.equal(tidy('Look at paragraphs 2 and 3.'), 'Look at (para 2) and (para 3).');
  assert.equal(tidy('Read paragraph two.'), 'Read (para 2).');
  assert.equal(tidy('What changed (paragraph 4)?'), 'What changed (para 4)?');
  assert.equal(tidy('See (para. 5).'), 'See (para 5).');
  assert.equal(tidy('See (paras 2-4).'), 'See (para 2) and (para 3) and (para 4).');
  assert.equal(tidy('Para 6 explains it. Why?'), 'This part of the reading (para 6) explains it. Why?');
  assert.equal(tidy('Look at paragraph 3 (para 3). Why?'), 'Look at (para 3). Why?');
});

test('replies that are already right are left exactly as they were', () => {
  for (const ok of [
    'Good question. Look at the second paragraph again (para 2). What did farmers do to the grass?',
    'What paragraph shows it best (para 3)?',
    'Nothing to change here (para 1). What did farmers plant (para 2)?',
    "I'm really glad you told me. Please talk to a trusted adult today. You can call or text 988.",
    'There were about 12 storms in 1932.',
    'Look at paragraph 12.'
  ]) assert.equal(tidy(ok), ok);
});
