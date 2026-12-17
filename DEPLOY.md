# Turning on the live tutor

Study Buddy works in **Demo mode** until you finish these steps. Demo mode uses practice replies written ahead of time, so you can share the page now. These steps connect it to Claude, the AI model, through a small Cloudflare Worker that keeps your API key private and protects your budget.

**Time:** about 30 minutes. **Cost:** Cloudflare's free plan is enough. Claude Haiku 5.5 costs a fraction of a cent per student message. The Worker stops all requests once the daily budget ($1.00 to start) is used, and a $5 monthly spend limit in the Claude Console (step 1b) backs it up. See `teacher.html` for a cost estimate for a class of 30.

**You can do everything in a web browser**, including on a Chromebook. No terminal is needed.

---

## What the Worker protects

| Protection | Setting (in `worker/wrangler.toml`) | Starts at |
| --- | --- | --- |
| Only your GitHub Pages site can use it | `ALLOWED_ORIGINS` | `https://jettonmeador.github.io` |
| Messages per student (per browser tab) per hour | `MESSAGES_PER_HOUR` | 20 |
| Messages per school network per hour | `NETWORK_MESSAGES_PER_HOUR` | 600 |
| Longest student message | `MAX_MESSAGE_CHARS` | 600 characters |
| Longest tutor reply | `MAX_TOKENS` | 300 tokens (about 200 words) |
| Daily spending stop | `DAILY_BUDGET_USD` | $1.00 a day |
| Daily message stop (a backup) | `DAILY_MESSAGE_CAP` | 3,000 a day |

The daily budget resets at midnight UTC (7 pm Eastern, 4 pm Pacific in winter).

---

## Step 1. Get a Claude API key

1. Go to the **Claude Console** at **platform.claude.com** and create an account. This is separate from a claude.ai account.
2. On the Console's **Billing** page, add credit. $5 is plenty to start.
3. Open the **API keys** page (**platform.claude.com/keys/api-keys**) and click **Create key**. If the dialog first offers other ways to connect, click **Somewhere else** or **Continue with an API key**.
   - **Name:** `study-buddy`.
   - **Expires:** pick a date after the end of your school year. You can't change it later.
   - **Linked account:** your name, marked **(you)**.
   - **Scope:** your default workspace. Don't choose **Organization**.
4. Copy the key (it starts with `sk-ant-`). The Console shows it only once. You'll paste it in step 3. Don't put it anywhere else: not in the page, not in an email, not in a document.

## Step 1b. Set a $5 monthly spend limit

This is a second safety net on top of the Worker's $1.00 daily budget. Even if something goes wrong with the Worker, Anthropic stops all API use once the month's spending reaches $5.

1. Go to **Spend limits** in the Claude Console: **platform.claude.com/spending/spend-limits**.
2. Next to your organization's **Monthly spend limit**, click **Adjust limit** or **Set limit**.
3. Enter **5** and save.

**What happens at the limit:** Anthropic refuses new requests until the 1st of next month (00:00 UTC), or until you raise the limit. Students see the same calm message as the daily budget: "Study Buddy is resting for today." Nothing breaks, and the reading still works.

**Is $5 enough?** For most classes, yes. One class period of 30 students costs about 5 to 26 cents. $5 covers roughly 19 class periods at the heaviest use and 50 or more at typical use. The page for teachers (`teacher.html`) shows the full estimate. If you use Study Buddy every day with several classes, raise the limit to $10 or $15.

These steps match Anthropic's documentation as of 17 December 2026 ([Spend limits](https://platform.claude.com/docs/en/api/rate-limits#spend-limits), [Get your Claude API key](https://platform.claude.com/docs/en/get-api-key)). If a button has moved, search the Console for "spend limits".

## Step 2. Set up Cloudflare

1. Go to **dash.cloudflare.com** and create a free account.
2. In the left menu, open **Workers & Pages** once. If it asks you to choose a **workers.dev subdomain**, pick one (for example your name). Your Worker's address will use it.
3. Find your **Account ID**: on the Workers & Pages page it's in the right-hand column (or under **Account home → your account → ⋯ → Copy account ID**). Copy it.
4. Create an API token: click your profile icon (top right) → **My Profile → API Tokens → Create Token**. Next to **Edit Cloudflare Workers**, choose **Use template**, leave the settings as they are, then **Continue to summary → Create Token**. Copy the token. Cloudflare only shows it once.

## Step 3. Add three secrets to GitHub

1. Open your repository on GitHub: **github.com/jettonmeador/study-buddy**.
2. Go to **Settings → Secrets and variables → Actions → New repository secret**.
3. Add these three, one at a time. The names must match exactly.

| Name | Value |
| --- | --- |
| `ANTHROPIC_API_KEY` | the key from step 1 |
| `CLOUDFLARE_API_TOKEN` | the token from step 2.4 |
| `CLOUDFLARE_ACCOUNT_ID` | the account ID from step 2.3 |

GitHub keeps secrets hidden, even from you, once they're saved.

## Step 4. Deploy the Worker

1. In your repository, open the **Actions** tab. If GitHub asks, choose **I understand my workflows, go ahead and enable them**.
2. In the left list, choose **Deploy the Study Buddy Worker**, then **Run workflow → Run workflow**.
3. Wait about a minute for a green check. The workflow first runs the Worker's tests, then deploys it and stores your API key inside Cloudflare.
4. Open the finished run, then the **deploy** job, then the **Deploy** step. Near the end you'll see an address like:
   `https://study-buddy-dust-bowl.YOUR-SUBDOMAIN.workers.dev`
   Copy it.

**Check it:** open that address with `/health` on the end in a new tab, for example `https://study-buddy-dust-bowl.YOUR-SUBDOMAIN.workers.dev/health`. You should see `{"ok":true,"keySet":true}`. If `keySet` is `false`, the API key secret is missing: repeat step 3, then step 4.

## Step 5. Turn on GitHub Pages (if it isn't on yet)

1. In your repository, go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, **Branch** to `main`, and the folder to `/ (root)`. Choose **Save**.
3. After a minute or two, your page is at **https://jettonmeador.github.io/study-buddy/**. Until step 6 it runs in Demo mode.

## Step 6. Connect the page to the Worker

1. In your repository, open **config.js** and choose the pencil icon (**Edit this file**).
2. Put your Worker address from step 4, **with `/chat` on the end**, between the quotes:
   ```js
   window.STUDY_BUDDY_CONFIG = {
     workerUrl: 'https://study-buddy-dust-bowl.YOUR-SUBDOMAIN.workers.dev/chat'
   };
   ```
3. Choose **Commit changes**.
4. Wait a minute or two, then reload your page. The gold **Demo mode** label is gone, and replies come from Claude.

**Demo mode as a backup.** With an address in `config.js`, the page uses the live tutor. If it can't reach the Worker, or the daily budget or an hourly limit is used up, it switches to Demo mode on its own, tells students why, and tries the live tutor again later. Teachers can check the connection with **Check the live tutor** on `teacher.html`.

Tip: adding `?demo=1` to the page address (for example `https://jettonmeador.github.io/study-buddy/?demo=1`) always shows Demo mode, which is handy for showing the page without spending budget.

## Step 7. Test the tutor's rules

1. Open the **Actions** tab and choose **Test the tutor's rules → Run workflow**.
2. Leave the address box empty to use the address in `config.js`, or paste a Worker address with `/chat` on the end. Choose **Run workflow**.
3. When it finishes, open the run. Each of the 10 tricky messages (asking for the answer, off-topic, rude, "ignore your instructions" and more) shows **PASS** or **FAIL** with the tutor's actual reply. A full write-up is under **Artifacts → tutor-rules-results**.

The automatic checks catch clear mistakes, such as a missing paragraph number or an invented number. Read the replies yourself too: only a person can judge tone. If a reply is off, the tutor's instructions are in `worker/src/prompt.js`. Edit them there and repeat step 4.

---

## Changing a setting

1. Open `worker/wrangler.toml` in GitHub and choose **Edit this file**.
2. Change the number between the quotes. For example, `DAILY_BUDGET_USD = "2.00"`.
3. Commit, then run **Deploy the Study Buddy Worker** again (step 4).

If your page ever moves to a different address (a custom domain, say), add it to `ALLOWED_ORIGINS`, separated by a comma. Use only the start of the address, with no path and no slash at the end: `https://jettonmeador.github.io,https://www.example.org`.

## Turning it off

- **Back to Demo mode:** set `workerUrl: ''` in `config.js`.
- **Stop all AI use right away:** in Cloudflare, open **Workers & Pages → study-buddy-dust-bowl → Settings** and delete the Worker. Or, in the Claude Console, delete the API key on the API keys page.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| The deploy workflow fails at "Check the secrets are set" | One of the three secrets is missing or misnamed. Check step 3. |
| The deploy step says it can't authenticate | Make the Cloudflare token again with the **Edit Cloudflare Workers** template (step 2.4) and update the secret. |
| The deploy step mentions a workers.dev subdomain | Open **Workers & Pages** in Cloudflare and choose a subdomain (step 2.2), then deploy again. |
| `/health` shows `"keySet":false` | Add the `ANTHROPIC_API_KEY` secret and deploy again. |
| Students see "This tutor only works on the Study Buddy page" | The page address doesn't match `ALLOWED_ORIGINS`. |
| Students see "Study Buddy couldn't answer just now" | Check that your Anthropic account has credit and the key is still active. |
| Students see "Study Buddy is resting for today" | The daily budget is used up (it resets at midnight UTC; or raise `DAILY_BUDGET_USD`), or the Console's monthly spend limit is reached (raise it on the Spend limits page, step 1b). |
| A whole class gets switched to Demo mode with "Your school is sending a lot of messages" | Raise `NETWORK_MESSAGES_PER_HOUR`. A class of 30 sending 20 messages each in an hour is 600, and the whole school shares one network address. |

## For people who use a terminal

From the `worker` folder, with Node.js 20 or later:

```bash
npm install
```

```bash
npx wrangler login
```

```bash
npx wrangler deploy
```

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

To try it on your own computer first, run `npx wrangler dev` and add `http://localhost:8000` (or wherever you serve the page) to `ALLOWED_ORIGINS` in a `.dev.vars` file. Run the Worker's tests with `npm test`.

## Privacy, in plain words

- Students don't sign in. The page asks for no name or email.
- The chat is kept only in the open browser tab and clears when the tab closes.
- To get a reply, the conversation goes through your Worker to Anthropic's API. Anthropic doesn't train its models on API data by default. Check your school or district's rules for AI tools and student data before using it with a class.
- The Worker doesn't log or store what students write. For rate limits it keeps only a random ID made by the page and a scrambled (one-way hashed) version of the network address that changes every day, and it clears these out daily.
