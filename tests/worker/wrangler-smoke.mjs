// Runs the real Worker in Cloudflare's local runtime (wrangler dev) and sends
// it fake requests. A fake Claude server stands in for the API, so no key or
// Cloudflare account is needed.
//
// Run from the project root:  npm run test:wrangler
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { startFakeClaude, PAGES_ORIGIN } from './helpers.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const workerDir = path.resolve(here, '../../worker');
import net from 'node:net';

// Pick a free port so an old run can never answer for this one.
const PORT = await new Promise(resolve => {
  const srv = net.createServer().listen(0, '127.0.0.1', () => { const { port } = srv.address(); srv.close(() => resolve(port)); });
});
const BASE = `http://127.0.0.1:${PORT}`;

const claude = await startFakeClaude();
const vars = {
  ANTHROPIC_API_KEY: 'sk-ant-test-not-a-real-key',
  ANTHROPIC_BASE_URL: claude.url,
  MESSAGES_PER_HOUR: '3',
  DAILY_BUDGET_USD: '0.004'
};
const args = ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', path.join(workerDir, '.wrangler/smoke-' + Date.now())];
for (const [k, v] of Object.entries(vars)) args.push('--var', `${k}:${v}`);

// Run wrangler in its own process group so the whole group (wrangler and
// workerd) can be stopped at the end.
const wranglerBin = path.join(workerDir, 'node_modules/wrangler/bin/wrangler.js');
const dev = spawn(process.execPath, [wranglerBin, ...args.slice(1)], { cwd: workerDir, detached: true, env: { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_PROXY: '127.0.0.1,localhost' }, stdio: ['ignore', 'pipe', 'pipe'] });
const stopDev = () => { try { process.kill(-dev.pid, 'SIGTERM'); } catch {} };
process.on('exit', stopDev);
let log = '';
dev.stdout.on('data', d => { log += d; });
dev.stderr.on('data', d => { log += d; });

async function waitForReady() {
  for (let i = 0; i < 120; i++) {
    try { if ((await fetch(`${BASE}/health`)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('wrangler dev did not start:\n' + log);
}

let visitor = 0;
const send = ({ origin = PAGES_ORIGIN, content = 'Quiz me', visitorId } = {}) => fetch(`${BASE}/chat`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
  body: JSON.stringify({ visitorId: visitorId || `smoke-visitor-${String(++visitor).padStart(6, '0')}`, messages: [{ role: 'user', content }] })
});

const results = [];
async function check(name, fn) {
  try { await fn(); results.push(['ok', name]); } catch (e) { results.push(['FAIL', name + ': ' + e.message]); }
}

try {
  await waitForReady();

  await check('normal request gets a reply', async () => {
    const r = await send();
    assert.equal(r.status, 200, await r.clone().text());
    assert.match((await r.json()).reply, /para 2/);
  });
  await check('wrong origin gets 403', async () => {
    assert.equal((await send({ origin: 'https://someone-else.example' })).status, 403);
    assert.equal((await send({ origin: null })).status, 403);
  });
  await check('oversized message gets 413', async () => {
    assert.equal((await send({ content: 'x'.repeat(601) })).status, 413);
  });
  await check('4th message in an hour from one visitor gets 429 (limit set to 3 for this test)', async () => {
    const id = 'smoke-visitor-ratelimit-1';
    for (let i = 0; i < 3; i++) assert.equal((await send({ visitorId: id })).status, 200);
    const r = await send({ visitorId: id });
    assert.equal(r.status, 429);
    assert.ok(r.headers.get('retry-after'));
  });
  await check('budget stop: requests get 503 once the daily budget is used (budget set to $0.004)', async () => {
    let status = 200;
    for (let i = 0; i < 200 && status === 200; i++) status = (await send()).status;
    assert.equal(status, 503);
    assert.equal((await send()).status, 503);
  });
  await check('the Worker never sent anything to Claude for blocked requests', async () => {
    const before = claude.calls.length;
    await send({ origin: 'https://someone-else.example' });
    await send({ content: 'x'.repeat(601) });
    assert.equal(claude.calls.length, before);
  });
} finally {
  stopDev();
  await claude.close();
}

for (const [s, n] of results) console.log(`${s.padEnd(4)} ${n}`);
const failed = results.filter(([s]) => s !== 'ok').length;
console.log(failed ? `\n${failed} check(s) failed.` : '\nAll wrangler dev checks passed.');
process.exit(failed ? 1 : 0);
