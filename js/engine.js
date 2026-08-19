/* Генератор упражнений: из слов и фраз урока собирает последовательность заданий. */

export const shuffle = (a) => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

export const norm = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[¿?¡!.,;:()"'«»]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const ARTICLES = /^(el|la|los|las|un|una|unos|unas)\s+/;
export const stripArticle = (s) => norm(s).replace(ARTICLES, '');

export function answerOk(input, target) {
  const a = norm(input);
  const b = norm(target);
  return a === b || (a && stripArticle(a) === stripArticle(b));
}

/* ---------- выбор дистракторов ---------- */
function distractors(item, pool, field, n = 3) {
  const same = (x) => norm(x[field]) === norm(item[field]);
  const near = pool.filter(
    (x) => x.key !== item.key && !same(x) && x.isPhrase === item.isPhrase
  );
  const byLesson = near.filter((x) => x.lesson === item.lesson);
  const byUnit = near.filter((x) => x.unit === item.unit && x.lesson !== item.lesson);
  const rest = near.filter((x) => x.unit !== item.unit);
  const out = [];
  const push = (arr) => {
    for (const x of shuffle(arr)) {
      if (out.length >= n) return;
      if (!out.some((y) => norm(y[field]) === norm(x[field]))) out.push(x);
    }
  };
  push(byLesson);
  push(byUnit);
  push(rest);
  return out.slice(0, n);
}

const choice = (item, pool, dir) => {
  const field = dir === 'ru-es' ? 'es' : 'ru';
  const opts = shuffle([item, ...distractors(item, pool, field, 3)]);
  return { t: 'choice', dir, item, field, options: opts };
};

const listen = (item, pool) => ({
  t: 'listen',
  item,
  field: 'es',
  options: shuffle([item, ...distractors(item, pool, 'es', 3)]),
});

const typeIn = (item) => ({ t: 'type', item });

const build = (item, pool) => {
  const tokens = item.es.split(/\s+/);
  const extra = [];
  const others = shuffle(
    pool
      .filter((x) => x.isPhrase && x.key !== item.key)
      .flatMap((x) => x.es.split(/\s+/))
  );
  for (const w of others) {
    if (extra.length >= Math.min(3, Math.max(2, Math.round(tokens.length / 3)))) break;
    if (!tokens.some((t) => norm(t) === norm(w)) && !extra.some((t) => norm(t) === norm(w)))
      extra.push(w);
  }
  return { t: 'build', item, tokens, bank: shuffle([...tokens, ...extra]) };
};

const matchBlock = (items) => ({ t: 'match', items });

/* ---------- сборка сессии ---------- */
export function buildSession({ words = [], phrases = [], pool, note = null, mode = 'learn' }) {
  const steps = [];
  const w = shuffle(words);
  const p = shuffle(phrases);

  if (mode === 'learn') {
    if (note) steps.push({ t: 'note', note });
    for (const it of words) steps.push({ t: 'intro', item: it });
    for (let i = 0; i + 3 < w.length; i += 4) steps.push(matchBlock(w.slice(i, i + 4)));
    w.forEach((it, i) => steps.push(choice(it, pool, i % 3 === 2 ? 'es-ru' : 'ru-es')));
    w.slice(0, 2).forEach((it) => steps.push(listen(it, pool)));
    p.slice(0, 2).forEach((it) => steps.push(choice(it, pool, 'es-ru')));
    p.forEach((it) => steps.push(build(it, pool)));
    w.slice(2, 4).forEach((it) => steps.push(typeIn(it)));
  } else if (mode === 'practice') {
    for (let i = 0; i + 3 < w.length; i += 4) steps.push(matchBlock(w.slice(i, i + 4)));
    w.forEach((it, i) => {
      if (i % 4 === 0) steps.push(listen(it, pool));
      else if (i % 4 === 1) steps.push(typeIn(it));
      else steps.push(choice(it, pool, i % 4 === 2 ? 'ru-es' : 'es-ru'));
    });
    p.forEach((it, i) => steps.push(i % 3 === 2 ? choice(it, pool, 'es-ru') : build(it, pool)));
  } else {
    // повторение: только то, что пора освежить
    const all = shuffle([...words, ...phrases]);
    all.forEach((it, i) => {
      if (it.isPhrase) steps.push(i % 4 === 3 ? choice(it, pool, 'es-ru') : build(it, pool));
      else if (i % 4 === 0) steps.push(listen(it, pool));
      else if (i % 4 === 1) steps.push(typeIn(it));
      else steps.push(choice(it, pool, i % 2 ? 'ru-es' : 'es-ru'));
    });
  }
  return steps;
}
