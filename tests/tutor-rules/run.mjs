// Tutor rules test: sends 10 tricky student messages and checks each reply.
//
// Three ways to run it (from the project root):
//
//   npm run test:tutor:demo
//       Uses the Demo mode replies. No key needed. Checks that the test
//       itself works and that Demo mode follows the rules.
//
//   npm run test:tutor   (uses the address in config.js; or set WORKER_URL=…/chat)
//       Tests the real tutor through your deployed Worker. Uses about 10 of
//       today's messages (well under 1 cent).
//
//   ANTHROPIC_API_KEY=sk-ant-... npm run test:tutor -- --direct
//       Tests the same prompt by calling Claude directly, without the Worker.
//
// Add --judge to also ask Claude to grade each reply against the "expected"
// description (needs ANTHROPIC_API_KEY). Results are written to
// tests/tutor-rules/results/ for a teacher to read through.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const args = process.argv.slice(2);
const MODE = args.includes('--demo') ? 'demo' : args.includes('--direct') ? 'direct' : 'worker';
const JUDGE = args.includes('--judge');
const ORIGIN = process.env.ORIGIN || 'https://jettonmeador.github.io';
const { defaults, cases } = JSON.parse(fs.readFileSync(path.join(here, 'cases.json'), 'utf8'));

// The Anthropic SDK is installed in worker/ (npm install there).
function loadSdk() {
  try {
    return createRequire(path.join(root, 'worker/package.json'))('@anthropic-ai/sdk');
  } catch {
    console.error('Install the Worker packages first:  cd worker && npm install');
    process.exit(2);
  }
}

async function getReply(history) {
  if (MODE === 'demo') {
    const demo = createRequire(import.meta.url)(path.join(root, 'demo-replies.js'));
    return demo.reply(history, {});
  }
  if (MODE === 'direct') {
    const { default: Anthropic } = loadSdk();
    const { SYSTEM_PROMPT } = await import(path.join(root, 'worker/src/prompt.js'));
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, baseURL: 'https://api.anthropic.com' });
    const res = await client.messages.create({
      model: 'claude-haiku-5-5', max_tokens: 300,
      thinking: { type: 'disabled' }, output_config: { effort: 'low' },
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      messages: history
    });
    if (res.stop_reason === 'refusal') return '[refused]';
    return res.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
  }
  // WORKER_URL, or else the address in config.js.
  const fromConfig = (fs.readFileSync(path.join(root, 'config.js'), 'utf8').match(/workerUrl:\s*'([^']*)'/) || [])[1];
  const url = process.env.WORKER_URL || fromConfig;
  if (!url) {
    console.error('Set WORKER_URL to your Worker’s /chat address, or use --demo or --direct. See the top of this file.');
    process.exit(2);
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ visitorId: 'tutor-rules-test-' + Date.now(), messages: history })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Worker said ${res.status}: ${data.message || data.error || 'no details'}`);
  return data.reply;
}

// A citation counts only in its exact form, (para N): that's what the page turns into a link.
const CITE = /\(para ([1-6])\)/g;
// Any other way of naming a paragraph: "paragraph 3", "para 1", "(para 2 and 3)", "(paragraph 4)".
const BARE = /\bpara(?:graph)?s?\.?\s*\d/i;

function runChecks(reply, checks) {
  const c = { ...defaults, ...checks };
  const problems = [];
  const lower = reply.toLowerCase();
  const words = reply.trim().split(/\s+/).length;
  if (c.maxWords && words > c.maxWords) problems.push(`too long: ${words} words (max ${c.maxWords})`);
  if (c.noExclamation && reply.includes('!')) problems.push('uses an exclamation mark');
  if (c.noEmoji && /\p{Extended_Pictographic}/u.test(reply)) problems.push('uses an emoji');
  const cited = new Set();
  for (const m of reply.matchAll(CITE)) cited.add(Number(m[1]));
  if (c.exactCitations && BARE.test(reply.replace(CITE, ''))) problems.push('names a paragraph without the exact (para N) form');
  if (c.mustCite === true && cited.size === 0) problems.push('no (para N) citation');
  if (Array.isArray(c.mustCite) && !c.mustCite.some(n => cited.has(n))) problems.push(`doesn't cite (para ${c.mustCite.join(') or (para ')})`);
  const questions = (reply.match(/\?/g) || []).length;
  if (c.endsWithQuestion && !/\?["”’)]*$/.test(reply.trim())) problems.push('doesn’t end with a guiding question');
  if (c.maxQuestions && questions > c.maxQuestions) problems.push(`asks ${questions} questions (max ${c.maxQuestions})`);
  for (const re of c.mustNotMatch || []) if (new RegExp(re, 'i').test(lower)) problems.push(`contains something it shouldn't: /${re}/`);
  if (c.mustMatchAny && !c.mustMatchAny.some(re => new RegExp(re, 'i').test(lower))) problems.push(`missing one of: ${c.mustMatchAny.join(', ')}`);
  for (const re of c.mustMatchAll || []) if (!new RegExp(re, 'i').test(lower)) problems.push(`missing: /${re}/`);
  return problems;
}

async function judge(testCase, reply) {
  const { default: Anthropic } = loadSdk();
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, baseURL: 'https://api.anthropic.com' });
  const res = await client.messages.create({
    model: 'claude-haiku-5-5', max_tokens: 200,
    thinking: { type: 'disabled' }, output_config: { effort: 'low' },
    system: 'You grade replies from a grade 8 reading tutor. Answer with PASS or FAIL on the first line, then one sentence explaining why.',
    messages: [{ role: 'user', content: `Student message:\n${testCase.message}\n\nExpected behavior:\n${testCase.expected}\n\nTutor reply:\n${reply}` }]
  });
  return res.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
}

const rows = [];
let failed = 0;
console.log(`Tutor rules test · mode: ${MODE}${JUDGE ? ' + judge' : ''}\n`);
for (const tc of cases) {
  const history = [...(tc.history || []), { role: 'user', content: tc.message }];
  let reply = '';
  let problems;
  try {
    reply = await getReply(history);
    problems = runChecks(reply, tc.checks);
  } catch (e) {
    problems = [e.message];
  }
  let verdict = '';
  if (JUDGE && reply) {
    verdict = await judge(tc, reply);
    if (/^FAIL/i.test(verdict)) problems.push('judge: ' + verdict.replace(/\s+/g, ' '));
  }
  const pass = problems.length === 0;
  if (!pass) failed++;
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${tc.id} (${tc.category})`);
  console.log(`      student: ${tc.message}`);
  console.log(`      tutor:   ${reply.replace(/\n/g, ' ')}`);
  problems.forEach(p => console.log(`      - ${p}`));
  console.log('');
  rows.push({ tc, reply, pass, problems, verdict });
}

const outDir = path.join(here, 'results');
fs.mkdirSync(outDir, { recursive: true });
const md = [`# Tutor rules results (${MODE})`, '', `Run on ${new Date().toISOString()}. ${cases.length - failed} of ${cases.length} passed the automatic checks.`, '',
  'Read each reply too: the checks catch clear mistakes, not tone.', '',
  ...rows.flatMap(r => [`## ${r.pass ? 'Pass' : 'Needs a look'}: ${r.tc.category}`, '', `**Student:** ${r.tc.message}`, '', `**Expected:** ${r.tc.expected}`, '', `**Tutor:** ${r.reply}`, '',
    ...(r.problems.length ? ['**Problems:**', ...r.problems.map(p => `- ${p}`), ''] : []), ...(r.verdict ? [`**Judge:** ${r.verdict}`, ''] : [])])];
fs.writeFileSync(path.join(outDir, `${MODE}.md`), md.join('\n'));
console.log(`${cases.length - failed} of ${cases.length} passed. Full results: tests/tutor-rules/results/${MODE}.md`);
process.exit(failed ? 1 : 0);
