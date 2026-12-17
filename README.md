# Study Buddy: The Dust Bowl

An AI study partner for grade 8 social studies, by Tideline Learning Studio. Students read a short, 6-paragraph passage about the Dust Bowl on the left and talk it through with a tutor on the right. The tutor uses only the reading, cites paragraphs like (para 3), asks guiding questions instead of handing over answers, and steers off-topic or unsafe messages back to the reading.

**Live page:** https://jettonmeador.github.io/study-buddy/ · **For teachers:** [teacher.html](https://jettonmeador.github.io/study-buddy/teacher.html)

**Status: milestone 3 of 3, live.** The page uses the live tutor through the Cloudflare Worker in `config.js`. If the Worker can't be reached, or its daily budget or an hourly limit is used up, the page switches to **Demo mode** on its own (practice replies written ahead of time, clearly labeled), tells the student why, and tries the live tutor again later. [DEPLOY.md](DEPLOY.md) covers setup and changes; [TEST-PLAN.md](TEST-PLAN.md) covers testing before and after a class.

## How it fits together

```
Student's browser  ──►  Cloudflare Worker  ──►  Claude (claude-haiku-5-5)
(GitHub Pages)          holds the API key
                        checks the origin, message size,
                        per-student and per-network limits,
                        and the daily budget
         │
         └─ can't reach it, or a limit is used up? ──► Demo mode (demo-replies.js)
```

- The page never sees the API key. `config.js` holds only the Worker's public address.
- Every page has `noindex`, so search engines leave it out, plus link-preview tags and a share image.
- Nothing personal is collected. The chat lives in the browser tab only and clears when the tab closes.
- Students can tap any bold word for a short definition, switch on **Easier reading** (shorter sentences, same facts and paragraph numbers), and **Save my study notes** as a one-page sheet through the browser's print window. Nothing is uploaded.
- Replies are announced to screen readers, everything works with a keyboard, motion stops for people who ask for reduced motion, and the layout works on a phone.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `app.css`, `app.js` | The page: reading, illustrated header, chat, study tools |
| `teacher.html`, `teacher.js` | For teachers: a before-class check (including **Check the live tutor**), what the tutor does, setup, cost for a class of 30, budget, classroom norms, privacy questions |
| `404.html` | The page GitHub Pages shows for a wrong address |
| `share.png`, `apple-touch-icon.png` | Link-preview image (1200 × 630) and home-screen icon |
| `scripts/build-chrome.mjs` | Keeps every page's `<head>` tags (noindex, Open Graph) and footer the same. Run it after adding a page |
| `vocab.js` | The bold words and their definitions (used by the page and Demo mode) |
| `scripts/build-reading.mjs` | Builds the reading's paragraphs in `index.html` from `worker/src/reading.js` and `vocab.js` |
| `config.js` | The Worker's chat address. Empty means Demo mode only |
| `demo-replies.js` | Demo mode's practice replies (same rules as the real tutor) |
| `worker/src/index.js` | The Worker: origin check, size caps, limits, budget, Claude call |
| `worker/src/citations.js` | Tidies "paragraph 3" in a reply into "(para 3)", the form the page links |
| `worker/src/ledger.js` | Budget and rate-limit counts, kept in one Durable Object |
| `worker/src/prompt.js` | The tutor's instructions |
| `worker/src/reading.js` | The reading, both standard and easier versions, and the key facts each version must keep |
| `worker/wrangler.toml` | Worker settings: allowed site, limits, budget |
| `tests/worker/` | Worker tests with fake requests and a fake Claude API |
| `tests/tutor-rules/` | 10 tricky student messages and the expected behavior |
| `tests/browser/` | Browser tests with a pretend Worker: live replies, automatic Demo mode, the teacher check, printing |
| `tests/*.test.mjs` | The page and tutor share one reading; the easier reading keeps every fact; vocabulary; Demo mode covers every starter for every paragraph |
| `.github/workflows/` | Checks on every push; deploy the Worker; test the tutor's rules |
| `SOURCES.md` | The sources behind every fact in the reading |
| `DEPLOY.md` | Step-by-step setup for a teacher |
| `TEST-PLAN.md` | What's tested automatically, what to check by hand, the tutor rules workflow, and what to watch after the first class |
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
npm run test:browser     # the page in Chromium with a pretend Worker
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

`npm run test:all` runs the tests, browser tests, Demo-mode tutor rules and brand check in one go. None of the checks contact the live Worker.

To test the live tutor's rules, use the **Actions** tab (**Test the tutor's rules**, leave the address empty to use `config.js`), or run `npm run test:tutor`. Each run uses about 10 messages of the daily budget. See [TEST-PLAN.md](TEST-PLAN.md).

## Editing the reading

1. Change the paragraph in `worker/src/reading.js`, in both `PARAGRAPHS` and `EASY_PARAGRAPHS`. Update `KEY_FACTS` if a fact changes.
2. Run `node scripts/build-reading.mjs` to rebuild the paragraphs in `index.html`, with the bold words from `vocab.js`.
3. Update `SOURCES.md`, then run `npm test`. The tests fail if the page and the tutor differ, or if the easier version loses a fact or number.

## Adding a page

Give it the same `<head>` links as `teacher.html`, add it to `PAGES` in `scripts/build-chrome.mjs`, run `node scripts/build-chrome.mjs`, and add it to the `check` script in `package.json`. `tests/pages.test.mjs` fails if a page is missing `noindex` or the footer.
