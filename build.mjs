import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { roles } from './roles.mjs';

const { urls, pages, widths, chrome } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const css = readFileSync('src/assets/css/site.css', 'utf8').split('\n');
const styles = [];
const paths = [];
function index(list, value) {
  const n = list.indexOf(value);
  return n < 0 ? list.push(value) - 1 : n;
}

// Match the recorded tag/class chain. Additional conditions identify the final
// description span in the three card templates. Unknown paths stop the build.
function matches(key, selector) {
  const path = key.replace(/ span\.responsive-copy_size_\w+$/, '').split(' ');
  if (selector.includes(':last-child') && path.at(-1) !== 'span') return false;
  if (selector.includes(':not(') && path.at(-1) !== 'span') return false;
  const terms = selector.replace(/:last-child|:not\(.+\)/, '').split(' ');
  let exact = true;
  for (const term of terms.reverse()) {
    if (term === '>') {
      exact = true;
      continue;
    }
    const [tag, ...classes] = term.split('.');
    function match(part) {
      const [name, ...names] = part.split('.');
      return (!tag || tag === name) && classes.every((c) => names.includes(c));
    }
    while (path.length && !match(path.at(-1))) {
      if (exact) return false;
      path.pop();
    }
    if (!path.length) return false;
    path.pop();
    exact = false;
  }
  return true;
}
const priority = [
  '.chip--transcript',
  '.text-tag',
  '.prose .button',
  '.episode-chapters p',
  '.episode-chapters a',
  '.prose > a',
  '.prose li a',
];
const rules = roles
  .flatMap((role) =>
    role.rows.map(([selector, label, token = role.token, url]) => ({
      role: role.id,
      selector,
      label,
      token,
      url,
      score:
        (url ? 100 : 0) +
        (priority.includes(selector) ? 50 : 0) +
        selector.replace(/:.+$/, '').split(/[. ]/).length,
    })),
  )
  .sort((a, b) => b.score - a.score);
const records = new Map();
const consulting = (url) => url.startsWith('/consulting/');
function template(url, key) {
  if (consulting(url)) return 'data' + url + (url.endsWith('/') ? 'index.html' : '');
  if (key.startsWith('header.site-header') || key.startsWith('footer.site-footer'))
    return 'src/_includes/layouts/base.njk';
  if (key.includes('.podcast-platforms')) return 'src/_includes/podcast-platforms.njk';
  if (key.includes('.content-card--episode')) return 'src/_includes/podcast-card.njk';
  if (key.includes('.article--episode')) return 'src/_includes/podcast-episode.njk';
  if (key.includes('.article--markdown') && url !== '/legal/')
    return 'src/_includes/layouts/markdown-page.njk';
  if (url === '/404.html') return 'src/404.njk';
  if (url === '/partners/') return 'src/partners.njk';
  if (url.startsWith('/ai/posts/')) return 'src/ai/post.njk';
  if (/^\/talks\/.+/.test(url)) return 'src/talks/talk.njk';
  if (/^\/legal\/.+/.test(url)) return 'src/legal/document.njk';
  return 'src' + url + 'index.njk';
}
const refs = new Map();
function cssLines(key) {
  if (refs.has(key)) return refs.get(key);
  const result = [];
  // Source lines for matching type rules, including inherited values and breakpoints.
  let selectors = [];
  for (let i = 0; i < css.length; i++) {
    const line = css[i].trim();
    if (line.startsWith('@')) continue;
    if (/^[.a-z*:][^;]*[,{]$/.test(line)) selectors.push(line.slice(0, -1).trim());
    if (line.endsWith('{') && selectors.length) {
      const start = i - selectors.length + 2;
      const block = css
        .slice(i + 1, css.indexOf('}', i + 1))
        .join('\n')
        .split('}')[0];
      if (
        /(?:^|\n)\s*(?:font(?:-\w+)*|line-height|letter-spacing|word-spacing|text-[\w-]+|color|opacity|overflow-wrap):/.test(
          block,
        )
      ) {
        const tokens = ('body ' + key.replace('::placeholder', '')).split(' ');
        if (
          selectors.some((selector) => {
            if (/:hover|:focus|::after|::before|nth-|:has\(/.test(selector)) return false;
            if (selector === ':root') return true;
            if (selector.startsWith('.page-shell')) return false;
            return tokens.some((_, n) => matches(tokens.slice(0, n + 1).join(' '), selector));
          })
        )
          result.push(start);
      }
      selectors = [];
    }
    if (line.endsWith('}')) selectors = [];
  }
  refs.set(key, result);
  return result;
}
for (const [i, url] of urls.entries()) {
  const snapshots = pages[url];
  for (const [j, r] of snapshots[0].entries()) {
    const samples = snapshots.map((snapshot) => snapshot[j]);
    if (samples.some((s) => s.key !== r.key || s.count !== r.count))
      throw Error('DOM changed ' + url);
    const rule = rules.find((q) => (!q.url || q.url === url) && matches(r.key, q.selector));
    if (!rule) throw Error('Unmapped ' + url + ' ' + r.key);
    const ids = samples.map((s) => index(styles, JSON.stringify(s.style)));
    const skin = consulting(url) ? 'light' : 'dark';
    const id = JSON.stringify([rule.role, rule.selector, skin, ids]);
    if (!records.has(id)) {
      const { role, selector, label, token } = rule;
      records.set(id, { role, selector, label, token, skin, ids, sample: r.sample, uses: [] });
    }
    const file = template(url, r.key);
    if (!existsSync(file)) throw Error(file);
    const path = index(
      paths,
      JSON.stringify([r.key, file, consulting(url) ? [] : cssLines(r.key)]),
    );
    records.get(id).uses.push([i, path, r.count, ...samples.map((s) => s.shown)]);
  }
}
const rows = [...records.values()];
const system = roles.map(({ rows: definitions, ...role }) => {
  for (const [selector] of definitions) {
    if (!rows.some((r) => r.selector === selector && r.role === role.id))
      throw Error('Unused ' + selector);
  }
  const selectors = definitions.map((d) => d[0]);
  const variants = rows
    .filter((r) => r.role === role.id)
    .sort((a, b) => selectors.indexOf(a.selector) - selectors.indexOf(b.selector));
  return { ...role, rows: variants.map(({ role: unused, ...r }) => r) };
});
const revision = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
const data = {
  css: readFileSync(new URL('system.css', import.meta.url), 'utf8'),
  revision,
  chrome,
  widths,
  urls,
  paths: paths.map((p) => JSON.parse(p)),
  styles: styles.map((s) => JSON.parse(s)),
  roles: system,
};
writeFileSync(
  new URL('snapshot.js', import.meta.url),
  '// Generated by build.mjs\nwindow.audit = ' + JSON.stringify(data) + ';\n',
);
console.log(
  urls.length,
  'pages,',
  paths.length,
  'paths by template,',
  roles.length,
  'roles,',
  rows.length,
  'variants',
);
