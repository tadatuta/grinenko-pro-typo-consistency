import { writeFileSync } from 'node:fs';
import { context, browser, urls, widths } from './browser.mjs';

// Use text owners, including nested emphasis, instead of counting every ancestor of a text node.
async function inspect() {
  await document.fonts.ready;
  const groups = new Map();
  function path(el) {
    if (!el || el === document.body) return '';
    return (
      path(el.parentElement) + ' ' + el.localName + [...el.classList].map((c) => '.' + c).join('')
    );
  }
  function record(el, text, pseudo = '') {
    const s = getComputedStyle(el, pseudo || null);
    const key = path(el).trim() + pseudo;
    const style = [
      s.fontFamily.split(',')[0].replaceAll('"', ''),
      s.fontSize,
      s.lineHeight,
      s.fontWeight,
      s.letterSpacing,
      s.wordSpacing,
      s.fontStyle,
      s.textTransform,
      s.fontVariantNumeric,
      s.color,
      s.opacity,
      s.textDecorationLine,
      s.textDecorationColor,
      s.textDecorationThickness,
      s.textUnderlineOffset,
      s.textWrap,
      s.whiteSpace,
      s.overflowWrap,
    ];
    const id = JSON.stringify([key, style]);
    if (!groups.has(id))
      groups.set(id, {
        key,
        style,
        sample: text.replace(/\s+/g, ' ').trim().slice(0, 140),
        count: 0,
        shown: 0,
      });
    const group = groups.get(id);
    group.count++;
    if (el.getClientRects().length) group.shown++;
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg,script,noscript,style,template,[aria-hidden="true"]')) continue;
    const text = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => n.data)
      .join(' ')
      .trim();
    if (text || el.matches('select,input'))
      record(
        el,
        text ||
          el.selectedOptions?.[0]?.text ||
          el.value ||
          el.placeholder ||
          el.getAttribute('aria-label') ||
          '',
      );
    if (el.placeholder) record(el, el.placeholder, '::placeholder');
  }
  return [...groups.values()];
}
const pages = {};
const queue = [...urls];
try {
  console.log(browser.version(), urls.length, 'HTML');
  await Promise.all(
    [1, 2, 3].map(async () => {
      const page = await context.newPage();
      while (queue.length) {
        const url = queue.shift();
        pages[url] = [];
        await page.goto('https://local.test' + url);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          pages[url].push(await page.evaluate(inspect));
        }
        if (queue.length % 50 === 0) console.log('Осталось', queue.length);
      }
    }),
  );
  writeFileSync(
    process.argv[2],
    JSON.stringify({ widths, urls, pages, chrome: browser.version() }),
  );
} finally {
  await browser.close();
}
