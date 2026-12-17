// Study Buddy: The Dust Bowl — the Worker that talks to Claude.
//
// The page never sees the API key. It sends the chat here; this Worker
// checks who is asking and whether there is budget left, then asks Claude
// and sends back the reply.
//
// Protections, in the order they run:
//   1. Only pages on ALLOWED_ORIGINS may call it (your GitHub Pages site).
//   2. The request must be small and well formed; each student message is
//      capped at MAX_MESSAGE_CHARS.
//   3. Each visitor gets MESSAGES_PER_HOUR messages an hour. One network
//      (a whole school shares one) gets NETWORK_MESSAGES_PER_HOUR.
//   4. Once DAILY_BUDGET_USD (or DAILY_MESSAGE_CAP) is reached, every request
//      stops until midnight UTC.
//   5. Each reply is capped at MAX_TOKENS.
//
// Privacy: nothing here logs or stores what students write. The rate limiter
// stores only a random visitor ID from the page and a one-way hash of the
// network address that changes every day.

import Anthropic from '@anthropic-ai/sdk';
import { SYSTEM_PROMPT } from './prompt.js';
import { BudgetKeeper } from './ledger.js';
import { tidyCitations } from './citations.js';

export { BudgetKeeper };

const DEFAULTS = {
  MODEL: 'claude-haiku-5-5',
  MAX_TOKENS: '300',
  MAX_MESSAGE_CHARS: '600',
  MESSAGES_PER_HOUR: '20',
  NETWORK_MESSAGES_PER_HOUR: '600',
  DAILY_BUDGET_USD: '1.00',
  DAILY_MESSAGE_CAP: '3000',
  // Claude Haiku 5.5 prices in US dollars per million tokens (prompts up to
  // 100K tokens). Check https://www.anthropic.com/pricing and update if needed.
  PRICE_INPUT_PER_MTOK: '0.10',
  PRICE_OUTPUT_PER_MTOK: '0.50'
};

const MAX_HISTORY = 12;              // messages sent to Claude (6 back-and-forths)
const MAX_ASSISTANT_CHARS = 1500;    // replies the page echoes back to us
const MAX_BODY_BYTES = 24 * 1024;
const VISITOR_ID = /^[a-zA-Z0-9-]{16,64}$/;

// Shown to students. Calm, plain, and never blaming.
const MESSAGES = {
  origin: 'This tutor only works on the Study Buddy page.',
  bad_request: 'Something about that message didn’t come through. Try sending it again.',
  too_long: 'That message is a bit long. Try saying it in fewer words (up to {n} characters).',
  rate_limit: 'You’ve sent a lot of messages this hour. Take a few minutes to reread the passage, then try again in about {m} minutes.',
  network_limit: 'Your school is sending a lot of messages right now. Try again in about {m} minutes.',
  budget: 'Study Buddy is resting for today. Try again tomorrow, and keep working with the reading in the meantime.',
  upstream: 'Study Buddy couldn’t answer just now. Wait a moment and try again. Your chat is still here.',
  refusal: 'I can’t help with that one. Let’s get back to the reading. Which paragraph would you like to look at together?'
};

function num(env, key) {
  const v = Number(env[key] ?? DEFAULTS[key]);
  return Number.isFinite(v) ? v : Number(DEFAULTS[key]);
}

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(s => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function corsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin'
  };
}

function json(body, status, origin, extra = {}) {
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra };
  if (origin) Object.assign(headers, corsHeaders(origin));
  return new Response(JSON.stringify(body), { status, headers });
}

function fail(code, status, origin, vars = {}, extra = {}, more = {}) {
  let message = MESSAGES[code];
  for (const [k, v] of Object.entries(vars)) message = message.replace(`{${k}}`, v);
  return json({ error: code, message, ...more }, status, origin, extra);
}

// Check the chat the page sent and turn it into the messages Claude gets.
export function cleanMessages(raw, maxChars) {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 40) return { error: 'bad_request' };
  const msgs = [];
  for (const m of raw) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') return { error: 'bad_request' };
    const content = m.content.trim();
    if (!content) return { error: 'bad_request' };
    if (m.role === 'user' && content.length > maxChars) return { error: 'too_long' };
    if (m.role === 'assistant' && content.length > MAX_ASSISTANT_CHARS) return { error: 'bad_request' };
    msgs.push({ role: m.role, content });
  }
  if (msgs[msgs.length - 1].role !== 'user') return { error: 'bad_request' };
  for (let i = 1; i < msgs.length; i++) if (msgs[i].role === msgs[i - 1].role) return { error: 'bad_request' };

  let recent = msgs.slice(-MAX_HISTORY);
  if (recent[0].role !== 'user') recent = recent.slice(1);
  return { messages: recent };
}

// The most this call could cost: every character counted as a token (a big
// overestimate), the system prompt billed as a fresh cache write, and a full
// MAX_TOKENS reply.
export function estimateCostUsd(messages, env) {
  const inPrice = num(env, 'PRICE_INPUT_PER_MTOK');
  const outPrice = num(env, 'PRICE_OUTPUT_PER_MTOK');
  const chars = SYSTEM_PROMPT.length + messages.reduce((n, m) => n + m.content.length, 0);
  return (chars * inPrice * 1.25 + num(env, 'MAX_TOKENS') * outPrice) / 1e6;
}

export function actualCostUsd(usage, env) {
  if (!usage) return 0;
  const inPrice = num(env, 'PRICE_INPUT_PER_MTOK');
  const outPrice = num(env, 'PRICE_OUTPUT_PER_MTOK');
  return (
    (usage.input_tokens || 0) * inPrice +
    (usage.cache_creation_input_tokens || 0) * inPrice * 1.25 +
    (usage.cache_read_input_tokens || 0) * inPrice * 0.1 +
    (usage.output_tokens || 0) * outPrice
  ) / 1e6;
}

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function ledgerCall(env, path, body) {
  const stub = env.BUDGET.get(env.BUDGET.idFromName('global'));
  const res = await stub.fetch(`https://ledger${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

// If Claude runs out of room mid-sentence, end at the last full sentence.
function tidyReply(text, stopReason) {
  let reply = text.trim();
  if (stopReason === 'max_tokens') {
    const cut = Math.max(reply.lastIndexOf('. '), reply.lastIndexOf('? '), reply.lastIndexOf('." '));
    if (cut > 40) reply = reply.slice(0, cut + 1);
  }
  // "paragraph 3" becomes "(para 3)", the form the page links. See citations.js.
  return tidyCitations(reply);
}

async function askClaude(env, messages) {
  const client = new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    // Always name the address, so nothing else on the machine can redirect it.
    // ANTHROPIC_BASE_URL is only set for local testing against a fake server.
    baseURL: env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com',
    maxRetries: 1,
    timeout: 25_000
  });
  return client.messages.create({
    model: env.MODEL || DEFAULTS.MODEL,
    max_tokens: num(env, 'MAX_TOKENS'),
    // Short tutoring replies don't need extended thinking, and thinking
    // tokens would eat into the small reply cap. Low effort keeps it quick.
    thinking: { type: 'disabled' },
    output_config: { effort: 'low' },
    system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
    messages
  });
}

async function handleChat(request, env, origin) {
  if (!env.ANTHROPIC_API_KEY) return fail('upstream', 503, origin);

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return fail('too_long', 413, origin, { n: num(env, 'MAX_MESSAGE_CHARS') });
  let body;
  try { body = JSON.parse(raw); } catch { return fail('bad_request', 400, origin); }
  if (!body || typeof body.visitorId !== 'string' || !VISITOR_ID.test(body.visitorId)) return fail('bad_request', 400, origin);

  const cleaned = cleanMessages(body.messages, num(env, 'MAX_MESSAGE_CHARS'));
  if (cleaned.error === 'too_long') return fail('too_long', 413, origin, { n: num(env, 'MAX_MESSAGE_CHARS') });
  if (cleaned.error) return fail('bad_request', 400, origin);

  const nowMs = Date.now();
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const keys = {
    visitor: await sha256(`visitor:${body.visitorId}`),
    // Salted with today's date so the stored value can't be turned back
    // into an address or linked across days.
    network: await sha256(`network:${new Date(nowMs).toISOString().slice(0, 10)}:${ip}`)
  };
  const estimateUsd = estimateCostUsd(cleaned.messages, env);
  const limits = {
    budgetUsd: num(env, 'DAILY_BUDGET_USD'),
    dailyMessageCap: num(env, 'DAILY_MESSAGE_CAP'),
    perVisitorPerHour: num(env, 'MESSAGES_PER_HOUR'),
    perNetworkPerHour: num(env, 'NETWORK_MESSAGES_PER_HOUR')
  };

  const gate = await ledgerCall(env, '/reserve', { keys, limits, estimateUsd, nowMs });
  if (!gate.ok) {
    // retryAfter is also in the body: browsers can't read the Retry-After
    // header across origins, and the page uses it to time its Demo mode.
    const retry = { 'Retry-After': String(gate.retryAfter) };
    if (gate.reason === 'budget') return fail('budget', 503, origin, {}, retry, { retryAfter: gate.retryAfter });
    return fail(gate.reason, 429, origin, { m: Math.max(1, Math.ceil(gate.retryAfter / 60)) }, retry, { retryAfter: gate.retryAfter });
  }

  let response;
  try {
    response = await askClaude(env, cleaned.messages);
  } catch (err) {
    // A failed call costs nothing, so give the held-back amount back.
    await ledgerCall(env, '/settle', { estimateUsd, actualUsd: 0, nowMs });
    const status = err instanceof Anthropic.APIError && err.status ? err.status : 'network';
    console.log(JSON.stringify({ event: 'claude_error', status })); // no student text
    // The monthly spend limit in the Claude Console has been reached: a limit
    // you set (400) or your usage tier's cap (429). Show students the same calm
    // "resting" message as the daily budget.
    if ((status === 400 || status === 429) && /reached your (specified )?(workspace )?API usage limits|enforced_spend_limit_reached/i.test(String(err.message))) {
      return fail('budget', 503, origin);
    }
    return fail('upstream', 502, origin);
  }

  await ledgerCall(env, '/settle', { estimateUsd, actualUsd: actualCostUsd(response.usage, env), nowMs });

  if (response.stop_reason === 'refusal') {
    return json({ reply: MESSAGES.refusal, remainingThisHour: gate.remainingThisHour }, 200, origin);
  }
  const text = response.content.filter(b => b.type === 'text').map(b => b.text).join('\n');
  const reply = tidyReply(text, response.stop_reason);
  if (!reply) return fail('upstream', 502, origin);
  return json({ reply, remainingThisHour: gate.remainingThisHour }, 200, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = (request.headers.get('Origin') || '').replace(/\/+$/, '');
    const allowed = origin && allowedOrigins(env).includes(origin);

    if (url.pathname === '/health' && request.method === 'GET') {
      return json({ ok: true, keySet: Boolean(env.ANTHROPIC_API_KEY) }, 200, allowed ? origin : null);
    }
    if (url.pathname !== '/chat') return json({ error: 'not_found' }, 404, null);

    // Browsers send the page's origin with every cross-site request. Anything
    // without an allowed origin is turned away before it can cost money.
    if (!allowed) return fail('origin', 403, null);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });
    if (request.method !== 'POST') return fail('bad_request', 405, origin);
    if (!(request.headers.get('Content-Type') || '').includes('application/json')) return fail('bad_request', 415, origin);

    return handleChat(request, env, origin);
  }
};
