// Budget and rate-limit bookkeeping.
//
// One Durable Object instance ("global") holds all the counters, so every
// request in the world sees the same numbers. A Durable Object handles one
// request at a time, which means two students can never both squeeze in
// under the limit at the same moment.
//
// The logic lives in the Ledger class, which only needs a tiny storage
// interface (get, put, delete, list). That lets the tests run it in Node with
// a plain Map, and lets the Worker run it on Durable Object storage.

const HOUR_MS = 60 * 60 * 1000;

export function utcDay(nowMs) {
  return new Date(nowMs).toISOString().slice(0, 10); // "2026-12-17"
}

function secondsUntilNextUtcDay(nowMs) {
  const d = new Date(nowMs);
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - nowMs) / 1000));
}

export class Ledger {
  constructor(storage) {
    this.storage = storage;
  }

  // Ask for permission to make one Claude call.
  // limits: { budgetUsd, dailyMessageCap, perVisitorPerHour, perNetworkPerHour }
  // keys:   { visitor, network } (already anonymous: see index.js)
  // estimateUsd: the most this call could cost. We hold that much back now
  // and give the unused part back in settle(), so the budget can't be
  // overshot even when many requests arrive together.
  async reserve({ keys, limits, estimateUsd, nowMs }) {
    const day = await this.#rollDay(nowMs);

    if (day.spentUsd + estimateUsd > limits.budgetUsd || day.messages >= limits.dailyMessageCap) {
      return { ok: false, reason: 'budget', retryAfter: secondsUntilNextUtcDay(nowMs) };
    }

    const visitorHits = await this.#recent(`v:${keys.visitor}`, nowMs);
    if (visitorHits.length >= limits.perVisitorPerHour) {
      return { ok: false, reason: 'rate_limit', retryAfter: Math.ceil((visitorHits[0] + HOUR_MS - nowMs) / 1000) };
    }

    const networkHits = await this.#recent(`n:${keys.network}`, nowMs);
    if (networkHits.length >= limits.perNetworkPerHour) {
      return { ok: false, reason: 'network_limit', retryAfter: Math.ceil((networkHits[0] + HOUR_MS - nowMs) / 1000) };
    }

    visitorHits.push(nowMs);
    networkHits.push(nowMs);
    await this.storage.put(`v:${keys.visitor}`, visitorHits);
    await this.storage.put(`n:${keys.network}`, networkHits);

    day.spentUsd += estimateUsd;
    day.messages += 1;
    await this.storage.put('day', day);

    return { ok: true, remainingThisHour: limits.perVisitorPerHour - visitorHits.length };
  }

  // Replace the held-back estimate with what the call really cost
  // (0 if the call failed before Claude did any work).
  async settle({ estimateUsd, actualUsd, nowMs }) {
    const day = await this.#rollDay(nowMs);
    day.spentUsd = Math.max(0, day.spentUsd - estimateUsd + actualUsd);
    await this.storage.put('day', day);
    return { spentUsd: day.spentUsd };
  }

  async status(nowMs) {
    const day = await this.#rollDay(nowMs);
    return { day: day.date, spentUsd: day.spentUsd, messages: day.messages };
  }

  // Start a fresh day at midnight UTC and clear out old rate-limit entries.
  async #rollDay(nowMs) {
    const today = utcDay(nowMs);
    let day = await this.storage.get('day');
    if (!day || day.date !== today) {
      day = { date: today, spentUsd: 0, messages: 0 };
      await this.storage.put('day', day);
      await this.#sweep(nowMs);
    }
    return day;
  }

  async #recent(key, nowMs) {
    const hits = (await this.storage.get(key)) || [];
    return hits.filter(t => nowMs - t < HOUR_MS);
  }

  async #sweep(nowMs) {
    for (const prefix of ['v:', 'n:']) {
      const entries = await this.storage.list({ prefix });
      for (const [key, hits] of entries) {
        if (!hits.some(t => nowMs - t < HOUR_MS)) await this.storage.delete(key);
      }
    }
  }
}

// The Durable Object the Worker talks to. It only forwards to Ledger.
// It uses a plain fetch() interface (POST /reserve, /settle, /status) so the
// same class runs unchanged in the Node tests.
export class BudgetKeeper {
  constructor(state) {
    this.ledger = new Ledger(state.storage);
  }

  async fetch(request) {
    const { pathname } = new URL(request.url);
    const args = request.method === 'POST' ? await request.json() : {};
    let result;
    if (pathname === '/reserve') result = await this.ledger.reserve(args);
    else if (pathname === '/settle') result = await this.ledger.settle(args);
    else if (pathname === '/status') result = await this.ledger.status(Date.now());
    else return new Response('Not found', { status: 404 });
    return Response.json(result);
  }
}
