// mtravisano.io
const root = document.documentElement;
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const motion = document.querySelector('.motion');
let strings = enStrings;
let motionRequested = false;
try { motionRequested = localStorage.getItem('motion') === 'on' } catch {}
function syncMotion() {
  const active = motionRequested && !reduceMotionQuery.matches;
  root.classList.toggle('still', !active);
  motion.setAttribute('aria-pressed', String(active));
  motion.disabled = reduceMotionQuery.matches;
  return !active;
}
let reduceMotion = syncMotion();
const header = document.querySelector('.site-header');
function measureHeader() {
  root.style.setProperty('--header-h', header.offsetHeight + 'px');
  header.classList.toggle('tall', header.offsetHeight > innerHeight * 0.28);
}

/* ---------- Theme toggle ---------- */
const toggle = document.querySelector('.theme-toggle');
const prefersLight = window.matchMedia('(prefers-color-scheme: light)');

// Which theme is showing right now: a saved choice, or else the device setting.
function currentTheme() {
  return root.dataset.theme || (prefersLight.matches ? 'light' : 'dark');
}

// The button's label says what pressing it will do, for screen readers.
function updateToggleLabel() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  toggle.setAttribute('aria-label', strings[`theme.${next}`] || `Switch to ${next} mode`);
}

toggle.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked: still switches */ }
  updateToggleLabel();
});
prefersLight.addEventListener('change', updateToggleLabel);
updateToggleLabel();

/* ---------- Nav: highlight the section on screen ---------- */
const navLinks = [...document.querySelectorAll('.site-nav a')];
const band = { rootMargin: '-45% 0px -50% 0px' };   // a thin band across the middle of the screen

function setActiveNav(hash) {
  navLinks.forEach((link) => {
    if (link.hash === hash) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
}

const navObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    setActiveNav(`#${entry.target.id}`);
  });
}, band);
navLinks.forEach((link) => navObserver.observe(document.querySelector(link.hash)));

// On the intro screen, nothing is highlighted.
const intro = document.querySelector('.intro');
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) setActiveNav('');
}, band).observe(intro);

// On very tall screens, the last section (Contact) may never reach the middle band.
// When the visitor reaches the bottom of the page, highlight Contact anyway.
addEventListener('scroll', () => {
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
    setActiveNav(navLinks[navLinks.length - 1].hash);
  }
}, { passive: true });

/* ---------- Background wave ----------
   Three sine waves on a canvas behind the intro. With motion on, they trace in
   from the left when the page opens, then keep rippling. With motion off, they're
   drawn once and stay still. */
const canvas = document.querySelector('.wave');
const ctx = canvas.getContext('2d');
let waveRGB = '198 240 58';
let waveRaf = null;

// Match the canvas to its CSS box, at the screen's real pixel density so lines stay sharp.
function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);   // draw in CSS pixels from here on
}

// amp: height of the wave; freq: how tightly it curls; speed: how fast it drifts.
const waves = [
  { amp: 38, freq: 0.0055, speed: 0.0007, alpha: 0.45, width: 2, phase: 0 },
  { amp: 62, freq: 0.0032, speed: -0.00045, alpha: 0.22, width: 1.5, phase: 2 },
  { amp: 24, freq: 0.009, speed: 0.001, alpha: 0.15, width: 1, phase: 4 },
];

function drawWaves(time, progress) {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const baseY = h * 0.8;                     // low on the screen, mostly under the content
  const endX = w * progress;                 // how far along the trace-in has got
  ctx.clearRect(0, 0, w, h);
  waves.forEach((wave) => {
    ctx.beginPath();
    for (let x = 0; x <= endX; x += 4) {
      // A slow second sine makes each wave swell and shrink along its length.
      const swell = 0.6 + 0.4 * Math.sin(x * 0.0015 + time * 0.0003 + wave.phase);
      const y = baseY + Math.sin(x * wave.freq + time * wave.speed + wave.phase) * wave.amp * swell;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgb(${waveRGB} / ${wave.alpha})`;
    ctx.lineWidth = wave.width;
    ctx.stroke();
  });
}

// The color lives in the CSS (--wave-rgb), so it follows the theme.
// With motion off the loop isn't running, so redraw the still wave right away.
function readWaveColor() {
  waveRGB = getComputedStyle(root).getPropertyValue('--wave-rgb').trim() || waveRGB;
  if (reduceMotion) drawWaves(0, 1);
}

const TRACE_TIME = 2400;                     // ms for the wave to cross the screen
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function startWaves(animateTrace = true) {
  if (waveRaf) cancelAnimationFrame(waveRaf);
  waveRaf = null;
  if (reduceMotion) {
    drawWaves(0, 1);                         // one still drawing, no movement
    return;
  }
  const start = performance.now();
  (function animate(now) {
    const t = animateTrace ? Math.min((now - start) / TRACE_TIME, 1) : 1;
    drawWaves(now, easeOutCubic(t));
    waveRaf = requestAnimationFrame(animate);   // browsers pause this when the tab is hidden
  })(start);
}

new ResizeObserver(() => {
  sizeCanvas();
  if (reduceMotion) drawWaves(0, 1);
}).observe(canvas);
sizeCanvas();
readWaveColor();
startWaves(true);
new MutationObserver(readWaveColor).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
prefersLight.addEventListener('change', readWaveColor);
/* ---------- Intro ----------
   The flyer (eyebrow + name) really lives at the top of About. main.js measures
   that spot, then moves and enlarges the flyer to the middle of the intro screen.
   As you scroll through the intro, the move shrinks back to nothing, so the name
   glides down and to the left into its real place, and the 01 fades in. */
const flyer = document.querySelector('.flyer');
const still = document.querySelector('.intro__still');
let geo = null;                              // measurements, refreshed on resize
let scrollRaf = false;
let flyerBound = false;

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);   // eases in and out

function fitScale(w, h, vw, introH) {
  if (!w || !h) return 1;
  return Math.min((vw * 0.88) / w, (introH * 0.45) / h, 2.6);
}

function fitStill() {
  if (!still) return;
  still.style.setProperty('--still-scale', 1);   // measure it at its natural size
  const r = still.getBoundingClientRect();
  const { width: vw, height: introH } = intro.getBoundingClientRect();
  still.style.setProperty('--still-scale', fitScale(r.width, r.height, vw, introH));
}

function measure() {
  flyer.style.transform = 'none';
  const r = flyer.getBoundingClientRect();
  const introBox = intro.getBoundingClientRect();
  const w = r.width;
  const h = r.height;
  const introTop = introBox.top + scrollY;
  const introH = introBox.height;
  const vw = introBox.width;                  // the intro's own width (no scrollbar), so it centers in the same box as the still copy
  const scale = fitScale(w, h, vw, introH);
  geo = {
    x: r.left + scrollX,                      // where it really sits, on the page
    y: r.top + scrollY,
    startX: introBox.left + scrollX + (vw - w * scale) / 2,   // centered on the intro screen
    startY: introTop + (introH - h * scale) / 2,
    scale,
    distance: introH * 0.9,                   // how much scrolling the glide takes
  };
}

function placeFlyer() {
  scrollRaf = false;
  if (!geo || reduceMotion) return;
  const p = smooth(Math.min(Math.max(scrollY / geo.distance, 0), 1));
  const x = lerp(geo.startX, geo.x, p) - geo.x;
  const y = lerp(geo.startY, geo.y, p) - geo.y;
  const s = lerp(geo.scale, 1, p);
  flyer.style.transform = p >= 1 ? 'none' : `translate(${x}px, ${y}px) scale(${s})`;
  flyer.classList.toggle('is-moving', p < 1);
  flyer.style.setProperty('--p', p);
  intro.style.setProperty('--p', p);
}

function bindFlyerListeners() {
  if (flyerBound) return;
  flyerBound = true;
  addEventListener('scroll', () => {
    if (reduceMotion || scrollRaf) return;
    scrollRaf = true;
    requestAnimationFrame(placeFlyer);
  }, { passive: true });
}

function refreshLayout() {
  measureHeader();
  if (reduceMotion) fitStill();
  else {
    measure();
    placeFlyer();
    bindFlyerListeners();
  }
}
new ResizeObserver(refreshLayout).observe(header);
addEventListener('resize', refreshLayout);

/* ---------- Numbers that count up ---------- */
const counters = document.querySelectorAll('[data-count]');
let countObserver = null;

function countUp(el) {
  const target = Number(el.dataset.count);
  const duration = 1400;
  const start = performance.now();
  (function step(now) {
    if (reduceMotion) { el.textContent = String(target); return; }
    const t = Math.min((now - start) / duration, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - t, 4)));   // fast, then gently slowing
    if (t < 1) requestAnimationFrame(step);
  })(start);
}

if (!reduceMotion) {
  counters.forEach((el) => { el.textContent = '0'; });
  countObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      countUp(entry.target);
      obs.unobserve(entry.target);             // count once, not every time it scrolls past
    });
  }, { threshold: 0.6 });
  counters.forEach((el) => countObserver.observe(el));
}

/* ---------- The closing line ---------- */
const endLine = document.querySelector('.end-line');
if (reduceMotion) {
  endLine.classList.add('is-drawn');
} else {
  new IntersectionObserver(([entry], obs) => {
    if (!entry.isIntersecting) return;
    endLine.classList.add('is-drawn');
    obs.disconnect();
  }, { threshold: 0.1 }).observe(endLine);
}

/* ---------- The Motion button, and the device's Reduce Motion setting changing ---------- */
motion.addEventListener('click', () => {
  motionRequested = !motionRequested;
  try { localStorage.setItem('motion', motionRequested ? 'on' : 'off'); } catch {}
  changeMotion();
});
reduceMotionQuery.addEventListener('change', changeMotion);
function changeMotion() {
  reduceMotion = syncMotion();
  startWaves(false);
  if (reduceMotion) {
    root.classList.add('flyer-ready');
    flyer.style.transform = '';
    flyer.style.removeProperty('--p');
    flyer.classList.remove('is-moving');
    intro.style.removeProperty('--p');
    fitStill();
    if (countObserver) countObserver.disconnect();
    counters.forEach((el) => { el.textContent = el.dataset.count; });
    endLine.classList.add('is-drawn');
  } else {
    measure();
    placeFlyer();
    bindFlyerListeners();
  }
}

/* ---------- Skills ticker pause button ----------
   The label stays "Pause the skills ticker"; aria-pressed="true" tells screen
   readers it's paused, and the icon swaps to a play triangle. */
const ticker = document.querySelector('.ticker');
const tickerToggle = document.querySelector('.ticker-toggle');
tickerToggle.setAttribute('aria-pressed', 'false');
tickerToggle.addEventListener('click', () => {
  const paused = ticker.classList.toggle('is-paused');
  tickerToggle.setAttribute('aria-pressed', String(paused));
});

/* ---------- Language ----------
   URL choice, saved preference, then English. */
const langToggle = document.querySelector('.lang-toggle');
const langStatus = document.getElementById('lang-status');
function applyLanguage(lang, announce = false) {
  strings = lang === 'ja' ? jaStrings : enStrings;
  root.lang = lang;

  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n;
    if (strings[key]) el.textContent = strings[key];
  });
  // Text kept in an attribute, written as "attribute:label", such as "alt:about.photo".
  document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const [attribute, key] = el.dataset.i18nAttr.split(':');
    if (strings[key]) el.setAttribute(attribute, strings[key]);
  });
  // Link each Japanese-only "英語のみ" note to its project button for screen readers.
  document.querySelectorAll('[data-ja-note]').forEach((el) => {
    if (lang === 'ja') el.setAttribute('aria-describedby', el.dataset.jaNote);
    else el.removeAttribute('aria-describedby');
  });

  updateToggleLabel();                       // the light/dark button's label

  // The button always offers the other language, labeled in that target language.
  langToggle.textContent = lang === 'ja' ? 'EN' : 'JP';
  langToggle.lang = lang === 'ja' ? 'en' : 'ja';
  langToggle.setAttribute('aria-label', lang === 'ja' ? 'Switch to English (EN)' : '日本語に切り替え (JP)');

  if (announce && langStatus) {
    langStatus.textContent = lang === 'ja' ? '日本語に切り替えました' : 'Switched to English';
  }

  refreshLayout();
}

langToggle.addEventListener('click', () => {
  const next = root.lang === 'ja' ? 'en' : 'ja';
  applyLanguage(next, true);
  try { localStorage.setItem('lang', next); } catch (e) { /* storage blocked: still switches */ }
  // If the visitor arrived via ?lang=..., update the URL so refreshing keeps their new choice.
  const params = new URLSearchParams(location.search);
  if (params.has('lang')) {
    params.set('lang', next);
    history.replaceState(null, '', `${location.pathname}?${params}${location.hash}`);
  }
});

// Pick the starting language: URL ?lang=ja|en first, then saved choice, otherwise English.
const urlLang = new URLSearchParams(location.search).get('lang');
let savedLang = null;
try { savedLang = localStorage.getItem('lang'); } catch (e) { /* storage blocked: start in English */ }
const initialLang = (urlLang === 'ja' || urlLang === 'en') ? urlLang : (savedLang === 'ja' ? 'ja' : 'en');
applyLanguage(initialLang);
root.classList.add('flyer-ready');
document.fonts.ready.then(refreshLayout);
