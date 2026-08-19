/* Локальное состояние: прогресс, XP, серия дней, интервальное повторение.
   localStorage может быть недоступен (приватный режим, sandbox-iframe) —
   тогда молча работаем в памяти. */

const KEY = 'rutaperu.v1';
const INTERVALS = [1, 2, 4, 8, 16, 32, 64];

let backend = null;
try {
  localStorage.setItem('__probe', '1');
  localStorage.removeItem('__probe');
  backend = localStorage;
} catch (e) {
  backend = null;
}

const defaults = () => ({
  xp: 0,
  streak: 0,
  lastDay: null,
  lessons: {}, // id -> {done:n, best:%, ts}
  items: {}, // key -> {b:box, due:'YYYY-MM-DD', s:seen, w:wrong}
  settings: { audio: true, voice: '', theme: null, rate: 0.9 },
});

let state = defaults();

function read() {
  if (!backend) return;
  try {
    const raw = backend.getItem(KEY);
    if (raw) state = Object.assign(defaults(), JSON.parse(raw));
  } catch (e) {
    /* игнорируем битые данные */
  }
}
read();

let saveTimer = null;
export function save() {
  if (!backend) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      backend.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      /* переполнение — не критично */
    }
  }, 120);
}

export const store = state;
export const persistent = !!backend;

export const today = () => new Date().toISOString().slice(0, 10);
const dayNum = (s) => Math.floor(new Date(s + 'T00:00:00Z').getTime() / 86400000);
const addDays = (n) =>
  new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

export function settings() {
  return state.settings;
}

export function addXp(n) {
  state.xp += n;
  save();
}

export function touchDay() {
  const t = today();
  if (state.lastDay === t) return;
  state.streak = state.lastDay && dayNum(t) - dayNum(state.lastDay) === 1 ? state.streak + 1 : 1;
  state.lastDay = t;
  save();
}

/** Оценка ответа: правильно — интервал растёт, ошибка — начинаем заново. */
export function grade(key, ok) {
  const it = state.items[key] || { b: 0, due: today(), s: 0, w: 0 };
  it.s++;
  if (ok) it.b = Math.min(it.b + 1, INTERVALS.length - 1);
  else {
    it.w++;
    it.b = 0;
  }
  it.due = addDays(INTERVALS[it.b]);
  state.items[key] = it;
  save();
}

export function itemState(key) {
  return state.items[key] || null;
}

export function dueKeys() {
  const t = today();
  return Object.keys(state.items).filter((k) => state.items[k].due <= t);
}

export function weakKeys() {
  return Object.keys(state.items)
    .filter((k) => state.items[k].w > 0)
    .sort((a, b) => state.items[b].w - state.items[a].w);
}

export function lessonState(id) {
  return state.lessons[id] || null;
}

export function finishLesson(id, pct) {
  const prev = state.lessons[id] || { done: 0, best: 0 };
  state.lessons[id] = {
    done: prev.done + 1,
    best: Math.max(prev.best, pct),
    ts: Date.now(),
  };
  touchDay();
  save();
}

export function knownCount() {
  return Object.values(state.items).filter((i) => i.b >= 2).length;
}
