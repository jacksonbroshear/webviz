import { AudioEngine } from './audio.js';
import { Feedback } from './feedback.js';
import { MODES, THEMES } from './modes/index.js';

const screen = document.getElementById('screen');
const ctx = screen.getContext('2d');
const bloom = document.getElementById('bloom');
const bloomCtx = bloom.getContext('2d');
const footer = document.getElementById('footer');
const startPanel = document.getElementById('start');
const startError = document.getElementById('start-error');
const fileInput = document.getElementById('file');
const toast = document.getElementById('toast');
const root = document.documentElement;

const audio = new AudioEngine();
/// Set when the page runs inside the webviz Mac app, which supplies system audio itself.
const native = window.webkit?.messageHandlers?.webviz ?? null;
const state = {
  mode: 0,
  theme: 0,
  auto: false,
  cycleSeconds: 20,
  cycleElapsed: 0,
  footerHidden: false,
};

let feedback = null;
const graphics = {
  ctx,
  w: 0,
  h: 0,
  time: 0,
  get theme() {
    return THEMES[state.theme % THEMES.length];
  },
  /// The shared WebGL feedback engine, created the first time a mode asks for it.
  feedback() {
    if (!feedback) feedback = new Feedback();
    feedback.resize(graphics.w, graphics.h);
    return feedback;
  },
};

// ---- Settings from the address bar: #mode=park&cycle=30 ----
function readHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  const index = MODES.findIndex((m) => m.id === params.get('mode'));
  if (index >= 0) state.mode = index;
  const cycle = Number(params.get('cycle'));
  if (params.has('cycle')) {
    state.auto = true;
    if (cycle) state.cycleSeconds = Math.min(600, Math.max(5, cycle));
  }
}

function writeHash() {
  const params = new URLSearchParams();
  params.set('mode', MODES[state.mode].id);
  if (state.auto) params.set('cycle', String(state.cycleSeconds));
  history.replaceState(null, '', '#' + params.toString());
}

// ---- Canvas sizing ----
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  screen.width = Math.round(w * dpr);
  screen.height = Math.round(h * dpr);
  bloom.width = Math.round(w / 3);
  bloom.height = Math.round(h / 3);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  graphics.w = w;
  graphics.h = h;
}

// ---- Modes and the footer ----
function setMode(index) {
  state.mode = (index + MODES.length) % MODES.length;
  state.cycleElapsed = 0;
  const mode = MODES[state.mode];
  const look = mode.look ?? {};
  root.style.setProperty('--bloom', look.bloom ?? 0.7);
  root.style.setProperty('--bloom-blur', `${look.bloomBlur ?? 7}px`);
  root.style.setProperty('--bloom-contrast', look.bloomContrast ?? 1.6);
  root.style.setProperty('--crt', look.crt ?? 0.55);
  root.style.setProperty('--footer', look.footer ?? 'rgba(255,255,255,0.55)');
  mode.enter?.(graphics);
  writeHash();
  renderFooter();
}

function renderFooter() {
  const mode = MODES[state.mode];
  const keys = [
    ['m', 'next', 'mode'],
    ['a', 'auto', state.auto ? `auto ${state.cycleSeconds}s` : 'auto off'],
  ];
  if (state.auto) keys.push(['+', 'longer', '-/+ time']);
  if (mode.themes) keys.push(['c', 'colour', 'colour']);
  keys.push(['f', 'full', 'full screen']);
  if (!native) keys.push(['s', 'source', 'source']);
  footer.innerHTML =
    `<span class="film">${mode.label}</span>` +
    keys.map(([key, action, label]) => ` · <span class="key" data-action="${action}">${key === '+' ? '' : key + ' '}${label}</span>`).join('');
}

function showToast(message, sticky = false) {
  toast.textContent = message;
  toast.classList.toggle('show', Boolean(message));
  clearTimeout(showToast.timer);
  if (!sticky) showToast.timer = setTimeout(() => toast.classList.remove('show'), 1600);
}

function act(action) {
  switch (action) {
    case 'next': setMode(state.mode + 1); break;
    case 'previous': setMode(state.mode - 1); break;
    case 'auto':
      state.auto = !state.auto;
      state.cycleElapsed = 0;
      showToast(state.auto ? `Auto-cycle every ${state.cycleSeconds}s` : 'Auto-cycle off');
      break;
    case 'longer':
    case 'shorter': {
      const longer = action === 'longer';
      const step = (longer ? state.cycleSeconds >= 60 : state.cycleSeconds > 60) ? 15 : 5;
      state.cycleSeconds = Math.min(600, Math.max(5, state.cycleSeconds + (longer ? step : -step)));
      state.auto = true;
      showToast(`Auto-cycle every ${state.cycleSeconds}s`);
      break;
    }
    case 'colour': state.theme = (state.theme + 1) % THEMES.length; showToast(`Colour: ${THEMES[state.theme].name}`); break;
    case 'full':
      if (native) native.postMessage({ action: 'fullscreen' });
      else if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.();
      break;
    case 'source':
      if (native) break;
      audio.stop();
      startPanel.classList.remove('hidden');
      break;
    case 'hide': state.footerHidden = !state.footerHidden; footer.classList.toggle('hidden', state.footerHidden); break;
  }
  writeHash();
  renderFooter();
}

footer.addEventListener('click', (event) => {
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  if (action === 'longer' && event.offsetX < event.target.offsetWidth / 2) act('shorter');
  else act(action);
});

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const map = {
    m: 'next', M: 'previous', ArrowRight: 'next', ArrowLeft: 'previous', ' ': 'next',
    a: 'auto', A: 'auto', '+': 'longer', '=': 'longer', '-': 'shorter', _: 'shorter',
    c: 'colour', C: 'colour', f: 'full', F: 'full', s: 'source', S: 'source', h: 'hide', H: 'hide',
  };
  const action = map[event.key];
  if (!action) return;
  if (!startPanel.classList.contains('hidden') && action !== 'full') return;
  event.preventDefault();
  act(action);
});

// Hide the pointer when it has not moved for a while.
let idleTimer = null;
window.addEventListener('pointermove', () => {
  document.body.classList.remove('idle');
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add('idle'), 2500);
});

// ---- Choosing a source ----
async function choose(kind, file) {
  startError.textContent = '';
  try {
    await audio.start(kind, file);
    startPanel.classList.add('hidden');
  } catch (error) {
    const denied = error?.name === 'NotAllowedError';
    startError.textContent = denied ? 'Permission was declined, so nothing is being heard. Pick a source to try again.' : (error?.message || String(error));
  }
}

startPanel.addEventListener('click', (event) => {
  const kind = event.target.closest('[data-source]')?.dataset.source;
  if (!kind) return;
  if (kind === 'file') fileInput.click();
  else choose(kind);
});
fileInput.addEventListener('change', () => {
  if (fileInput.files[0]) choose('file', fileInput.files[0]);
  fileInput.value = '';
});
audio.onEnded = () => {
  startPanel.classList.remove('hidden');
  startError.textContent = 'Sharing stopped. Pick a source to carry on.';
};

// ---- The frame loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - last) / 1000));
  last = now;
  graphics.time += dt;

  if (state.auto) {
    state.cycleElapsed += dt;
    if (state.cycleElapsed >= state.cycleSeconds) setMode(state.mode + 1);
  }

  const features = audio.analyze(dt);
  const mode = MODES[state.mode];
  ctx.save();
  try {
    mode.frame(graphics, features, dt);
  } catch (error) {
    console.error(error);
  }
  ctx.restore();

  bloomCtx.clearRect(0, 0, bloom.width, bloom.height);
  bloomCtx.drawImage(screen, 0, 0, bloom.width, bloom.height);
  requestAnimationFrame(frame);
}

// Handy for poking at from the browser console.
window.webviz = {
  audio,
  state,
  MODES,
  /// Called by the Mac app with each batch of captured samples.
  feed: (base64, sampleRate) => audio.feed(base64, sampleRate),
  /// Called by the Mac app to show (or, with an empty string, clear) a message that stays up.
  status: (message) => showToast(message, true),
};

if (native) {
  startPanel.classList.add('hidden');
  audio.startExternal();
}

readHash();
resize();
window.addEventListener('resize', resize);
setMode(state.mode);
requestAnimationFrame(frame);

// For checking the display without a source: ?demo starts the synth loop straight away (after a click).
if (new URLSearchParams(location.search).has('demo')) {
  startPanel.addEventListener('pointerdown', () => choose('demo'), { once: true });
}
