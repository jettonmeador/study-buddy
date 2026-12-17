// Browser tests for the page, with a pretend Worker. Nothing here reaches the
// internet: every request that isn't a local file is either answered by the
// pretend Worker or blocked.
// Run: npm run test:browser  (needs Playwright and Chromium)
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const pageUrl = (file, q = '') => 'file://' + path.join(root, file) + q;

let browser;
test.before(async () => { browser = await chromium.launch(); });
test.after(async () => { await browser.close(); });

// worker(body) decides each /chat answer: { status, json } or 'down'.
async function open({ file = 'index.html', query = '', worker = () => ({ status: 200, json: { reply: 'Look at (para 2). What did farmers plow up?', remainingThisHour: 15 } }), viewport } = {}) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1366, height: 768 } });
  const calls = [];
  await ctx.route('**/*', async route => {
    const url = route.request().url();
    if (url.startsWith('file://')) return route.continue();
    if (url.includes('workers.dev')) {
      const isHealth = url.endsWith('/health');
      const body = route.request().postData();
      calls.push({ url, body: body ? JSON.parse(body) : null });
      const answer = worker(isHealth ? 'health' : JSON.parse(body));
      if (answer === 'down') return route.abort('connectionrefused');
      return route.fulfill({ status: answer.status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(answer.json) });
    }
    return route.abort(); // fonts and anything else: not needed for these tests
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(pageUrl(file, query));
  return { ctx, page, calls, errors };
}

async function say(page, text) {
  const before = await page.locator('#log .sb-msg--tutor').count();
  await page.fill('#message', text);
  await page.click('#send');
  await page.waitForFunction(n => document.querySelectorAll('#log .sb-msg--tutor:not(.sb-thinking)').length > n, before, { timeout: 10000 });
}
const lastReply = page => page.locator('#log .sb-msg--tutor').last();

test('live tutor: replies come from the Worker, with no Demo label', async () => {
  const { ctx, page, calls, errors } = await open();
  assert.equal(await page.isHidden('#mode-tag'), true);
  await say(page, 'Why did the dust storms happen?');
  assert.equal(calls.length, 1);
  assert.deepEqual(Object.keys(calls[0].body).sort(), ['messages', 'visitorId']);
  assert.deepEqual(calls[0].body.messages, [{ role: 'user', content: 'Why did the dust storms happen?' }]);
  assert.match(await lastReply(page).innerText(), /What did farmers plow up/);
  assert.equal(await lastReply(page).locator('.sb-demo-tag').count(), 0);
  assert.equal(await page.isHidden('#demo-note'), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('Worker can’t be reached: switches to Demo mode, answers anyway, and stops calling the Worker', async () => {
  const { ctx, page, calls } = await open({ worker: () => 'down' });
  await say(page, 'Quiz me');
  assert.match(await page.locator('#log').innerText(), /Switched to Demo mode/i);
  assert.match(await lastReply(page).innerText(), /Demo reply[\s\S]*First question/);
  assert.equal(await page.isVisible('#mode-tag'), true);
  assert.match(await page.locator('#demo-note').innerText(), /try the live tutor again in about 3 minutes/);
  await say(page, 'grass');
  assert.equal(calls.length, 1, 'no second call while in Demo mode');
  assert.match(await lastReply(page).innerText(), /Correct/);
  await ctx.close();
});

test('daily budget used up: Demo mode with a calm note, until tomorrow', async () => {
  const { ctx, page } = await open({ worker: () => ({ status: 503, json: { error: 'budget', message: 'Study Buddy is resting for today.', retryAfter: 30000 } }) });
  await say(page, 'Explain a word: drought');
  assert.match(await page.locator('#log').innerText(), /resting for today[\s\S]*Demo mode/);
  assert.match(await lastReply(page).innerText(), /much less rain/);
  assert.match(await page.locator('#demo-note').innerText(), /back tomorrow/);
  await ctx.close();
});

test('hourly limit: Demo mode for the time the Worker gives, and a heads-up before it', async () => {
  let n = 0;
  const { ctx, page } = await open({ worker: () => (++n < 2
    ? { status: 200, json: { reply: 'Good thinking (para 1).', remainingThisHour: 1 } }
    : { status: 429, json: { error: 'rate_limit', message: 'You’ve sent a lot of messages this hour.', retryAfter: 600 } }) });
  await say(page, 'What covered the Plains?');
  assert.match(await page.locator('#message-hint').innerText(), /1 live message left this hour/);
  await say(page, 'and then?');
  assert.match(await page.locator('#log').innerText(), /used your live messages for this hour[\s\S]*about 10 minutes/);
  assert.match(await lastReply(page).locator('.sb-msg__who').innerText(), /Demo reply/i);
  await ctx.close();
});

test('a problem with the message itself shows an error and keeps the words, without Demo mode', async () => {
  const { ctx, page } = await open({ worker: () => ({ status: 413, json: { error: 'too_long', message: 'That message is a bit long.' } }) });
  await page.fill('#message', 'my long message');
  await page.click('#send');
  await page.waitForSelector('.sb-msg--note');
  assert.match(await page.locator('.sb-msg--note').innerText(), /Error: That message is a bit long/);
  assert.equal(await page.inputValue('#message'), 'my long message');
  assert.equal(await page.isHidden('#mode-tag'), true);
  await ctx.close();
});

test('after the Demo mode wait, the page tries the live tutor again and says so', async () => {
  let down = true;
  const { ctx, page, calls } = await open({ worker: () => (down ? 'down' : { status: 200, json: { reply: 'Welcome back (para 3).', remainingThisHour: 18 } }) });
  await say(page, 'hello');
  down = false;
  // Pretend the wait is over, then reload (the chat survives a reload in the same tab).
  await page.evaluate(() => { const s = JSON.parse(sessionStorage.getItem('studyBuddy.chat.v1')); s.fallbackUntil = Date.now() - 1000; sessionStorage.setItem('studyBuddy.chat.v1', JSON.stringify(s)); });
  await page.reload();
  assert.equal(await page.isHidden('#mode-tag'), true);
  await say(page, 'what about para 3');
  assert.equal(calls.length, 2);
  assert.match(await page.locator('#log').innerText(), /live tutor is back/);
  assert.equal(await lastReply(page).locator('.sb-demo-tag').count(), 0);
  // The Demo reply from before is still marked as one.
  assert.equal(await page.locator('#log .sb-demo-tag').count(), 1);
  // History sent to the Worker has only roles and words.
  assert.ok(calls[1].body.messages.every(m => Object.keys(m).join() === 'role,content'));
  await ctx.close();
});

test('citations become links, and a bare “paragraph 3” is linked too, as a safety net', async () => {
  const { ctx, page } = await open({ worker: () => ({ status: 200, json: { reply: 'Look at what the wind did (para 3) and compare paragraph 2. What changed?', remainingThisHour: 15 } }) });
  await say(page, 'why');
  const links = lastReply(page).locator('a.sb-cite');
  assert.deepEqual(await links.allInnerTexts(), ['para 3', 'paragraph 2']);
  await links.nth(1).click();
  await page.waitForFunction(() => document.getElementById('para-2').classList.contains('is-cited'));
  await ctx.close();
});

test('?demo=1 never calls the Worker', async () => {
  const { ctx, page, calls } = await open({ query: '?demo=1' });
  await say(page, 'Quiz me');
  assert.equal(calls.length, 0);
  assert.equal(await page.isVisible('#mode-tag'), true);
  assert.match(await page.locator('#demo-note').innerText(), /not a live AI/);
  await ctx.close();
});

test('Clear chat asks first, and Cancel keeps the chat', async () => {
  const { ctx, page } = await open();
  await say(page, 'hi');
  page.once('dialog', d => d.dismiss());
  await page.click('#clear');
  assert.equal(await page.locator('#log .sb-msg--student').count(), 1);
  page.once('dialog', d => d.accept());
  await page.click('#clear');
  assert.equal(await page.locator('#log .sb-msg--student').count(), 0);
  await ctx.close();
});

test('on a phone, Enter adds a new line and the hint says to tap Send', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await ctx.route('**/*', r => (r.request().url().startsWith('file://') ? r.continue() : r.abort()));
  const page = await ctx.newPage();
  await page.goto(pageUrl('index.html'));
  assert.match(await page.locator('#message-hint').innerText(), /Tap Send/);
  await page.fill('#message', 'line one');
  await page.focus('#message');
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#log .sb-msg--student').count(), 0, 'Enter did not send');
  await ctx.close();
});

test('teacher page: Check the live tutor reports connected, missing key, or not reachable', async () => {
  let answer = { status: 200, json: { ok: true, keySet: true } };
  const { ctx, page, calls } = await open({ file: 'teacher.html', worker: () => answer });
  await page.click('#check-live');
  await page.waitForSelector('.sb-check__result--ok');
  assert.match(await page.locator('#check-result').innerText(), /Connected/);
  assert.ok(calls[0].url.endsWith('.workers.dev/health'));
  answer = { status: 200, json: { ok: true, keySet: false } };
  await page.click('#check-live');
  await page.waitForFunction(() => /no API key/.test(document.getElementById('check-result').textContent));
  answer = 'down';
  await page.click('#check-live');
  await page.waitForFunction(() => /Not reachable/.test(document.getElementById('check-result').textContent));
  await ctx.close();
});

test('printing: the reading page prints only the study sheet; the teacher page prints its content', async () => {
  const a = await open();
  await a.page.evaluate(() => { window.print = () => {}; });
  await a.page.click('#save-notes');
  await a.page.emulateMedia({ media: 'print' });
  assert.equal(await a.page.isVisible('#study-sheet'), true);
  assert.equal(await a.page.isVisible('main'), false);
  await a.ctx.close();
  const t = await open({ file: 'teacher.html' });
  await t.page.emulateMedia({ media: 'print' });
  assert.equal(await t.page.isVisible('#cost'), true);
  await t.ctx.close();
});
