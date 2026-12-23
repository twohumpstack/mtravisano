// mtravisano.io
const root = document.documentElement;
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const motion = document.querySelector('.motion');
let strings = enStrings;
let motionRequested = true;                  // on, unless the visitor switched it off
try { motionRequested = localStorage.getItem('motion') !== 'off' } catch {}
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
let blend = null;                            // set while the name eases into place after Motion is switched on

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

// How far through the glide the page is scrolled: 0 at the top, 1 once the name has landed.
const glideProgress = () => smooth(Math.min(Math.max(scrollY / geo.distance, 0), 1));

function placeFlyer() {
  scrollRaf = false;
  if (!geo || reduceMotion) return;
  let p = glideProgress();
  if (blend) {
    const t = Math.min((performance.now() - blend.start) / 500, 1);
    p = lerp(blend.from, p, smooth(t));
    if (t < 1) { scrollRaf = true; requestAnimationFrame(placeFlyer); }
    else blend = null;
  }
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

/* ---------- Text scramble ----------
   The eyebrow and name decode letter by letter: each letter cycles through random
   characters, then settles, left to right. Screen readers get a hidden plain copy.
   It plays when the page opens and when Motion is switched on at the top. */
// Half-width katakana (ｱｲｳ), which are about as wide as Latin letters, plus a few symbols.
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ#%&*+=<>/';
const scrambleParts = flyer.querySelectorAll('[data-scramble], .caret');
let scrambleRun = 0;                         // goes up by one to cancel a scramble in progress

function stopScramble() {
  scrambleRun += 1;
  scrambleParts.forEach((el) => {
    el.style.visibility = '';
    el.classList.remove('is-scrambled');
    if (el.dataset.i18n) el.textContent = strings[el.dataset.i18n];
  });
}

function scramble(el, run) {
  const caret = el.nextElementSibling?.classList.contains('caret') ? el.nextElementSibling : null;
  const show = () => { el.style.visibility = ''; if (caret) caret.style.visibility = ''; };
  const text = el.textContent.trim();
  el.textContent = text;

  // Measure where each real letter sits, kerning and letter-spacing included,
  // with the intro's enlarging switched off for a moment (nothing is drawn meanwhile).
  const savedTransform = flyer.style.transform;
  flyer.style.transform = 'none';
  const range = document.createRange();
  const boxes = [...text].map((c, i) => {
    range.setStart(el.firstChild, i);
    range.setEnd(el.firstChild, i + 1);
    return range.getBoundingClientRect();
  });
  // Very large text can wrap onto two lines. Leave it plain, so the line breaks can't change.
  if (boxes[boxes.length - 1].top - boxes[0].top > boxes[0].height / 2) {
    flyer.style.transform = savedTransform;
    show();
    return;
  }
  // Each letter runs to the start of the next one, and the last to the end of the line.
  const lineEnd = el.classList.contains('name') ? el.getBoundingClientRect().right : boxes[boxes.length - 1].right;
  const widths = boxes.map((box, i) => (i < boxes.length - 1 ? boxes[i + 1].left : lineEnd) - box.left);

  const plain = document.createElement('span');
  plain.className = 'visually-hidden';
  plain.textContent = text;
  const spans = [...text].map((c) => {
    const span = document.createElement('span');
    span.className = 'ch';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = c === ' ' ? '\u00a0' : c;
    return span;
  });
  el.replaceChildren(plain, ...spans);
  el.classList.add('is-scrambled');
  // Lock each letter's box to the real letter's size, so the random characters
  // can't shift the line sideways or push it down.
  const height = spans[0].getBoundingClientRect().height;
  spans.forEach((s, i) => { s.style.width = `${widths[i]}px`; s.style.height = `${height}px`; });
  flyer.style.transform = savedTransform;

  // Gentle timing: characters change about 8 times a second, and letters settle slowly.
  const swapEvery = 120;                     // ms between character changes
  const perLetter = 90;                      // ms between each letter settling
  const settleAfter = 700;                   // ms each letter scrambles before settling
  const start = performance.now();
  let lastSwap = -Infinity;

  (function frame() {
    if (run !== scrambleRun) return;         // canceled: stopScramble has already put the text back
    const now = performance.now();
    const swap = now - lastSwap >= swapEvery;
    if (swap) lastSwap = now;
    let done = true;
    spans.forEach((s, i) => {
      if (text[i] === ' ') return;
      if (now >= start + i * perLetter + settleAfter) {
        s.textContent = text[i];
        s.classList.remove('is-scrambling');
      } else {
        done = false;
        if (swap) {
          s.textContent = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
          s.classList.add('is-scrambling');
        }
      }
    });
    show();                                  // only now, with scrambled letters in place
    if (done) {
      el.textContent = text;                 // back to plain text: exactly the layout it was measured in
      el.classList.remove('is-scrambled');
    } else requestAnimationFrame(frame);
  })();
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// The eyebrow decodes first, then the name.
async function playScramble(hideName = false) {
  stopScramble();
  const run = scrambleRun;
  const [eyebrow, name] = flyer.querySelectorAll('[data-scramble]');
  if (hideName) [name, name.nextElementSibling].forEach((el) => { el.style.visibility = 'hidden'; });
  scramble(eyebrow, run);
  await wait(400);
  if (run === scrambleRun) scramble(name, run);
}

// When the page opens: the wave starts alone, then the name decodes over it.
async function openingScramble() {
  if (reduceMotion || (location.hash && location.hash !== '#top')) return;
  const run = scrambleRun;
  scrambleParts.forEach((el) => { el.style.visibility = 'hidden'; });
  await Promise.all([wait(TRACE_TIME * 0.35), Promise.race([document.fonts.ready, wait(1500)])]);
  if (run !== scrambleRun) return;           // the language or Motion was switched meanwhile
  if (scrollY > innerHeight / 2) stopScramble();   // already scrolled past: just show the name
  else playScramble(true);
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
  const wasStill = reduceMotion;
  reduceMotion = syncMotion();
  if (reduceMotion === wasStill) return;
  startWaves(false);
  stopScramble();
  if (reduceMotion) {
    // Partway down the intro, the name goes back to its resting place. A quick fade
    // softens that without moving anything.
    const p = geo ? glideProgress() : 0;
    if (p > 0 && p < 1) [still, flyer].forEach((el) => el.animate({ opacity: [0, 1] }, 250));
    blend = null;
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
    // The name eases to its place in the glide from whichever resting place is nearer:
    // the middle of the intro or the About heading. At the top it's already there.
    const p = glideProgress();
    blend = p > 0 && p < 1 ? { from: p < 0.5 ? 0 : 1, start: performance.now() } : null;
    placeFlyer();
    bindFlyerListeners();
    if (p < 0.05) playScramble();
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

  stopScramble();                            // a scramble in progress would still be in the old language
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
openingScramble();
root.classList.add('flyer-ready');
document.fonts.ready.then(refreshLayout);
