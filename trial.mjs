// Compare the same local HTML before and after assigning the proposed roles in memory.
import { readFileSync, writeFileSync } from 'node:fs';
import { context, browser, urls, widths } from './browser.mjs';

globalThis.window = {};
await import('./snapshot.js');
const audit = window.audit;
const targets = Object.fromEntries(audit.urls.map((url) => [url, {}]));
for (const role of audit.roles)
  for (const r of role.rows)
    for (const [i, j] of r.uses) {
      const path = audit.paths[j][0].replace(/ span\.responsive-copy_size_\w+$/, '');
      if (!path.endsWith('::placeholder')) targets[audit.urls[i]][path] = r.token;
    }
const reset = `
 :where([data-trial]) {
    letter-spacing: normal;
    word-spacing: normal;
    font-weight: 400;
    font-size: var(--type-body);
    line-height: 1.65;
    text-transform: none;
    overflow-wrap: anywhere;
 }
 .page-hero__content,.content-card__body,.article-layout>*,.site-footer__telegram-copy,
 .podcast-platforms__head,.hero__content{min-width:0}
 .article{padding-inline:var(--type-gutter)}
 .site-footer__telegram-inner{gap:16px}
 @media(max-width:760px){.content-card__link{grid-template-columns:minmax(0,1fr)}}
`;
// The test temporarily takes precedence over component typography. Never ship this override.
const css = (reset + readFileSync(new URL('system.css', import.meta.url), 'utf8'))
  .replace(/^ +(?:color|background(?:-color)?):.+$/gm, '')
  .replace(/([\w-]+\s*:[^;{}]+);/g, '$1 !important;');

function inspect() {
  const h = document.querySelector('h1') || document.querySelector('h2');
  const range = document.createRange();
  const split = [];
  let clipped = 0;
  const nodes = (el) => document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const words = nodes(h);
  while (words.nextNode()) {
    for (const m of words.currentNode.data.matchAll(/[а-яё]{3,}/giu)) {
      range.setStart(words.currentNode, m.index);
      range.setEnd(words.currentNode, m.index + m[0].length);
      if (new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => r.y)).size > 1)
        split.push(m[0]);
    }
  }
  for (const el of document.querySelectorAll('.content-card,.tile,.page-hero')) {
    if (getComputedStyle(el).overflowX !== 'hidden') continue;
    const walker = nodes(el),
      bounds = el.getBoundingClientRect();
    while (walker.nextNode()) {
      range.selectNodeContents(walker.currentNode);
      const r = range.getBoundingClientRect();
      if (r.width > 0 && (r.right > bounds.right + 0.5 || r.left < bounds.left - 0.5)) {
        clipped++;
        break;
      }
    }
  }
  return {
    overflow: document.documentElement.scrollWidth > innerWidth,
    clipped,
    split,
    lines: Math.round(
      h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight),
    ),
    size: getComputedStyle(h).fontSize,
  };
}
function applyRoles(map) {
  const seen = new Set();
  const elements = [];
  const path = (el) =>
    el === document.body
      ? ''
      : (
          path(el.parentElement) +
          ' ' +
          el.localName +
          [...el.classList].map((c) => '.' + c).join('')
        ).trim();
  for (const el of document.body.querySelectorAll('*')) {
    const key = path(el);
    if (!Object.hasOwn(map, key)) continue;
    seen.add(key);
    elements.push([el, map[key]]);
  }
  for (const key of Object.keys(map)) if (!seen.has(key)) throw Error('Missing ' + key);
  for (const [el, token] of elements) {
    el.dataset.trial = token;
    el.classList.add('type--' + token);
  }
  document.body.classList.add('type');
  if (location.pathname.startsWith('/consulting/')) document.body.classList.add('type--partner');
  for (const el of document.querySelectorAll('.prose')) {
    el.classList.add('type__reading');
    if (el.querySelector('#transcript')) el.classList.add('type__reading--transcript');
  }
}
const results = {};
const queue = urls.filter((u) => !process.argv[3] || new RegExp(process.argv[3]).test(u));
try {
  await Promise.all(
    [1, 2, 3].map(async () => {
      const page = await context.newPage();
      while (queue.length) {
        const url = queue.shift();
        const result = (results[url] = {});
        await page.goto('https://local.test' + url);
        for (const mode of ['base', 'trial']) {
          if (mode === 'trial') {
            await page.evaluate(applyRoles, targets[url]);
            await page.addStyleTag({ content: css });
          }
          for (const width of widths) {
            await page.setViewportSize({ width, height: 900 });
            await page.evaluate(async () => {
              document.body.offsetHeight;
              await document.fonts.ready;
            });
            result[mode + width] = await page.evaluate(inspect);
          }
        }
        if (queue.length % 100 === 0) console.log(queue.length);
      }
    }),
  );
  writeFileSync(process.argv[2], JSON.stringify(results));
  const summary = {};
  for (const mode of ['base', 'trial'])
    for (const width of widths) {
      const entries = Object.values(results).map((r) => r[mode + width]);
      summary[mode + width] = [
        entries.filter((r) => r.overflow).length,
        entries.reduce((a, r) => a + r.clipped, 0),
        entries.filter((r) => r.split.length).length,
        entries.filter((r) => r.lines >= 5).length,
      ];
      console.log(mode, width, ...summary[mode + width]);
    }
  if (!process.argv[3])
    writeFileSync(
      new URL('results.js', import.meta.url),
      '// Generated by trial.mjs\nwindow.trial = ' + JSON.stringify(summary) + ';\n',
    );
} finally {
  await browser.close();
}
