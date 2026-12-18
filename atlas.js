'use strict';

const { roles, widths, urls, styles, paths, revision, chrome } = window.audit;
// file:// pages cannot rely on a same-origin download attribute for sibling files.
document.querySelector('.download').href = URL.createObjectURL(
  new Blob([window.audit.css], { type: 'text/css;charset=utf-8' }),
);
const $ = (id) => document.getElementById(id);
const unique = (items) => [...new Set(items)];
const number = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
const esc = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const props = [
  'fontFamily',
  'fontSize',
  'lineHeight',
  'fontWeight',
  'letterSpacing',
  'wordSpacing',
  'fontStyle',
  'textTransform',
  'fontVariantNumeric',
  'color',
  'opacity',
  'textDecorationLine',
  'textDecorationColor',
  'textDecorationThickness',
  'textUnderlineOffset',
  'textWrap',
  'whiteSpace',
  'overflowWrap',
];
const cssName = (p) => p.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
const all = roles.flatMap((role) => role.rows);
const profiles = [];
const quantities = (rows) => unique(rows.flatMap((row) => row.uses.map((use) => use[0]))).length;
const count = (rows) => rows.flatMap((row) => row.uses).reduce((total, use) => total + use[2], 0);
const pageList = (r) => unique(r.uses.map((u) => u[0]));
const key = (r) => 'Т' + String(r.profile + 1).padStart(2, '0');
for (const role of roles) {
  for (const row of role.rows) {
    const signature = JSON.stringify(row.ids.map((i) => styles[i].slice(0, 9)));
    if (!profiles.includes(signature)) profiles.push(signature);
    row.profile = profiles.indexOf(signature);
    row.role = role;
    row.index = all.indexOf(row);
    row.search = [
      role.title,
      role.group,
      row.label,
      row.selector,
      'type--' + row.token,
      key(row),
      ...unique(row.uses.map((u) => paths[u[1]][0] + ' ' + paths[u[1]][1])),
      ...pageList(row).map((i) => urls[i]),
    ]
      .join(' ')
      .toLowerCase();
  }
}

$('numbers').innerHTML = [
  '<b>' + urls.length + '</b> страницы',
  '<b>' + roles.length + '</b> ролей',
  '<b>' + profiles.length + '</b> вариантов набора',
]
  .map((t) => '<span>' + t + '</span>')
  .join('');
$('outlines').innerHTML = Array.from(
  { length: 16 },
  (_, i) =>
    '<use href="#pair" x="' +
    (i + 1) * 3.5 +
    '" y="' +
    -(i + 1) * 1.25 +
    '" opacity="' +
    (1 - i / 23) +
    '"/>',
).join('');
$('method').innerHTML = `
  <p>Локальная сборка <code>${revision}</code> · Chrome ${chrome} · 18 декабря 2026. Изучены ${urls.length} HTML-страницы, включая 10 из /consulting/. На ширинах ${widths.join(', ')} px собраны вычисленные стили после загрузки шрифтов. Учтено ${number(count(all))} вхождений на одну ширину. Одно вхождение — элемент с собственным текстом, контрол или его подсказка. Вложенные акценты считаются отдельно.</p>
  <p>В выборку входят также скрытые варианты меню, закрытые ответы, option и пустые выдачи. В деталях показано число элементов с прямоугольником раскладки. Исключены декоративные значки, aria-hidden, SVG, скрипты, содержимое картинок и служебные шаблоны. Динамические состояния наведения и фокуса не измерялись.</p>
  <p>Роли присвоены по смыслу шаблонов. Указаны ${unique(all.map((r) => r.selector)).length} разных селекторов для поиска элементов, включая комбинации тегов и классов. Это контекстные ориентиры, часть из них составлена для аудита. Точный путь DOM, исходные файлы и адреса раскрываются по клику. Строки CSS включают общие и унаследованные правила на разных ширинах.</p>
  <p>Профиль Т — сочетание гарнитуры, кегля, интерлиньяжа, веса, двух интервалов, начертания, регистра и вида цифр на четырёх ширинах. В карте ${all.length} строк с учётом контекста, цвета и переносов. Фильтры сравнивают разные селекторы одной роли внутри выбранной части сайта, до текстового поиска. У строки могут быть и совпадения, и расхождения.</p>
  <p>Образцы показывают набор в двух равных колонках. Переключатель меняет параметры шрифта для выбранной ширины экрана. Он не воспроизводит вёрстку страницы. Чтобы текст помещался в образец, разрешён аварийный перенос. Предложение подключено только здесь.</p>`;

const defaultRow = all.find((r) => r.selector === '.article__header h1');
let current = defaultRow;
let width = innerWidth <= 350 ? 0 : innerWidth <= 700 ? 1 : innerWidth < 1130 ? 2 : 3;
const drafts = new Map();
const relation = (r, rows, kind) => {
  if (!kind) return true;
  return rows.some((other) => {
    if (other.selector === r.selector) return false;
    const same = other.profile === r.profile;
    const full = r.ids.join() === other.ids.join();
    if (kind === 'same') return same;
    if (kind === 'diff') return !same;
    if (kind === 'full') return full;
    return same && !full;
  });
};
const icon =
  '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>';
const mobile = window.matchMedia('(max-width: 880px)');
function drawMenu() {
  const q = $('find').value.trim().toLowerCase();
  const found = roles.filter((role) => role.rows.some((row) => row.search.includes(q)));
  const menu = $('menu');
  const top = menu.scrollTop;
  menu.innerHTML =
    unique(found.map((role) => role.group))
      .map(
        (group) => `
    <h3>${group}</h3>${found
      .filter((role) => role.group === group)
      .map(
        (role) => `
      <button type="button" data-role="${role.id}" aria-pressed="${role === current.role}">${role.title}${role === current.role ? icon : ''}</button>`,
      )
      .join('')}`,
      )
      .join('') || '<p>Нет совпадений</p>';
  menu.scrollTop = top;
  $('mobile').innerHTML =
    found.map((role) => `<option value="${role.id}">${role.title}</option>`).join('') ||
    '<option value="">Нет совпадений</option>';
  if (found.includes(current.role)) $('mobile').value = current.role.id;
  else if (found.length)
    $('mobile').insertAdjacentHTML(
      'afterbegin',
      '<option selected disabled>Выберите роль</option>',
    );
}
function pickRole(id) {
  const role = roles.find((role) => role.id === id);
  if (!role) return;
  const q = $('find').value.trim().toLowerCase();
  select(
    q
      ? role.rows.find((r) => r.search.includes(q))
      : role === defaultRow.role
        ? defaultRow
        : role.rows[0],
  );
}
$('find').oninput = drawMenu;
$('find').onkeydown = (e) => {
  if (e.key === 'Enter') $('menu').querySelector('button')?.click();
};
$('menu').onclick = (e) => {
  const button = e.target.closest('button');
  if (button) {
    pickRole(button.dataset.role);
    if ($('comparison').getBoundingClientRect().top < 0) $('comparison').scrollIntoView();
    $('menu').querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
};
$('mobile').onchange = (e) => pickRole(e.target.value);
$('variants').onchange = (e) => select(all[e.target.value]);
$('sizes').innerHTML = widths
  .map((w, i) => `<button type="button" data-width="${i}" aria-label="${w} пикселей">${w}</button>`)
  .join('');
$('sizes').onclick = (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  width = Number(btn.dataset.width);
  drawComparison();
  drawUses();
};

function showEditor(show) {
  $('editor').hidden = !show;
  $('edit').setAttribute('aria-expanded', String(show));
  if (show) {
    $('custom').focus();
    $('custom').select();
  }
}
$('edit').onclick = () => showEditor($('editor').hidden);
$('custom').oninput = () => {
  drafts.set(current.role.id, $('custom').value);
  drawText();
};
$('reset').onclick = () => {
  drafts.delete(current.role.id);
  $('custom').value = current.role.sample;
  drawText();
};
$('actual').onclick = () => {
  $('custom').value = current.sample;
  $('custom').oninput();
};
function drawText() {
  for (const sample of document.querySelectorAll('.sample__text'))
    sample.textContent = $('custom').value;
}
function cssColor(color) {
  if (!color.startsWith('rgb(')) return color;
  return (
    '#' +
    color
      .match(/\d+/g)
      .map((n) => (+n).toString(16).padStart(2, '0'))
      .join('')
  );
}
function stats(s) {
  const size = parseFloat(s.fontSize);
  const lh = parseFloat(s.lineHeight);
  const tracking = (parseFloat(s.letterSpacing) || 0) / size;
  const items = [
    ['Кегль', number(size) + ' px'],
    ['Интерлиньяж', isNaN(lh) ? 'auto' : number(lh) + ' px'],
    ['Вес', s.fontWeight],
    ['Трекинг', number(tracking * 100) + '%'],
  ];
  return items.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join('');
}
function typeContainer(root, w) {
  root.style.setProperty('--type-unit', w / 100 + 'px');
  root.style.setProperty('--type-body', w <= 760 ? '1rem' : '1.0625rem');
  root.style.setProperty(
    '--type-article',
    w <= 760 ? 'var(--type-article-small)' : 'var(--type-article-wide)',
  );
}
function paint(root, r, s) {
  const color = cssColor(s[9]);
  const light = r.skin === 'light';
  const inverse = light && color === '#f7f6f2';
  const accent = color === '#0f1123';
  const paper = ['#141514', '#484946', '#575854'].includes(color);
  root.classList.toggle('sample--paper', paper);
  root.classList.toggle('sample--inverse', inverse);
  if (accent) root.classList.add('sample--accent');
  if (s[9].startsWith('rgba(0, 0, 0, 0)')) root.classList.add('sample--spoiler');
  if (['#00fa9a', '#d68c45', '#2fb2c5'].includes(color))
    root.style.setProperty('--section-accent', color);
}
function drawComparison() {
  const r = current;
  const s = styles[r.ids[width]];
  $('sizes')
    .querySelectorAll('button')
    .forEach((btn, i) => btn.setAttribute('aria-pressed', String(i === width)));
  $('specimens').innerHTML = ['Сейчас', 'Предложение']
    .map(
      (title, i) => `
    <div class="sample${i ? ' sample--new' : ''}">
      <div class="sample__label"><span>${title}</span><span>${s[0] === 'monospace' ? 'Mono' : s[0]}</span></div>
      <div class="sample__canvas${i ? ' type' : ''}${i && r.skin === 'light' ? ' type--partner' : ''}">
        <div class="sample__text${i ? ' type--' + r.token : ''}"></div>
      </div>
      <code class="sample__selector">${i ? '.type--' + r.token : esc(r.selector)}</code>
      <dl class="metrics"></dl>
    </div>`,
    )
    .join('');
  for (const [i, panel] of [...$('specimens').children].entries()) {
    const canvas = panel.querySelector('.sample__canvas');
    const text = panel.querySelector('.sample__text');
    paint(canvas, r, s);
    if (r.token === 'spoiler') {
      text.tabIndex = 0;
      text.setAttribute(
        'aria-label',
        'Спойлер. Наведите указатель или коснитесь, чтобы прочитать.',
      );
      text.addEventListener('click', () => text.focus());
    }
    if (!i) {
      props.slice(0, 15).forEach((p, n) => (text.style[p] = s[n]));
      if (s[15].includes('balance')) text.style.textWrap = 'balance';
    } else {
      typeContainer(canvas, widths[width]);
      if (
        ['action', 'tag', 'code', 'inline-tag'].includes(r.token) ||
        canvas.matches('.sample--paper,.sample--inverse')
      ) {
        text.style.color = r.selector === '.prose .button' ? 'var(--type-ink)' : s[9];
      }
      if (['strong', 'emphasis', 'strike'].includes(r.token))
        canvas.style.color = 'var(--type-copy)';
      if (r.selector === '.control::placeholder') text.style.color = 'var(--type-secondary)';
      if (r.selector === '.site-footer__telegram-copy > span')
        text.style.color = 'var(--type-secondary)';
    }
    panel.querySelector('dl').innerHTML = stats(getComputedStyle(text));
  }
  drawText();
}
function contextLabel(row) {
  const siblings = row.role.rows.filter((t) => t.label === row.label);
  const prefix = row.skin === 'light' ? 'Inter · ' : '';
  if (siblings.length === 1) return prefix + row.label;
  const areas = unique(pageList(row).map((i) => urls[i].split('/')[1] || 'главная'));
  const swatch = cssColor(styles[row.ids[3]][9]);
  const area = areas.length <= 3 ? areas.join(', ') : pageList(row).length + ' стр.';
  return prefix + row.label + ' · ' + area + ' · ' + key(row) + ' · ' + swatch;
}
function select(row) {
  current = row;
  const role = row.role;
  drawMenu();
  $('role-title').textContent = role.title;
  $('variants').innerHTML = role.rows
    .map((r) => {
      const label = contextLabel(r);
      return `<option value="${r.index}">${esc(label)}</option>`;
    })
    .join('');
  $('variants').value = row.index;
  $('custom').value = drafts.get(role.id) ?? role.sample;
  $('reason').textContent = role.note;
  drawComparison();
  drawUses();
  if (!mobile.matches && $('menu').offsetHeight) {
    const btn = $('menu').querySelector('[aria-pressed="true"]');
    if (
      btn &&
      (btn.offsetTop < $('menu').scrollTop ||
        btn.offsetTop + btn.offsetHeight > $('menu').scrollTop + $('menu').clientHeight)
    )
      $('menu').scrollTop = btn.offsetTop - 44;
  }
}
function profileTable(rows, registry = false) {
  return `<div class="matrix">
    <div class="matrix__row matrix__row--head"><span>Селектор и контекст</span><span>Набор</span><span>${registry ? '390 → 1440 px' : 'Кегль / строка'}</span><span>Страниц</span><span>Новая роль</span></div>
    ${rows
      .map((r) => {
        const s = styles[r.ids[registry ? 3 : width]];
        const size = number(parseFloat(s[1]));
        const metric = registry
          ? number(parseFloat(styles[r.ids[1]][1])) + ' → ' + size
          : size + ' / ' + (s[2] === 'normal' ? 'auto' : number(parseFloat(s[2])));
        const same = relation(
          r,
          r.role.rows.filter((t) => !registry || !$('area').value || t.skin === $('area').value),
          'same',
        );
        return `<button class="matrix__row${!registry && current === r ? ' matrix__row--active' : ''}" data-row="${r.index}" type="button">
        <span><code>${esc(r.selector)}</code><small>${esc(contextLabel(r).split(' · ' + key(r))[0])}</small></span>
        <span class="matrix__profile${same ? ' matrix__profile--shared' : ''}">${key(r)}<i style="--swatch:${s[9]}" title="${cssColor(s[9])}"></i></span>
        <span>${metric}</span><span>${pageList(r).length}</span><span><code>${r.token}</code>${icon}</span>
      </button>`;
      })
      .join('')}</div>`;
}
function drawUses() {
  const rows = current.role.rows;
  $('uses').innerHTML = `<h3>Где используется <small>· ${quantities(rows)} стр.</small></h3>
  <p class="hint">Зелёный номер отмечает совпадение набора у разных селекторов. Нажмите на строку для подробностей.</p>${profileTable(rows)}`;
}

function registryGroups() {
  const q = $('query').value.trim().toLowerCase();
  const area = $('area').value;
  return roles
    .map((role) => {
      const rows = role.rows.filter((r) => !area || area === r.skin);
      return {
        role,
        rows: rows.filter((r) => relation(r, rows, $('relation').value) && r.search.includes(q)),
      };
    })
    .filter((g) => g.rows.length);
}
function drawRegistry() {
  const groups = registryGroups();
  const rows = groups.flatMap((g) => g.rows);
  const matching = (kind) =>
    groups.filter((g) => g.rows.some((r) => relation(r, g.rows, kind))).length;
  $('csv').disabled = !rows.length;
  $('registry').innerHTML =
    `<div class="hint" role="status">Строк в выборке — ${rows.length} из ${all.length}. Вхождений — ${number(count(rows))}. Ролей с разным набором — ${matching('diff')}, с совпадениями — ${matching('same')}. Одна роль может входить в обе группы.</div>` +
    groups
      .map(
        ({ role, rows }) =>
          `<article class="registry-group"><h3>${role.title} <small>· ${unique(rows.map((r) => r.profile)).length} наб.</small></h3>${profileTable(rows, true)}</article>`,
      )
      .join('');
}
for (const id of ['area', 'relation', 'query']) $(id).oninput = drawRegistry;
$('csv').onclick = () => {
  const lines = [
    [
      'Роль',
      'Контекст',
      'Селектор',
      'Профиль',
      'Токен',
      'URL',
      'Шаблон',
      'Путь DOM',
      'Строки site.css',
      'Вхождений',
      'Ширина',
      'С раскладкой',
      ...props.map(cssName),
    ],
  ];
  for (const r of registryGroups().flatMap((g) => g.rows)) {
    for (const [url, path, total, ...visible] of r.uses) {
      const [dom, file, refs] = paths[path];
      widths.forEach((w, i) =>
        lines.push([
          r.role.title,
          r.label,
          r.selector,
          key(r),
          'type--' + r.token,
          urls[url],
          file,
          dom,
          refs.join(' '),
          total,
          w,
          visible[i],
          ...styles[r.ids[i]],
        ]),
      );
    }
  }
  const content = lines
    .map((row) => row.map((cell) => '"' + String(cell).replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob(['\ufeff', content], { type: 'text/csv;charset=utf-8' }),
  );
  link.download = 'typography.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
};

function showDetail(r) {
  const files = unique(r.uses.map((u) => u[1]));
  const pages = pageList(r);
  const peers = r.role.rows.filter((t) => t !== r);
  const matches = peers.filter((t) => r.profile === t.profile);
  const differences = peers.filter((t) => r.profile !== t.profile);
  const fields = props
    .map(
      (prop, i) =>
        `<tr><th scope="row">${cssName(prop)}</th>${r.ids.map((id) => `<td>${esc(cssColor(styles[id][i]))}</td>`).join('')}</tr>`,
    )
    .join('');
  const options = (title, items) =>
    items.length
      ? `<optgroup label="${title}">${items
          .map(
            (item) =>
              `<option value="${item.index}">${esc(item.selector)} · ${esc(contextLabel(item))}</option>`,
          )
          .join('')}</optgroup>`
      : '';
  const otherRoles = all.filter((t) => t.role !== r.role && r.profile === t.profile);
  $('detail').innerHTML = `
  <div class="kicker">${key(r)} · ${r.role.title}</div>
  <h2 id="detail-title">${esc(r.label)}</h2>
  <code>${esc(r.selector)} → .type--${r.token}</code>
  <p class="example">${esc(r.sample)}</p>
  <button class="jump" type="button" data-pick="${r.index}">Открыть в сравнении ${icon}</button>
  <div class="compare-fields">
    <label for="peer">Сравнить два оформления</label>
    <select id="peer">
      <option value="">Выберите второй селектор</option>
      ${options('Та же роль и тот же набор', matches)}
      ${options('Та же роль, другой набор', differences)}
      ${options('Другие роли с тем же набором', otherRoles)}
    </select>
    <div id="delta" aria-live="polite"></div>
  </div>
  <h3>Вычисленные стили</h3>
  <div class="scroll"><table><thead><tr><th>Ширина</th>${widths.map((w) => '<th>' + w + ' px</th>').join('')}</tr></thead>
  <tbody>${fields}<tr><th>С раскладкой</th>${widths.map((w, i) => '<td>' + r.uses.reduce((n, u) => n + u[i + 3], 0) + ' / ' + count([r]) + '</td>').join('')}</tr></tbody></table></div>
  <h3>Источники</h3>
  ${r.skin === 'light' ? '<p>Стили из data/consulting/assets/ · responsive-9khhbPvB.css, ideas-DGi1M3CB.css, new-DcOh2gCM.css. Состав зависит от страницы.</p>' : ''}
  ${files
    .map((f) => {
      const [dom, file, refs] = paths[f];
      return `<details><summary><code>${esc(file)}</code></summary><code>${esc(dom)}</code>
   ${refs.length ? '<p>src/assets/css/site.css · ' + refs.join(', ') + '</p>' : ''}</details>`;
    })
    .join('')}
  <h3>Адреса · ${pages.length}</h3>
  <div class="locations">${pages.map((i) => `<div><a href="https://grinenko.pro${esc(urls[i])}" target="_blank" rel="noopener noreferrer">${esc(urls[i])}</a> × ${r.uses.filter((u) => u[0] === i).reduce((n, u) => n + u[2], 0)}</div>`).join('')}</div>`;
  $('peer').onchange = () => {
    const peer = all[$('peer').value];
    if (!peer) {
      $('delta').replaceChildren();
      return;
    }
    const changed = props.flatMap((prop, i) => {
      const cells = widths.map((w, k) => {
        const x = styles[r.ids[k]][i],
          y = styles[peer.ids[k]][i];
        return x === y ? '' : esc(cssColor(x)) + ' → ' + esc(cssColor(y));
      });
      if (!cells.some(Boolean)) return [];
      return [
        `<tr><th>${cssName(prop)}</th>${cells.map((cell) => '<td>' + (cell || '—') + '</td>').join('')}</tr>`,
      ];
    });
    $('delta').innerHTML =
      `<p>${esc(r.selector)} → ${esc(peer.selector)}</p>` +
      (changed.length
        ? `<div class="scroll"><table><thead><tr><th>Различия</th>${widths.map((w) => '<th>' + w + ' px</th>').join('')}</tr></thead><tbody>${changed.join('')}</tbody></table></div>`
        : '<p>Все 18 измеренных свойств совпадают на четырёх ширинах.</p>') +
      `<button class="reference" data-row="${peer.index}" type="button">Открыть второй селектор →</button>`;
  };
  if (!$('details').open) $('details').showModal();
  $('details').scrollTop = 0;
  $('details').querySelector('.close').focus({ preventScroll: true });
}
document.addEventListener('click', (e) => {
  const row = e.target.closest('[data-row]');
  if (row) showDetail(all[row.dataset.row]);
  const pick = e.target.closest('[data-pick]');
  if (pick) {
    $('details').close();
    $('find').value = '';
    location.hash = 'compare';
    switchTab();
    select(all[pick.dataset.pick]);
    $('comparison').scrollIntoView();
    $('variants').focus({ preventScroll: true });
  }
});

function drawScale() {
  const tokens = unique(all.map((r) => r.token));
  const test = document.createElement('div');
  test.className = 'type probe';
  document.body.append(test);
  const measurements = tokens
    .map((token) => {
      const ref = all.find((r) => r.token === token);
      const text = document.createElement('div');
      test.append(text);
      text.className = 'type--' + token;
      const sizes = widths.map((w) => {
        typeContainer(test, w);
        return number(parseFloat(getComputedStyle(text).fontSize));
      });
      const cs = getComputedStyle(text);
      return {
        ref,
        token,
        sizes,
        weight: cs.fontWeight,
        lh: number(parseFloat(cs.lineHeight) / parseFloat(cs.fontSize)),
        tracking: number(((parseFloat(cs.letterSpacing) || 0) * 100) / parseFloat(cs.fontSize)),
      };
    })
    .sort((a, b) => parseFloat(b.sizes.at(-1)) - parseFloat(a.sizes.at(-1)));
  test.remove();
  $('scale').innerHTML =
    `<div class="scroll"><table><thead><tr><th>Стиль Manrope</th><th>Сейчас, 1440 px</th>${widths.map((w) => '<th>' + w + ' px</th>').join('')}<th>Вес</th><th>Строка</th><th>Трекинг</th></tr></thead><tbody>${measurements
      .map(
        (m) =>
          `<tr><th><button class="tool" data-pick="${m.ref.index}" type="button">.type--${m.token}</button></th><td>${
            unique(
              all
                .filter((row) => row.skin === 'dark' && row.token === m.token)
                .map((row) => parseFloat(styles[row.ids[3]][1])),
            )
              .sort((a, b) => a - b)
              .map(number)
              .join(' · ') || '—'
          }</td>${m.sizes.map((v) => '<td>' + v + '</td>').join('')}<td>${m.weight}</td><td>× ${m.lh}</td><td>${m.tracking}%</td></tr>`,
      )
      .join(
        '',
      )}</tbody></table></div><p class="hint">В колонке «Сейчас» собраны все кегли основного сайта, которые переходят к одной роли. Дальше показана новая шкала. Строка — множитель кегля. Строчные акценты показаны в основном тексте. Для кода используется моноширинная гарнитура. Нажмите на стиль, чтобы сравнить его с сайтом.</p>`;
  const checks = [
    'Страницы с горизонтальной прокруткой',
    'Блоки с обрезанным текстом',
    'Заголовки с разрывом слова',
    'Заголовки от пяти строк',
  ];
  $('results').innerHTML =
    `<table><thead><tr><th>Показатель</th>${widths.map((w) => '<th>' + w + ' px</th>').join('')}</tr></thead><tbody>${checks.map((label, i) => `<tr><th>${label}</th>${widths.map((w) => `<td>${window.trial['base' + w][i]} → <b>${window.trial['trial' + w][i]}</b></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  $('palette').innerHTML = Object.entries({
    Заголовок: '#e6e8f0',
    Текст: '#cdd0db',
    Описание: '#a8acbd',
    Подпись: '#9096ae',
    'ИИ и подкасты': '#00fa9a',
    'Выступления и автор': '#d68c45',
    'Документы и 404': '#2fb2c5',
  })
    .map(([name, color]) => `<div style="color:${color}">${name} <code>${color}</code></div>`)
    .join('');
}
function switchTab() {
  const id = location.hash.slice(1);
  const tab = ['registry', 'system'].includes(id) ? id : 'compare';
  document.querySelectorAll('.tabs a').forEach((a) => {
    if (a.hash === '#' + tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  $('comparison').hidden = tab !== 'compare';
  $('registry-panel').hidden = tab !== 'registry';
  $('system-panel').hidden = tab !== 'system';
  if (tab === 'registry') drawRegistry();
  if (tab === 'system') drawScale();
  if (tab === 'compare') select(current);
}
window.addEventListener('hashchange', switchTab);
switchTab();
