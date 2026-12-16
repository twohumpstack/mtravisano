// mtravisano.io
// 1. Theme toggle   2. Nav highlighting   3. Background wave   4. Text scramble
// 5. Intro: the name glides from the middle of the screen into the About heading
// 6. "View" cursor  7. Counting numbers   8. The closing line   9. Reduce Motion changes
// 10. Skills ticker pause button

const root = document.documentElement;
const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion = reduceMotionQuery.matches;

/* ---------- 1. Theme toggle ---------- */
const toggle = document.querySelector('.theme-toggle');
const prefersLight = window.matchMedia('(prefers-color-scheme: light)');

// Which theme is showing right now: a saved choice, or else the device setting.
function currentTheme() {
  return root.dataset.theme || (prefersLight.matches ? 'light' : 'dark');
}

// The button's label says what pressing it will do, for screen readers.
function updateToggleLabel() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  toggle.setAttribute('aria-label', `Switch to ${next} mode`);
}

toggle.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked: still switches */ }
  updateToggleLabel();
});
prefersLight.addEventListener('change', updateToggleLabel);
updateToggleLabel();

/* ---------- 2. Nav: highlight the section on screen ---------- */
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

/* ---------- 3. Background wave ----------
   Three sine waves on a canvas fixed behind the page. They trace in from the
   left when the page opens, then keep rippling for as long as it's open. */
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
// In reduced motion the loop isn't running, so redraw the still wave right away.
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

sizeCanvas();
readWaveColor();
startWaves(true);
new MutationObserver(readWaveColor).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
prefersLight.addEventListener('change', readWaveColor);
addEventListener('resize', () => {
  sizeCanvas();
  if (reduceMotion) drawWaves(0, 1);
});

/* ---------- 4. Text scramble ----------
   Each letter cycles through random characters, then settles on the real one,
   left to right. Screen readers get a hidden plain copy instead.
   Returns a promise that resolves when the last letter has settled. */
// Half-width katakana (ｱｲｳ), which are about as wide as Latin letters, plus a few symbols.
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ#%&*+=<>/';

function scramble(el) {
  return new Promise((resolve) => {
    const text = el.textContent.trim();
    el.textContent = text;

    // Measure where each real letter sits, kerning and letter-spacing included,
    // with the intro's enlarging switched off for a moment (nothing is drawn meanwhile).
    const box = el.closest('.flyer');
    const savedTransform = box ? box.style.transform : '';
    if (box) box.style.transform = 'none';
    const range = document.createRange();
    const widths = [...text].map((c, i) => {
      range.setStart(el.firstChild, i);
      range.setEnd(el.firstChild, i + 1);
      const r = range.getBoundingClientRect();
      if (i === text.length - 1) return r.width;
      range.setStart(el.firstChild, i + 1);
      range.setEnd(el.firstChild, i + 2);
      const diff = range.getBoundingClientRect().left - r.left;   // distance to the next letter
      return diff > 0 ? diff : r.width;
    });

    el.innerHTML = `<span class="visually-hidden">${text}</span>` +
      [...text].map((c) => `<span class="ch" aria-hidden="true">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    const spans = [...el.querySelectorAll('.ch')];
    // Lock each letter's box to the real letter's exact width and height, so the
    // random glyphs can't shift the line sideways or push it down.
    const height = spans[0].getBoundingClientRect().height;
    spans.forEach((s, i) => { s.style.width = `${widths[i]}px`; s.style.height = `${height}px`; });
    if (box) box.style.transform = savedTransform;

    // Gentle timing: glyphs change about 8 times a second instead of every frame
    // (fast flicker is what makes scrambles feel queasy), and letters settle slowly.
    const swapEvery = 120;                   // ms between glyph changes
    const perLetter = 90;                    // ms between each letter settling
    const settleAfter = 700;                 // ms each letter scrambles before settling
    const start = performance.now();
    let lastSwap = -Infinity;

    (function frame(now) {
      if (reduceMotion) {
        el.style.visibility = '';
        if (el.nextElementSibling?.classList.contains('caret')) el.nextElementSibling.style.visibility = '';
        el.textContent = text;
        resolve();
        return;
      }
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
      // Only now, with scrambled glyphs in place, does the text become visible.
      el.style.visibility = 'visible';
      if (el.nextElementSibling?.classList.contains('caret')) el.nextElementSibling.style.visibility = 'visible';
      if (done) {
        el.textContent = text;                 // back to the plain text: exactly the layout it was measured in
        resolve();
      } else requestAnimationFrame(frame);
    })(start);
  });
}

/* ---------- 5. Intro ----------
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

function unlockScroll() { root.classList.remove('is-intro'); }
// Clicking a nav link during the intro shouldn't feel stuck.
addEventListener('hashchange', unlockScroll);
navLinks.forEach((link) => link.addEventListener('click', unlockScroll));

addEventListener('resize', () => {
  if (reduceMotion) fitStill();
  else if (flyerBound) { measure(); placeFlyer(); }
});

async function runIntro() {
  if (reduceMotion) {                         // no glide: the CSS shows a still copy instead, the heading stays put
    root.classList.add('flyer-ready');
    fitStill();
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
    if (reduceMotion) fitStill();             // again, now in the real fonts
    return;
  }

  const deepLink = location.hash && location.hash !== '#top';
  if (!deepLink) {
    history.scrollRestoration = 'manual';     // always start at the top, not where you left off
    scrollTo(0, 0);
    root.classList.add('is-intro');           // no scrolling until the name has decoded
    setTimeout(unlockScroll, 8000);           // safety net: never stay locked
  }

  // At first the screen shows only the wave: the eyebrow, name and cursor stay
  // invisible until each one's scramble begins.
  const scrambled = document.querySelectorAll('.flyer [data-scramble], .flyer .caret');
  if (!deepLink) scrambled.forEach((el) => { el.style.visibility = 'hidden'; });

  // Measure in the real fonts, but don't wait forever for them.
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  if (reduceMotion) return;
  measure();
  placeFlyer();
  root.classList.add('flyer-ready');
  bindFlyerListeners();

  if (deepLink) return;                       // arriving at #projects etc.: skip the show

  // Partway through the wave's trace, the eyebrow and then the name decode.
  await new Promise((r) => setTimeout(r, TRACE_TIME * 0.35));
  if (reduceMotion) return;
  const [eyebrow, name] = document.querySelectorAll('.flyer [data-scramble]');
  const first = scramble(eyebrow);
  await new Promise((r) => setTimeout(r, 400));
  if (reduceMotion) return;
  await Promise.all([first, scramble(name)]);
  unlockScroll();
  if (!reduceMotion) {
    measure();                                // re-check, in case anything shifted
    placeFlyer();
  }
}
runIntro();

/* ---------- 6. "View" cursor over project images (mouse only) ---------- */
const cursor = document.querySelector('.cursor');
const cursorText = cursor.querySelector('.cursor__text');

// With reduced motion it still works; it just appears and moves without animating.
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  root.classList.add('has-cursor');
  addEventListener('pointermove', (event) => {
    cursor.style.setProperty('--cx', `${event.clientX}px`);
    cursor.style.setProperty('--cy', `${event.clientY}px`);
  });
  document.querySelectorAll('.project__media').forEach((media) => {
    media.addEventListener('pointerenter', () => {
      cursorText.textContent = media.dataset.cursor || 'View';
      cursor.classList.add('is-visible');
    });
    media.addEventListener('pointerleave', () => cursor.classList.remove('is-visible'));
  });
}

/* ---------- 7. Numbers that count up ---------- */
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

/* ---------- 8. The closing line ---------- */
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

/* ---------- 9. React if Reduce Motion is toggled while the page is open ---------- */
reduceMotionQuery.addEventListener('change', () => {
  reduceMotion = reduceMotionQuery.matches;
  startWaves(false);
  if (reduceMotion) {
    unlockScroll();
    root.classList.add('flyer-ready');
    flyer.style.transform = '';
    flyer.style.removeProperty('--p');
    flyer.classList.remove('is-moving');
    intro.style.removeProperty('--p');
    document.querySelectorAll('.flyer [data-scramble], .flyer .caret').forEach((el) => {
      el.style.visibility = '';
    });
    fitStill();
    if (countObserver) countObserver.disconnect();
    counters.forEach((el) => { el.textContent = el.dataset.count; });
    endLine.classList.add('is-drawn');
  } else {
    measure();
    placeFlyer();
    bindFlyerListeners();
  }
});

/* ---------- 10. Skills ticker pause button ----------
   The label stays "Pause the skills ticker"; aria-pressed="true" tells screen
   readers it's paused, and the icon swaps to a play triangle. */
const ticker = document.querySelector('.ticker');
const tickerToggle = document.querySelector('.ticker-toggle');
tickerToggle.setAttribute('aria-pressed', 'false');
tickerToggle.addEventListener('click', () => {
  const paused = ticker.classList.toggle('is-paused');
  tickerToggle.setAttribute('aria-pressed', String(paused));
});
