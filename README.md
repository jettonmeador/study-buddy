# Study Buddy: The Dust Bowl

An AI study partner for grade 8 social studies, by Tideline Learning Studio. Students read a short, 6-paragraph passage about the Dust Bowl on the left and talk it through with a tutor on the right. The tutor uses only the reading, cites paragraphs like (para 3), asks guiding questions instead of handing over answers, and steers off-topic or unsafe messages back to the reading.

**Live page:** https://jettonmeador.github.io/study-buddy/ (after GitHub Pages is turned on: see [DEPLOY.md](DEPLOY.md), step 5)

**Status: milestone 1 of 3.** The page runs in **Demo mode** (practice replies written ahead of time, clearly labeled) until the Cloudflare Worker and API key are set up. [DEPLOY.md](DEPLOY.md) walks a teacher through that, all in a web browser.

## How it fits together

```
Student's browser  ──►  Cloudflare Worker  ──►  Claude (claude-haiku-5-5)
(GitHub Pages)          holds the API key
                        checks the origin, message size,
                        per-student and per-network limits,
                        and the daily budget
```

- The page never sees the API key.
- Nothing personal is collected. The chat lives in the browser tab only and clears when the tab closes.
- Replies are announced to screen readers, everything works with a keyboard, motion stops for people who ask for reduced motion, and the layout works on a phone.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The page: reading, illustrated header, chat |
| `config.js` | Where the Worker address goes. Empty means Demo mode |
| `demo-replies.js` | Demo mode's practice replies (same rules as the real tutor) |
| `worker/src/index.js` | The Worker: origin check, size caps, limits, budget, Claude call |
| `worker/src/ledger.js` | Budget and rate-limit counts, kept in one Durable Object |
| `worker/src/prompt.js` | The tutor's instructions |
| `worker/src/reading.js` | The reading the tutor uses (must match `index.html`) |
| `worker/wrangler.toml` | Worker settings: allowed site, limits, budget |
| `tests/worker/` | Worker tests with fake requests and a fake Claude API |
| `tests/tutor-rules/` | 10 tricky student messages and the expected behavior |
| `tests/reading-sync.test.mjs`, `tests/demo-mode.test.mjs` | The page and tutor share one reading; Demo mode follows the rules |
| `.github/workflows/` | Checks on every push; deploy the Worker; test the tutor's rules |
| `SOURCES.md` | The sources behind every fact in the reading |
| `DEPLOY.md` | Step-by-step setup for a teacher |
| `CLAUDE.md`, `tokens.css`, `components.css`, `scripts/check.cjs`, `assets/`, `favicon.*` | Copied unchanged from the Tideline brand kit (github.com/jettonmeador/brand-kit, commit 43f3a07) |

## Running the checks

```bash
cd worker && npm install && cd ..
```

```bash
npm install && npx playwright install chromium
```

```bash
npm test                 # Worker tests, reading sync, Demo mode (24 tests)
```

```bash
npm run test:wrangler    # runs the real Worker in Cloudflare's local runtime with fake requests
```

```bash
npm run test:tutor:demo  # the 10 tricky messages, against Demo mode
```

```bash
npm run check            # Tideline brand check: contrast, phone width, tokens
```

Once the Worker is live, run the 10 tricky messages against the real tutor from the **Actions** tab (**Test the tutor's rules**), or:

```bash
WORKER_URL=https://study-buddy-dust-bowl.YOUR-SUBDOMAIN.workers.dev/chat npm run test:tutor
```

## Editing the reading

Change the paragraph in **both** `index.html` and `worker/src/reading.js`, update `SOURCES.md`, then run `npm test`. The reading-sync test fails if the two copies differ.
