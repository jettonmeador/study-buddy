// Test helpers: a fake Claude API and a fake Cloudflare environment.
// No real API key or Cloudflare account is needed.
import http from 'node:http';
import { BudgetKeeper } from '../../worker/src/ledger.js';

export const PAGES_ORIGIN = 'https://jettonmeador.github.io';
export const FAKE_KEY = 'sk-ant-test-not-a-real-key';

// A tiny stand-in for api.anthropic.com. `mode` decides how it answers.
export async function startFakeClaude() {
  const state = { mode: 'ok', calls: [] };
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    state.calls.push({ path: req.url, headers: req.headers, body: raw ? JSON.parse(raw) : null });
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', 'request-id': 'req_test' });
      res.end(JSON.stringify(body));
    };
    if (state.mode === 'error') return send(500, { type: 'error', error: { type: 'api_error', message: 'boom' } });
    if (state.mode === 'tier_cap') return send(429, { type: 'error', error: { type: 'rate_limit_error', message: 'You have reached your API usage limits: your organization has crossed its monthly API usage threshold, set based on your organization\'s API tier. You will regain access on 2027-01-01 at 00:00 UTC.', details: { error_code: 'enforced_spend_limit_reached' } } });
    if (state.mode === 'spend_limit') return send(400, { type: 'error', error: { type: 'invalid_request_error', message: 'You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.' } });
    const base = {
      id: 'msg_test', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
      stop_sequence: null,
      usage: { input_tokens: 40, cache_creation_input_tokens: 0, cache_read_input_tokens: 1500, output_tokens: 60 }
    };
    if (state.mode === 'refusal') {
      return send(200, { ...base, content: [], stop_reason: 'refusal', stop_details: { type: 'refusal', category: null, explanation: null } });
    }
    if (state.mode === 'bare_paragraphs') {
      return send(200, { ...base, stop_reason: 'end_turn', content: [{ type: 'text', text: 'Black blizzards are a good thing to look for in paragraph 3. What were the strong winds carrying up into the air (para 3)?' }] });
    }
    send(200, {
      ...base,
      content: [{ type: 'text', text: 'Good question. Look at the second paragraph again (para 2). What did farmers do to the grass?' }],
      stop_reason: 'end_turn'
    });
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  state.url = `http://127.0.0.1:${server.address().port}`;
  state.close = () => new Promise(r => server.close(r));
  return state;
}

// An in-memory version of Durable Object storage.
class MemoryStorage {
  constructor() { this.map = new Map(); }
  async get(k) { return structuredClone(this.map.get(k)); }
  async put(k, v) { this.map.set(k, structuredClone(v)); }
  async delete(k) { this.map.delete(k); }
  async list({ prefix }) { return new Map([...this.map].filter(([k]) => k.startsWith(prefix))); }
}

export function makeEnv(overrides = {}) {
  const keeper = new BudgetKeeper({ storage: new MemoryStorage() });
  return {
    ANTHROPIC_API_KEY: FAKE_KEY,
    ALLOWED_ORIGINS: PAGES_ORIGIN,
    BUDGET: {
      idFromName: name => name,
      get: () => ({ fetch: (url, init) => keeper.fetch(new Request(url, init)) })
    },
    keeper,
    ...overrides
  };
}

let visitorCounter = 0;
export function newVisitorId() {
  visitorCounter += 1;
  return `test-visitor-${String(visitorCounter).padStart(8, '0')}`;
}

export function chatRequest({ origin = PAGES_ORIGIN, messages, visitorId, ip = '203.0.113.7', body, method = 'POST' } = {}) {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin;
  return new Request('https://study-buddy.example.workers.dev/chat', {
    method,
    headers,
    body: method === 'POST'
      ? (body ?? JSON.stringify({ visitorId: visitorId ?? newVisitorId(), messages: messages ?? [{ role: 'user', content: 'Quiz me' }] }))
      : undefined
  });
}
