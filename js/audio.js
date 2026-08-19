/* Озвучка через встроенный синтезатор речи браузера.
   Приоритет — кастильский (es-ES); латиноамериканские голоса только как запас.
   Работает офлайн, если в системе установлен испанский голос. */

import { settings, save } from './store.js';

const synth = window.speechSynthesis || null;
let voices = [];

function rank(v) {
  const l = (v.lang || '').replace('_', '-').toLowerCase();
  const n = (v.name || '').toLowerCase();
  if (l === 'es-es') return /monica|mónica|jorge|helena|laura|elvira|pablo/.test(n) ? 0 : 1;
  if (l.startsWith('es-4') || l === 'es') return 2;
  if (l.startsWith('es-')) return 3;
  return 9;
}

export function refreshVoices() {
  if (!synth) return [];
  voices = synth
    .getVoices()
    .filter((v) => (v.lang || '').toLowerCase().startsWith('es'))
    .sort((a, b) => rank(a) - rank(b));
  return voices;
}

if (synth) {
  refreshVoices();
  synth.addEventListener?.('voiceschanged', refreshVoices);
  synth.onvoiceschanged = refreshVoices;
}

export function voiceList() {
  return voices;
}

export function currentVoice() {
  const want = settings().voice;
  return voices.find((v) => v.voiceURI === want) || voices[0] || null;
}

export function setVoice(uri) {
  settings().voice = uri;
  save();
}

export function available() {
  return !!synth && voices.length > 0;
}

export function isCastilian() {
  const v = currentVoice();
  return !!v && (v.lang || '').toLowerCase().replace('_', '-') === 'es-es';
}

let lastText = '';
export function speak(text, { slow = false } = {}) {
  if (!synth || !settings().audio || !text) return;
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = currentVoice();
    if (v) u.voice = v;
    u.lang = v ? v.lang : 'es-ES';
    u.rate = slow ? 0.62 : settings().rate || 0.9;
    u.pitch = 1;
    lastText = text;
    synth.speak(u);
  } catch (e) {
    /* синтезатор недоступен — молчим */
  }
}

export function repeatLast() {
  if (lastText) speak(lastText, { slow: true });
}
