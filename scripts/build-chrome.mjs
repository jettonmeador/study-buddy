// Keeps the shared parts of every page the same: the <head> tags for
// search engines and link previews, and the footer.
// Run: node scripts/build-chrome.mjs  (tests/pages.test.mjs checks the result)
import fs from 'node:fs';

const SITE = 'https://jettonmeador.github.io/study-buddy/';
const SOURCES = 'https://github.com/jettonmeador/study-buddy/blob/main/SOURCES.md';
export const PAGES = {
  'index.html': { url: SITE, title: 'Study Buddy: The Dust Bowl', nav: 'reading',
    description: 'Read a short passage about the Dust Bowl and talk it through with Study Buddy, an AI reading tutor for grade 8 social studies.' },
  'teacher.html': { url: SITE + 'teacher.html', title: 'For teachers: Study Buddy, The Dust Bowl', nav: 'teacher',
    description: 'How Study Buddy works, what it will and won’t do, what it costs for a class of 30, and the privacy questions to ask your district first.' },
  '404.html': { url: SITE, title: 'Page not found: Study Buddy', nav: '',
    description: 'This page isn’t part of Study Buddy: The Dust Bowl.' }
};

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

export function headTags(page) {
  const p = PAGES[page];
  return `<!-- shared-head:start (made by scripts/build-chrome.mjs) -->
<meta name="robots" content="noindex">
<meta name="description" content="${esc(p.description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Study Buddy by Tideline Learning Studio">
<meta property="og:title" content="${esc(p.title)}">
<meta property="og:description" content="${esc(p.description)}">
<meta property="og:url" content="${p.url}">
<meta property="og:image" content="${SITE}share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Illustration: a small farmhouse and windmill on the flat plains as a huge dark dust cloud rolls toward them.">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<!-- shared-head:end -->`;
}

export function footer(page) {
  const cur = key => (PAGES[page].nav === key ? ' aria-current="page"' : '');
  return `<!-- shared-footer:start (made by scripts/build-chrome.mjs) -->
<footer class="sb-footer">
  <div class="sb-footer__inner">
    <p class="sb-footer__brand"><img src="assets/logo-mark.svg" alt="" width="28" height="28"> Tideline Learning Studio</p>
    <nav aria-label="Study Buddy links">
      <ul class="sb-footer__links">
        <li><a href="index.html"${cur('reading')}>The reading</a></li>
        <li><a href="teacher.html"${cur('teacher')}>For teachers</a></li>
        <li><a href="${SOURCES}">Sources</a></li>
      </ul>
    </nav>
    <p class="tl-fine sb-footer__note">Study Buddy is an AI tutor made by Tideline Learning Studio. It uses Claude, an AI model made by Anthropic, and it can make mistakes. Nothing students type is saved.</p>
  </div>
</footer>
<!-- shared-footer:end -->`;
}

export function build(page, html) {
  // Replace the marked blocks, or (first run) the old tags they stand in for.
  if (html.includes('<!-- shared-head:start')) {
    html = html.replace(/<!-- shared-head:start[\s\S]*?<!-- shared-head:end -->/, headTags(page));
  } else {
    html = html.replace(/<meta name="description"[^>]*>\n/, '')
      .replace(/<link rel="icon" href="favicon.svg"[^>]*>\n<link rel="icon" href="favicon.ico"[^>]*>\n/, '')
      .replace(/(<title>[^<]*<\/title>\n)/, `$1${headTags(page)}\n`);
  }
  if (html.includes('<!-- shared-footer:start')) {
    html = html.replace(/<!-- shared-footer:start[\s\S]*?<!-- shared-footer:end -->/, footer(page));
  } else {
    html = html.replace(/<footer class="sb-footer">[\s\S]*?<\/footer>/, footer(page));
  }
  return html;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const page of Object.keys(PAGES)) {
    const file = new URL(`../${page}`, import.meta.url);
    if (!fs.existsSync(file)) continue;
    fs.writeFileSync(file, build(page, fs.readFileSync(file, 'utf8')));
    console.log('updated', page);
  }
}
