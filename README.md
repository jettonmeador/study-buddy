# Study Buddy: The Dust Bowl

An AI study partner for grade 8 social studies, by Tideline Learning Studio. Students read a short, 6-paragraph passage about the Dust Bowl on the left and talk it through with a tutor on the right. The tutor uses only the reading, cites paragraphs like (para 3), asks guiding questions instead of handing over answers, and steers off-topic or unsafe messages back to the reading.

**Live page:** https://jettonmeador.github.io/study-buddy/ (after GitHub Pages is turned on: see [DEPLOY.md](DEPLOY.md), step 5)

**Status: milestone 2 of 3.** Milestone 2 added study tools (tap a bold word for its meaning, an Easier reading switch, and Save my study notes), a page for teachers ([teacher.html](teacher.html)), wider Demo mode, a $5 Console spend limit step, and a re-check of paragraphs 4 and 6. The page runs in **Demo mode** (practice replies written ahead of time, clearly labeled) until the Cloudflare Worker and API key are set up. [DEPLOY.md](DEPLOY.md) walks a teacher through that, all in a web browser.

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
- Students can tap any bold word for a short definition, switch on **Easier reading** (shorter sentences, same facts and paragraph numbers), and **Save my study notes** as a one-page sheet through the browser's print window. Nothing is uploaded.
- Replies are announced to screen readers, everything works with a keyboard, motion stops for people who ask for reduced motion, and the layout works on a phone.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The page: reading, illustrated header, chat, study tools |
| `teacher.html` | For teachers: what the tutor does, setup, cost for a class of 30, budget, classroom norms, privacy questions |
| `vocab.js` | The bold words and their definitions (used by the page and Demo mode) |
| `scripts/build-reading.mjs` | Builds the reading's paragraphs in `index.html` from `worker/src/reading.js` and `vocab.js` |
| `config.js` | Where the Worker address goes. Empty means Demo mode |
| `demo-replies.js` | Demo mode's practice replies (same rules as the real tutor) |
| `worker/src/index.js` | The Worker: origin check, size caps, limits, budget, Claude call |
| `worker/src/ledger.js` | Budget and rate-limit counts, kept in one Durable Object |
| `worker/src/prompt.js` | The tutor's instructions |
| `worker/src/reading.js` | The reading, both standard and easier versions, and the key facts each version must keep |
| `worker/wrangler.toml` | Worker settings: allowed site, limits, budget |
| `tests/worker/` | Worker tests with fake requests and a fake Claude API |
| `tests/tutor-rules/` | 10 tricky student messages and the expected behavior |
| `tests/*.test.mjs` | The page and tutor share one reading; the easier reading keeps every fact; vocabulary; Demo mode covers every starter for every paragraph |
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
npm test                 # Worker tests, reading sync, easier reading, vocabulary, Demo mode
```

```bash
npm run test:wrangler    # runs the real Worker in Cloudflare's local runtime with fake requests
```

```bash
npm run test:tutor:demo  # the 10 tricky messages, against Demo mode
```

```bash
npm run check            # Tideline brand check on index.html and teacher.html
```

Once the Worker is live, run the 10 tricky messages against the real tutor from the **Actions** tab (**Test the tutor's rules**), or:

```bash
WORKER_URL=https://study-buddy-dust-bowl.YOUR-SUBDOMAIN.workers.dev/chat npm run test:tutor
```

## Editing the reading

1. Change the paragraph in `worker/src/reading.js`, in both `PARAGRAPHS` and `EASY_PARAGRAPHS`. Update `KEY_FACTS` if a fact changes.
2. Run `node scripts/build-reading.mjs` to rebuild the paragraphs in `index.html`, with the bold words from `vocab.js`.
3. Update `SOURCES.md`, then run `npm test`. The tests fail if the page and the tutor differ, or if the easier version loses a fact or number.
