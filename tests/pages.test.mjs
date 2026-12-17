// Every page: noindex, link-preview tags, and the same footer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PAGES, build } from '../scripts/build-chrome.mjs';

const read = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const htmlFiles = fs.readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.html'));

test('every page in the site is covered', () => {
  assert.deepEqual(htmlFiles.sort(), Object.keys(PAGES).sort());
});

for (const page of Object.keys(PAGES)) {
  test(`${page}: noindex, Open Graph, footer`, () => {
    const html = read(page);
    const head = html.slice(0, html.indexOf('</head>'));
    assert.match(head, /<meta name="robots" content="noindex">/);
    assert.equal((html.match(/name="robots"/g) || []).length, 1);
    for (const p of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) assert.match(head, new RegExp(`property="${p}" content="[^"]+"`), p);
    assert.match(head, /og:image" content="https:\/\/jettonmeador\.github\.io\/study-buddy\/share\.png"/);
    assert.match(html, /<footer class="sb-footer">[\s\S]*Tideline Learning Studio[\s\S]*href="teacher\.html"[\s\S]*SOURCES\.md[\s\S]*<\/footer>/);
    assert.equal(build(page, html), html, 'run node scripts/build-chrome.mjs');
  });
}

test('the share image and icons exist', () => {
  for (const f of ['share.png', 'apple-touch-icon.png', 'favicon.svg', 'favicon.ico']) assert.ok(fs.existsSync(new URL(`../${f}`, import.meta.url)), f);
  const png = fs.readFileSync(new URL('../share.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('the live Worker address is set, and is a /chat address on workers.dev', () => {
  const cfg = read('config.js');
  assert.match(cfg, /workerUrl: 'https:\/\/study-buddy-dust-bowl\.[a-z0-9-]+\.workers\.dev\/chat'/);
  assert.doesNotMatch(cfg, /sk-ant-/);
});
