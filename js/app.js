import {
  store,
  settings,
  save,
  addXp,
  grade,
  dueKeys,
  weakKeys,
  itemState,
  lessonState,
  finishLesson,
  knownCount,
  persistent,
} from './store.js';
import { buildSession, shuffle, answerOk, norm } from './engine.js';
import * as audio from './audio.js';

const view = document.getElementById('view');
const overlay = document.getElementById('overlay');
const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------------- иконки ---------------- */
const I = {
  speaker:
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a9 9 0 0 1 0 12"/></svg>',
  slow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15 9.5a3.5 3.5 0 0 1 0 5"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="m5 13 4 4L19 7"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  search:
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  empty:
    '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="9"/><path d="M8 14.5s1.3 1.5 4 1.5 4-1.5 4-1.5M9 9.5h.01M15 9.5h.01" stroke-linecap="round"/></svg>',
};

/* ---------------- данные курса ---------------- */
let COURSE = null;
const ITEMS = new Map(); // key -> item
let POOL = [];

async function loadCourse() {
  const res = await fetch('./data/course.json', { cache: 'no-cache' });
  COURSE = await res.json();
  COURSE.units.forEach((u, ui) => {
    u.index = ui + 1;
    u.lessons.forEach((l) => {
      l.unit = u.id;
      l.unitTitle = u.title;
      const mk = (raw, isPhrase) => {
        const key = (isPhrase ? 'p:' : 'w:') + norm(raw.es);
        const item = {
          key,
          es: raw.es,
          ru: raw.ru,
          hint: raw.hint || '',
          isPhrase,
          unit: u.id,
          lesson: l.id,
          lessonTitle: l.title,
        };
        if (!ITEMS.has(key)) ITEMS.set(key, item);
        return ITEMS.get(key);
      };
      l.words = (l.vocab || []).map((v) => mk(v, false));
      l.sentences = (l.phrases || []).map((v) => mk(v, true));
    });
  });
  POOL = [...ITEMS.values()];
}

const allLessons = () => COURSE.units.flatMap((u) => u.lessons);
const lessonById = (id) => allLessons().find((l) => l.id === id);

/* ---------------- тема ---------------- */
function applyTheme() {
  const pref = settings().theme;
  const dark = pref ? pref === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document
    .querySelector('meta[name=theme-color]')
    ?.setAttribute('content', dark ? '#16120e' : '#fbf5ec');
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (!settings().theme) applyTheme();
});

/* ---------------- шапка ---------------- */
function paintHeader() {
  document.querySelector('#xpStat b').textContent = store.xp;
  document.querySelector('#streakStat b').textContent = store.streak;
  const due = dueKeys().length;
  const badge = document.getElementById('dueBadge');
  badge.hidden = due === 0;
  badge.textContent = due > 99 ? '99+' : due;
}

/* ---------------- озвучка ---------------- */
function speakBtn(text, cls = '') {
  return `<button class="speak ${cls}" data-speak="${esc(text)}" aria-label="Произнести">${I.speaker}</button>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-speak]');
  if (b) audio.speak(b.dataset.speak, { slow: b.hasAttribute('data-slow') });
});

/* ================= экран «Курс» ================= */
function renderCourse() {
  const lessons = allLessons();
  const done = lessons.filter((l) => lessonState(l.id)).length;
  const pct = Math.round((done / lessons.length) * 100);
  const known = knownCount();

  view.innerHTML = `
    <section class="hero fade">
      <div class="hero__row">
        <div>
          <div class="eyebrow">Кастильский испанский</div>
          <h1 class="page-title">Пять минут в метро</h1>
        </div>
      </div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="hero__nums">
        <div class="hero__num"><b>${done}/${lessons.length}</b><span>уроков</span></div>
        <div class="hero__num"><b>${known}</b><span>слов в памяти</span></div>
        <div class="hero__num"><b>${ITEMS.size}</b><span>слов и фраз</span></div>
      </div>
      ${nextUpButton(lessons)}
    </section>
    ${COURSE.units
      .map((u) => {
        const uDone = u.lessons.filter((l) => lessonState(l.id)).length;
        return `
      <article class="card unit ${u.bonus ? 'unit--bonus' : ''}">
        <div class="unit__head">
          <div class="unit__idx">${u.bonus ? '+' : u.index}</div>
          <div>
            <div class="unit__title">${esc(u.title)}</div>
            <div class="unit__sub">${esc(u.subtitle || '')}</div>
          </div>
          <div class="unit__meta">${uDone}/${u.lessons.length}</div>
        </div>
        <div class="lessons">
          ${u.lessons
            .map((l) => {
              const st = lessonState(l.id);
              return `<button class="lesson ${st ? 'lesson--done' : ''}" data-lesson="${l.id}">
                <span class="lesson__dot">${st ? I.check : (l.words.length || 0)}</span>
                <span class="lesson__body">
                  <span class="lesson__name">${esc(l.title)}</span>
                  <span class="lesson__sub">${st ? `пройден · ${st.best}%` : `${l.words.length} слов · ${l.sentences.length} фраз`}</span>
                </span>
                <span class="lesson__go">${I.chev}</span>
              </button>`;
            })
            .join('')}
        </div>
      </article>`;
      })
      .join('')}
    <p class="lead" style="margin:var(--space-6) 0">
      Основной курс — испанский Испании (tú, vosotros, евро, межзубное c/z).
      Последний блок — только то, чем перуанский отличается: слова-замены, ustedes вместо vosotros, соли, высота.
      Курс работает офлайн: один раз откройте страницу с интернетом, дальше можно учиться без сети.
      ${persistent ? '' : '<br>Внимание: в этом режиме браузер не сохраняет прогресс между запусками.'}
    </p>`;

  view.querySelectorAll('[data-lesson]').forEach((b) =>
    b.addEventListener('click', () => startLesson(b.dataset.lesson))
  );
  const nx = view.querySelector('[data-next]');
  nx?.addEventListener('click', () => startLesson(nx.dataset.next));
}

function nextUpButton(lessons) {
  const next = lessons.find((l) => !lessonState(l.id));
  if (!next) return `<button class="btn btn--block" data-next="${lessons[0].id}">Повторить курс с начала</button>`;
  return `<button class="btn btn--block" data-next="${next.id}">
      ${lessons.some((l) => lessonState(l.id)) ? 'Продолжить' : 'Начать'} · ${esc(next.title)}
    </button>`;
}

/* ================= экран «Повторение» ================= */
function renderReview() {
  const due = dueKeys().filter((k) => ITEMS.has(k));
  const weak = weakKeys().filter((k) => ITEMS.has(k)).slice(0, 12);
  const seen = Object.keys(store.items).length;

  view.innerHTML = `
    <div class="section-head"><h1 class="page-title">Повторение</h1></div>
    <p class="lead">Слова и фразы возвращаются по интервалам: 1 день, 2, 4, 8… Ошиблись — начинаем сначала.</p>
    <div class="card unit" style="margin-top:var(--space-5)">
      <div class="hero__nums">
        <div class="hero__num"><b>${due.length}</b><span>пора повторить</span></div>
        <div class="hero__num"><b>${seen}</b><span>изучается</span></div>
        <div class="hero__num"><b>${knownCount()}</b><span>закрепилось</span></div>
      </div>
      <button class="btn btn--block" data-start-review ${due.length ? '' : 'disabled'}>
        ${due.length ? `Повторить ${Math.min(due.length, 20)}` : 'На сегодня всё'}
      </button>
      <button class="btn btn--ghost btn--block" data-start-mix ${seen ? '' : 'disabled'}>
        Свободная тренировка · 20 случайных
      </button>
    </div>
    ${
      weak.length
        ? `<div class="section-head"><span class="eyebrow">Спотыкаетесь чаще всего</span></div>
      <div class="card">${weak
        .map((k) => {
          const it = ITEMS.get(k);
          const st = itemState(k);
          return `<div class="row">
            <div class="row__body">
              <div class="row__es">${esc(it.es)}</div>
              <div class="row__ru">${esc(it.ru)} · ошибок: ${st.w}</div>
            </div>
            ${speakBtn(it.es, 'speak--sm')}
          </div>`;
        })
        .join('')}</div>`
        : `<div class="empty">${I.empty}<b>Пока нечего повторять</b><span>Пройдите первый урок — и слова появятся здесь.</span></div>`
    }`;

  view.querySelector('[data-start-review]')?.addEventListener('click', () => {
    const items = shuffle(due.map((k) => ITEMS.get(k))).slice(0, 20);
    startSession({
      title: 'Повторение',
      steps: buildSession({
        words: items.filter((i) => !i.isPhrase),
        phrases: items.filter((i) => i.isPhrase),
        pool: POOL,
        mode: 'review',
      }),
    });
  });
  view.querySelector('[data-start-mix]')?.addEventListener('click', () => {
    const items = shuffle(Object.keys(store.items).filter((k) => ITEMS.has(k)).map((k) => ITEMS.get(k))).slice(0, 20);
    startSession({
      title: 'Тренировка',
      steps: buildSession({
        words: items.filter((i) => !i.isPhrase),
        phrases: items.filter((i) => i.isPhrase),
        pool: POOL,
        mode: 'review',
      }),
    });
  });
}

/* ================= экран «Разговорник» ================= */
let pbUnit = 'all';
let pbQuery = '';
function renderPhrasebook() {
  view.innerHTML = `
    <div class="section-head"><h1 class="page-title">Разговорник</h1></div>
    <p class="lead">Весь курс одним списком — можно открыть прямо у кассы. Работает без интернета.</p>
    <div class="search" style="margin-top:var(--space-4)">
      ${I.search}
      <input type="search" placeholder="Найти слово или фразу…" value="${esc(pbQuery)}" aria-label="Поиск" />
    </div>
    <div class="chips">
      <button class="chip" data-u="all" aria-pressed="${pbUnit === 'all'}">Всё</button>
      ${COURSE.units
        .map((u) => `<button class="chip" data-u="${u.id}" aria-pressed="${pbUnit === u.id}">${esc(u.title)}</button>`)
        .join('')}
    </div>
    <div id="pbList"></div>`;

  const input = view.querySelector('input');
  input.addEventListener('input', () => {
    pbQuery = input.value;
    paintPb();
  });
  view.querySelectorAll('[data-u]').forEach((c) =>
    c.addEventListener('click', () => {
      pbUnit = c.dataset.u;
      view.querySelectorAll('[data-u]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.u === pbUnit));
      paintPb();
    })
  );
  paintPb();
}

function paintPb() {
  const q = norm(pbQuery);
  const list = document.getElementById('pbList');
  const groups = [];
  // ранг: 0 — слово начинается с запроса, 1 — есть слово с этой основой, 2 — просто вхождение
  const rank = (i) => {
    if (!q) return 0;
    for (const f of [norm(i.es), norm(i.ru)]) {
      if (f.startsWith(q)) return 0;
      if (f.split(' ').some((w) => w.startsWith(q))) return 1;
    }
    return 2;
  };
  for (const u of COURSE.units) {
    if (pbUnit !== 'all' && pbUnit !== u.id) continue;
    for (const l of u.lessons) {
      const items = [...l.words, ...l.sentences]
        .filter((i) => !q || norm(i.es).includes(q) || norm(i.ru).includes(q))
        .sort((a, b) => rank(a) - rank(b));
      if (items.length)
        groups.push({
          title: `${u.title} · ${l.title}`,
          items,
          rank: Math.min(...items.map(rank)),
        });
    }
  }
  groups.sort((a, b) => a.rank - b.rank);
  if (!groups.length) {
    list.innerHTML = `<div class="empty">${I.empty}<b>Ничего не нашлось</b><span>Попробуйте другое слово.</span></div>`;
    return;
  }
  list.innerHTML = groups
    .map(
      (g) => `<div class="pb-group">
        <h3>${esc(g.title)}</h3>
        <div class="card">${g.items
          .map(
            (i) => `<div class="row">
              <div class="row__body">
                <div class="row__es">${esc(i.es)}</div>
                <div class="row__ru">${esc(i.ru)}</div>
                ${i.hint ? `<div class="row__hint">${esc(i.hint)}</div>` : ''}
              </div>
              ${speakBtn(i.es, 'speak--sm')}
            </div>`
          )
          .join('')}</div>
      </div>`
    )
    .join('');
}

/* ================= сессия ================= */
let S = null;

function startLesson(id) {
  const l = lessonById(id);
  if (!l) return;
  const mode = lessonState(id) ? 'practice' : 'learn';
  startSession({
    title: l.title,
    lessonId: id,
    steps: buildSession({
      words: l.words,
      phrases: l.sentences,
      pool: POOL,
      note: l.note,
      mode,
    }),
  });
}

function startSession({ title, steps, lessonId = null }) {
  S = { title, steps, lessonId, i: 0, right: 0, asked: 0, xp: 0, answered: false, sel: null, order: [] };
  document.body.style.overflow = 'hidden';
  overlay.innerHTML = `
    <div class="session">
      <div class="session__top">
        <button class="icon-btn" data-quit aria-label="Выйти">${I.x}</button>
        <div class="bar" style="flex:1"><i id="sBar" style="width:0%"></i></div>
        <span class="stat stat--xp"><b id="sXp">0</b></span>
      </div>
      <div class="session__body"><div class="session__inner" id="sBody"></div></div>
      <div class="session__foot"><div class="session__foot-in" id="sFoot"></div></div>
    </div>`;
  overlay.querySelector('[data-quit]').addEventListener('click', quitSession);
  paintStep();
}

function quitSession() {
  if (S && S.asked > 2 && !S.finished && !confirm('Выйти из урока? Прогресс этого урока не сохранится.')) return;
  S = null;
  overlay.innerHTML = '';
  document.body.style.overflow = '';
  paintHeader();
  route();
}

const body = () => document.getElementById('sBody');
const foot = () => document.getElementById('sFoot');

function paintStep() {
  const st = S.steps[S.i];
  document.getElementById('sBar').style.width = `${(S.i / S.steps.length) * 100}%`;
  document.getElementById('sXp').textContent = S.xp;
  S.answered = false;
  S.sel = null;
  if (!st) return finishSession();

  const R = {
    note: paintNote,
    intro: paintIntro,
    choice: paintChoice,
    listen: paintListen,
    build: paintBuild,
    type: paintType,
    match: paintMatch,
  }[st.t];
  R(st);
}

function nextBtn(label = 'Дальше', kind = '') {
  foot().innerHTML = `<button class="btn btn--block ${kind}" data-next>${label}</button>`;
  foot().querySelector('[data-next]').addEventListener('click', advance);
}

function advance() {
  S.i++;
  paintStep();
}

function feedback(ok, item, extra = '') {
  const f = document.createElement('div');
  f.className = `fb ${ok ? 'fb--ok' : 'fb--no'} fade`;
  f.innerHTML = ok
    ? `${I.check}<span>Верно${extra ? `<small>${extra}</small>` : ''}</span>`
    : `<span>Правильно: ${esc(item.es)}<small>${esc(item.ru)}${item.hint ? ' · ' + esc(item.hint) : ''}</small></span>`;
  body().appendChild(f);
  body().parentElement.scrollTop = body().parentElement.scrollHeight;
}

function score(item, ok, xp = 4) {
  S.asked++;
  if (ok) {
    S.right++;
    S.xp += xp;
    addXp(xp);
  } else {
    S.steps.push(S.steps[S.i]); // ошибку повторим в конце
  }
  grade(item.key, ok);
  document.getElementById('sXp').textContent = S.xp;
}

/* --- заметка --- */
function paintNote(st) {
  body().innerHTML = `<div class="fade"><div class="prompt">Как это работает</div>
    <div class="note" style="margin-top:var(--space-3)">${esc(st.note)}</div></div>`;
  nextBtn('Понятно');
}

/* --- знакомство со словом --- */
function paintIntro(st) {
  const it = st.item;
  body().innerHTML = `<div class="fade" style="text-align:center">
      <div class="prompt">Новое слово</div>
      ${speakBtn(it.es, 'speak--lg')}
      <div class="q q--es" style="font-size:var(--text-xl)">${esc(it.es)}</div>
      <div class="q" style="color:var(--color-text-muted);font-weight:600">${esc(it.ru)}</div>
      ${it.hint ? `<div class="hint" style="margin-top:var(--space-4);text-align:left">${esc(it.hint)}</div>` : ''}
    </div>`;
  audio.speak(it.es);
  nextBtn('Понятно');
}

/* --- выбор варианта --- */
function paintChoice(st) {
  const it = st.item;
  const askEs = st.dir === 'ru-es';
  body().innerHTML = `<div class="fade">
      <div class="prompt">${askEs ? 'Как сказать по-испански' : 'Что это значит'}</div>
      <div class="q-row" style="margin-top:var(--space-2)">
        <div class="q ${askEs ? '' : 'q--es'}">${esc(askEs ? it.ru : it.es)}</div>
        ${askEs ? '' : speakBtn(it.es)}
      </div>
      <div class="opts" style="margin-top:var(--space-5)">
        ${st.options
          .map(
            (o, n) =>
              `<button class="opt" data-i="${n}"><span class="opt__key">${n + 1}</span><span>${esc(o[st.field])}</span></button>`
          )
          .join('')}
      </div>
    </div>`;
  if (!askEs) audio.speak(it.es);
  wireOptions(st);
  foot().innerHTML = `<p class="lead" style="text-align:center;font-size:var(--text-xs)">Выберите вариант</p>`;
}

/* --- аудирование --- */
function paintListen(st) {
  const it = st.item;
  body().innerHTML = `<div class="fade">
      <div class="prompt">Что вы услышали</div>
      <div style="text-align:center">${speakBtn(it.es, 'speak--lg')}
        <button class="btn btn--ghost" data-speak="${esc(it.es)}" data-slow>${I.slow} Медленнее</button>
      </div>
      <div class="opts" style="margin-top:var(--space-5)">
        ${st.options
          .map(
            (o, n) =>
              `<button class="opt" data-i="${n}"><span class="opt__key">${n + 1}</span><span>${esc(o.es)}</span></button>`
          )
          .join('')}
      </div>
    </div>`;
  audio.speak(it.es);
  wireOptions(st);
  foot().innerHTML = `<p class="lead" style="text-align:center;font-size:var(--text-xs)">Нажмите на кружок, чтобы повторить</p>`;
}

function wireOptions(st) {
  const btns = [...body().querySelectorAll('.opt')];
  btns.forEach((b) =>
    b.addEventListener('click', () => {
      if (S.answered) return;
      S.answered = true;
      const chosen = st.options[+b.dataset.i];
      const ok = norm(chosen[st.field]) === norm(st.item[st.field]);
      btns.forEach((x) => {
        x.disabled = true;
        const o = st.options[+x.dataset.i];
        if (norm(o[st.field]) === norm(st.item[st.field])) x.classList.add('opt--right');
      });
      if (!ok) b.classList.add('opt--wrong');
      score(st.item, ok);
      if (st.field === 'es' || st.dir === 'es-ru') audio.speak(st.item.es);
      feedback(ok, st.item);
      nextBtn(ok ? 'Дальше' : 'Понятно', ok ? '' : 'btn--ghost');
      if (ok) setTimeout(() => S && S.steps[S.i] === st && advance(), 900);
    })
  );
}

/* --- сборка предложения --- */
function paintBuild(st) {
  body().innerHTML = `<div class="fade">
      <div class="prompt">Соберите фразу</div>
      <div class="q" style="margin:var(--space-2) 0 var(--space-4)">${esc(st.item.ru)}</div>
      <div class="build-line" id="line"></div>
      <div class="bank" id="bank" style="margin-top:var(--space-4)">
        ${st.bank.map((w, n) => `<button class="tile" data-n="${n}">${esc(w)}</button>`).join('')}
      </div>
    </div>`;
  const line = body().querySelector('#line');
  const picked = [];
  const sync = () => {
    line.innerHTML = picked
      .map((p) => `<button class="tile" data-pop="${p.n}">${esc(p.w)}</button>`)
      .join('');
    line.querySelectorAll('[data-pop]').forEach((t) =>
      t.addEventListener('click', () => {
        if (S.answered) return;
        const idx = picked.findIndex((p) => p.n === +t.dataset.pop);
        picked.splice(idx, 1);
        body().querySelector(`#bank [data-n="${t.dataset.pop}"]`)?.classList.remove('tile--used');
        sync();
      })
    );
    foot().querySelector('[data-check]').disabled = picked.length === 0;
  };
  body().querySelectorAll('#bank .tile').forEach((t) =>
    t.addEventListener('click', () => {
      if (S.answered) return;
      t.classList.add('tile--used');
      picked.push({ n: +t.dataset.n, w: t.textContent });
      sync();
    })
  );
  foot().innerHTML = `<button class="btn btn--block" data-check disabled>Проверить</button>`;
  foot().querySelector('[data-check]').addEventListener('click', () => {
    if (S.answered) return;
    S.answered = true;
    const ok = answerOk(picked.map((p) => p.w).join(' '), st.item.es);
    if (!ok) line.classList.add('shake');
    score(st.item, ok, 6);
    audio.speak(st.item.es);
    feedback(ok, st.item, esc(st.item.es));
    nextBtn(ok ? 'Дальше' : 'Понятно', ok ? '' : 'btn--ghost');
  });
  sync();
}

/* --- письмо --- */
function paintType(st) {
  const it = st.item;
  body().innerHTML = `<div class="fade">
      <div class="prompt">Напишите по-испански</div>
      <div class="q" style="margin:var(--space-2) 0 var(--space-4)">${esc(it.ru)}</div>
      <input class="type-in" id="ti" autocomplete="off" autocapitalize="off" spellcheck="false"
             inputmode="text" placeholder="…" aria-label="Ответ по-испански" />
      <div class="accents" style="margin-top:var(--space-3)">
        ${['á', 'é', 'í', 'ó', 'ú', 'ñ', '¿', '¡'].map((c) => `<button data-c="${c}">${c}</button>`).join('')}
      </div>
      <p class="lead" style="font-size:var(--text-xs);margin-top:var(--space-3)">
        Значки необязательны — ответ примется и без них.
      </p>
    </div>`;
  const input = body().querySelector('#ti');
  input.focus();
  body().querySelectorAll('.accents button').forEach((b) =>
    b.addEventListener('click', () => {
      input.value += b.dataset.c;
      input.focus();
    })
  );
  const check = () => {
    if (S.answered) return;
    S.answered = true;
    const ok = answerOk(input.value, it.es);
    input.disabled = true;
    score(it, ok, 6);
    audio.speak(it.es);
    feedback(ok, it, esc(it.es));
    nextBtn(ok ? 'Дальше' : 'Понятно', ok ? '' : 'btn--ghost');
  };
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') check();
  });
  foot().innerHTML = `<button class="btn btn--block" data-check>Проверить</button>`;
  foot().querySelector('[data-check]').addEventListener('click', check);
}

/* --- пары --- */
function paintMatch(st) {
  const left = shuffle(st.items);
  const right = shuffle(st.items);
  const cells = [];
  for (let i = 0; i < st.items.length; i++) {
    cells.push(`<button class="opt" data-side="l" data-k="${esc(left[i].key)}">${esc(left[i].es)}</button>`);
    cells.push(`<button class="opt" data-side="r" data-k="${esc(right[i].key)}">${esc(right[i].ru)}</button>`);
  }
  body().innerHTML = `<div class="fade">
      <div class="prompt">Соедините пары</div>
      <div class="match" style="margin-top:var(--space-4)">${cells.join('')}</div>
    </div>`;
  let pick = null;
  let left_ = st.items.length;
  const btns = [...body().querySelectorAll('.opt')];
  btns.forEach((b) =>
    b.addEventListener('click', () => {
      if (b.classList.contains('opt--gone')) return;
      if (!pick) {
        pick = b;
        b.setAttribute('aria-pressed', 'true');
        if (b.dataset.side === 'l') audio.speak(ITEMS.get(b.dataset.k).es);
        return;
      }
      if (pick === b) {
        pick.removeAttribute('aria-pressed');
        pick = null;
        return;
      }
      if (pick.dataset.side === b.dataset.side) {
        pick.removeAttribute('aria-pressed');
        pick = b;
        b.setAttribute('aria-pressed', 'true');
        return;
      }
      const ok = pick.dataset.k === b.dataset.k;
      const item = ITEMS.get(pick.dataset.k);
      pick.removeAttribute('aria-pressed');
      if (ok) {
        [pick, b].forEach((x) => {
          x.classList.add('opt--right');
          setTimeout(() => x.classList.add('opt--gone'), 260);
        });
        score(item, true, 3);
        audio.speak(item.es);
        left_--;
        if (left_ === 0) {
          feedback(true, item, 'Все пары найдены');
          nextBtn();
        }
      } else {
        [pick, b].forEach((x) => {
          x.classList.add('opt--wrong');
          setTimeout(() => x.classList.remove('opt--wrong'), 500);
        });
        score(ITEMS.get(b.dataset.k), false, 0);
        S.steps.pop(); // в пары ошибку не дублируем
      }
      pick = null;
    })
  );
  foot().innerHTML = `<p class="lead" style="text-align:center;font-size:var(--text-xs)">Нажмите слово, потом его перевод</p>`;
}

/* --- финал --- */
function finishSession() {
  S.finished = true;
  const pct = S.asked ? Math.round((S.right / S.asked) * 100) : 100;
  const bonus = pct === 100 ? 10 : pct >= 80 ? 5 : 0;
  if (bonus) {
    S.xp += bonus;
    addXp(bonus);
  }
  if (S.lessonId) finishLesson(S.lessonId, pct);
  document.getElementById('sBar').style.width = '100%';
  body().innerHTML = `<div class="done fade">
      <div class="prompt">${esc(S.title)}</div>
      <h2>${pct >= 80 ? '¡Muy bien!' : '¡Buen trabajo!'}</h2>
      <div class="done__stats">
        <div class="hero__num"><b>${pct}%</b><span>точность</span></div>
        <div class="hero__num"><b>+${S.xp}</b><span>очков</span></div>
        <div class="hero__num"><b>${store.streak}</b><span>дней подряд</span></div>
      </div>
      ${bonus ? `<p class="lead" style="margin:0 auto">Бонус за точность: +${bonus}</p>` : ''}
    </div>`;
  const again = S.lessonId;
  foot().innerHTML = `
    <button class="btn btn--block" data-done>Готово</button>
    ${again ? `<button class="btn btn--ghost btn--block" data-again>Пройти ещё раз</button>` : ''}`;
  foot().querySelector('[data-done]').addEventListener('click', quitSession);
  foot().querySelector('[data-again]')?.addEventListener('click', () => {
    const id = again;
    S = null;
    overlay.innerHTML = '';
    document.body.style.overflow = '';
    startLesson(id);
  });
  paintHeader();
}

/* горячие клавиши */
document.addEventListener('keydown', (e) => {
  if (!S) return;
  if (/^[1-4]$/.test(e.key)) {
    const b = overlay.querySelector(`.opt[data-i="${+e.key - 1}"]`);
    if (b && !b.disabled) b.click();
  }
  if (e.key === 'Enter') {
    const b = overlay.querySelector('[data-next]:not([disabled]), [data-check]:not([disabled])');
    if (b && document.activeElement?.id !== 'ti') b.click();
  }
});

/* ================= настройки ================= */
function openSettings() {
  audio.refreshVoices();
  const voices = audio.voiceList();
  const cur = audio.currentVoice();
  const theme = settings().theme || 'auto';
  overlay.insertAdjacentHTML(
    'beforeend',
    `<div class="sheet-bg" id="sheet">
      <div class="sheet" role="dialog" aria-label="Настройки">
        <div style="display:flex;align-items:center;gap:var(--space-3)">
          <h2 style="font-family:var(--font-display);font-size:var(--text-lg)">Настройки</h2>
          <span class="spacer" style="flex:1"></span>
          <button class="icon-btn" data-close aria-label="Закрыть">${I.x}</button>
        </div>
        <label class="switch">Озвучка слов
          <input type="checkbox" id="sAudio" ${settings().audio ? 'checked' : ''} />
        </label>
        <div class="field">
          <label for="sVoice">Голос</label>
          <select id="sVoice">
            ${
              voices.length
                ? voices
                    .map(
                      (v) =>
                        `<option value="${esc(v.voiceURI)}" ${cur && v.voiceURI === cur.voiceURI ? 'selected' : ''}>
                          ${esc(v.name)} · ${esc(v.lang)}${(v.lang || '').toLowerCase().startsWith('es-es') ? ' — кастильский' : ''}
                        </option>`
                    )
                    .join('')
                : '<option>Испанских голосов не найдено</option>'
            }
          </select>
          <p class="lead" style="font-size:var(--text-xs)">
            ${
              voices.length
                ? audio.isCastilian()
                  ? 'Выбран кастильский вариант (Испания).'
                  : 'Кастильский голос (es-ES) не выбран. На iOS: Настройки → Универсальный доступ → Контент чтения → Голоса → Испанский (Испания). На Android: Настройки → Google → Синтез речи → установить испанский (Испания).'
                : 'Установите испанский голос в системе — озвучка появится и будет работать офлайн.'
            }
          </p>
        </div>
        <div class="field">
          <label for="sRate">Скорость речи</label>
          <input type="range" id="sRate" min="0.6" max="1.1" step="0.05" value="${settings().rate || 0.9}" />
        </div>
        <div class="field">
          <label for="sTheme">Оформление</label>
          <select id="sTheme">
            <option value="auto" ${theme === 'auto' ? 'selected' : ''}>Как в системе</option>
            <option value="light" ${theme === 'light' ? 'selected' : ''}>Светлое</option>
            <option value="dark" ${theme === 'dark' ? 'selected' : ''}>Тёмное</option>
          </select>
        </div>
        <button class="btn btn--ghost btn--block" data-reset>Сбросить прогресс</button>
      </div>
    </div>`
  );
  const sheet = document.getElementById('sheet');
  const close = () => sheet.remove();
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) close();
  });
  sheet.querySelector('[data-close]').addEventListener('click', close);
  sheet.querySelector('#sAudio').addEventListener('change', (e) => {
    settings().audio = e.target.checked;
    save();
  });
  sheet.querySelector('#sVoice').addEventListener('change', (e) => {
    audio.setVoice(e.target.value);
    audio.speak('Buenos días, ¿qué tal?');
  });
  sheet.querySelector('#sRate').addEventListener('change', (e) => {
    settings().rate = +e.target.value;
    save();
    audio.speak('Muchas gracias');
  });
  sheet.querySelector('#sTheme').addEventListener('change', (e) => {
    settings().theme = e.target.value === 'auto' ? null : e.target.value;
    save();
    applyTheme();
  });
  sheet.querySelector('[data-reset]').addEventListener('click', () => {
    if (!confirm('Удалить весь прогресс и начать курс заново?')) return;
    store.xp = 0;
    store.streak = 0;
    store.lastDay = null;
    store.lessons = {};
    store.items = {};
    save();
    close();
    paintHeader();
    route();
  });
}
document.getElementById('settingsBtn').addEventListener('click', openSettings);

/* ================= роутер ================= */
function route() {
  const hash = location.hash || '#/course';
  const name = hash.replace('#/', '').split('/')[0] || 'course';
  document.querySelectorAll('.tab').forEach((t) =>
    t.dataset.tab === name ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current')
  );
  paintHeader();
  window.scrollTo(0, 0);
  if (name === 'review') renderReview();
  else if (name === 'phrasebook') renderPhrasebook();
  else renderCourse();
}
window.addEventListener('hashchange', route);

/* ================= запуск ================= */
(async function init() {
  applyTheme();
  view.innerHTML = `<div class="empty"><b>Загружаем курс…</b></div>`;
  try {
    await loadCourse();
  } catch (e) {
    view.innerHTML = `<div class="empty">${I.empty}<b>Не удалось загрузить курс</b>
      <span>Обновите страницу с интернетом один раз — дальше всё работает офлайн.</span></div>`;
    return;
  }
  route();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
})();
