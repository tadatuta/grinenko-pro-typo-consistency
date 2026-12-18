import { createRequire } from 'node:module';
import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const base = resolve('_site');
export const widths = [320, 390, 768, 1440];
export const urls = readdirSync(base, { recursive: true })
  .filter((path) => path.endsWith('.html'))
  .sort()
  .map((path) => '/' + path.replace(/index\.html$/, ''));
if (!urls.length) throw Error('Сначала соберите сайт');
export const browser = await chromium.launch({ channel: 'chrome' });
export const context = await browser.newContext({
  locale: 'ru-RU',
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
});
await context.route('**/*', (route) => {
  const url = new URL(route.request().url());
  const path = resolve(
    base,
    '.' + decodeURIComponent(url.pathname) + (url.pathname.endsWith('/') ? 'index.html' : ''),
  );
  if (
    url.origin !== 'https://local.test' ||
    !path.startsWith(base + '/') ||
    !existsSync(path) ||
    !['document', 'stylesheet', 'font', 'script', 'image'].includes(route.request().resourceType())
  )
    return route.abort();
  return route.fulfill({ path });
});
