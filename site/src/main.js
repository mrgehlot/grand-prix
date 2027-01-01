// The page itself. The two 3D scenes load only when you come near them.
import { TEAMS } from '../../src/sim/data.js';
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)], root = document.documentElement, base = new URL('..', import.meta.url).href;
const ua = navigator.userAgent, touchMac = /Mac/.test(ua) && navigator.maxTouchPoints > 1, ios = /iPhone|iPad|iPod/.test(ua) || touchMac, android = /Android/.test(ua), phone = ios || android, os = phone ? 'phone' : /Win/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'mac' : '', small = phone || Math.min(innerWidth, innerHeight) < 600, still = matchMedia('(prefers-reduced-motion: reduce)').matches, thrifty = navigator.connection?.saveData;
const wait = ms => new Promise(f => setTimeout(f, ms)), watch = (el, f, margin = '0px') => new IntersectionObserver(l => f(l.at(-1).isIntersecting), { rootMargin: margin }).observe(el);
root.classList.add('js', phone ? 'is-phone' : 'no-phone');

// ---- top bar
{ const bar = $('.bar'); let y = scrollY; addEventListener('scroll', () => { const n = scrollY; if (Math.abs(n - y) < 6) return; bar.classList.toggle('away', n > y && n > 120); bar.classList.toggle('solid', n > innerHeight * .8); y = n; }, { passive: true }); }

// ---- the right download first
const main = $('[data-main]'), names = { mac: 'Mac', windows: 'Windows' };
if (os) $('#get-' + os).classList.add('mine');
if (names[os]) { const a = $('#get-' + os + ' .btn'); main.textContent = 'Download for ' + names[os]; main.href = a.href; main.addEventListener('click', () => setTimeout(() => $('#install').scrollIntoView(), 300)); } // the steps for the first start are down there
fetch(base + 'play/ready.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : 0).then(j => { if (!j?.ready) return; $('[data-phone=wait]').remove(); $('[data-phone=ready]').hidden = false; if (phone) { main.textContent = 'Play on this phone'; main.href = 'play/'; const g = $('[data-get]'); g.textContent = 'Play now'; g.href = 'play/'; } else { const a = document.createElement('a'); a.className = 'btn ghost'; a.href = 'play/'; a.textContent = 'Play in your browser'; main.after(a); } }).catch(() => {});
watch($('#install'), on => { if (!on || watch.done) return; watch.done = 1; fetch('https://api.github.com/repos/mrgehlot/grand-prix/releases/latest').then(r => r.ok ? r.json() : Promise.reject()).then(j => { for (const a of j.assets) for (const k of ['Mac', 'Windows']) if (a.name === `Grand-Prix-${k}.zip`) $(`[data-size=${k}]`).textContent = `Version ${j.tag_name.replace(/^v/, '')}, ${Math.round(a.size / 1e6)} MB zip`; }).catch(() => {}); }, '600px');

// ---- lights out, and the film starts
{ const hero = $('.hero'), film = $('.hero-film'), lamps = $$('.hero .lights i'), box = $('.hero .lights'), btn = $('.hero .pause'); let want = !still && !thrifty, seen = true;
  const run = () => want && seen && !document.hidden ? film.play().catch(() => {}) : film.pause(), label = () => { btn.classList.toggle('is', !want); btn.ariaLabel = want ? 'Pause the film' : 'Play the film'; };
  if (innerHeight > innerWidth) film.poster = 'assets/hero-tall.webp'; if (!thrifty) film.src = innerWidth * Math.min(devicePixelRatio, 2) > 1300 && !phone ? 'video/hero-900.mp4' : innerHeight > innerWidth ? 'video/hero-tall.mp4' : 'video/hero-540.mp4'; btn.hidden = !film.src; label(); btn.onclick = () => { want = !want; label(); run(); }; document.addEventListener('visibilitychange', run);
  const go = () => { hero.classList.remove('hold'); hero.classList.add('go'); for (const l of lamps) l.classList.remove('on'); box.classList.add('gone'); watch(hero, on => { seen = on; run(); }); };
  if (still || scrollY > 200) { box.hidden = true; go(); } else { hero.classList.add('hold'); (async () => { await wait(260); for (const l of lamps) { l.classList.add('on'); await wait(300); } await wait(420); go(); })(); } }

// ---- trailers
{ const film = $('#film'), play = $('.play'), tabs = $$('.reels button'), size = innerWidth * Math.min(devicePixelRatio, 2) > 1700 && !phone && !thrifty ? 'large' : 'small'; let now = 'trailer';
  const set = t => { now = t.dataset.film; tabs.forEach(b => b.ariaPressed = b === t); film.pause(); film.controls = false; film.poster = t.dataset.poster; film.src = `video/${now}-${size}.mp4`; film.ariaLabel = 'Trailer: ' + $('b', t).textContent.toLowerCase(); play.hidden = false; }, start = () => { play.hidden = true; film.controls = true; film.play().catch(() => {}); film.focus({ preventScroll: true }); };
  set(tabs[0]); play.onclick = start; for (const t of tabs) t.onclick = () => { if (t.dataset.film !== now) set(t); start(); }; film.onended = () => { if (document.fullscreenElement) document.exitFullscreen(); set(tabs[now === 'trailer' ? 1 : 0]); }; $('[data-watch]').addEventListener('click', start); watch($('.screen'), on => { if (!on && !document.fullscreenElement && !document.pictureInPictureElement) film.pause(); }); }

// ---- one drawing loop for whatever is on screen
const scenes = new Set(), tick = now => { for (const s of scenes) s(now); if (scenes.size) requestAnimationFrame(tick); }, active = (f, on) => { const idle = !scenes.size; on ? scenes.add(f) : scenes.delete(f); if (idle && scenes.size) requestAnimationFrame(tick); };
const lazy = (el, load) => { const o = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { o.disconnect(); load().catch(e => console.warn('3D is not available here', e)); } }, { rootMargin: small ? '900px' : '1600px' }); o.observe(el); };

// ---- the lap
{ const sec = $('.lap'), stops = $$('.stops article'), T = { c: $('[data-corner]'), m: $('[data-m]'), h: $('[data-h]') }, svg = $('.hud svg'), dot = $('circle', svg), trail = $('.t1', svg);
  lazy(sec, async () => { const { createLap } = await import('./lap.js'), lap = await createLap($('canvas', sec), base, { phone: small, still }); const d = lap.path(); $$('path', svg).forEach(p => p.setAttribute('d', d)); svg.setAttribute('viewBox', '-660 -1130 1400 2170'); let mid, p = null, o = []; const near = s => { let n = 'Start and finish'; if (s > 120) for (const [k, m] of lap.marks) if (s > m - 90) n = k; return n; };
    const measure = () => { lap.fit(); const top = sec.getBoundingClientRect().top; mid = stops.map(a => { const r = a.getBoundingClientRect(); return r.top - top + r.height / 2 - innerHeight / 2; }); mid[0] = Math.max(0, mid[0]); }; measure(); addEventListener('resize', measure);
    const draw = now => { const y = -sec.getBoundingClientRect().top, n = mid.length; let i = 0; while (i < n - 2 && y > mid[i + 1]) i++; const last = sec.offsetHeight - innerHeight, raw = y > mid[n - 1] ? n - 1 + Math.min(1, (y - mid[n - 1]) / Math.max(1, last - mid[n - 1])) : i + Math.min(1, Math.max(0, (y - mid[i]) / (mid[i + 1] - mid[i]))), goal = raw - 1; if (p === null || still || Math.abs(goal - p) > 2.5) { p = goal; lap.jump(); } else p += (goal - p) * .14;
      stops.forEach((a, k) => { const v = Math.max(0, Math.min(1, 1.9 - Math.abs(raw - k) * 4)).toFixed(2); if (o[k] !== v) a.style.setProperty('--o', o[k] = v); }); const s = lap.draw(p, now), q = lap.at(s.s); dot.setAttribute('cx', q.x); dot.setAttribute('cy', q.z); trail.style.strokeDasharray = `0 ${startAt} ${s.s / lap.len} 9`; if (startAt + s.s / lap.len > 1) trail.style.strokeDasharray = `${startAt + s.s / lap.len - 1} ${1 - s.s / lap.len} ${1 - startAt} 9`; T.c.textContent = near(s.s); T.m.textContent = Math.round(s.s / 10) * 10; T.h.textContent = Math.round(s.y); }; const startAt = lap.startAt;
    sec.classList.add('live'); watch(sec, on => active(draw, on)); }); }

// ---- the garage
{ const sec = $('.garage'), num = $('.num'), drivers = $('.drivers'), teams = $('.teams'); let car, team = TEAMS[1], who = 0; const entry = () => ({ ...team.drivers[who], team, ti: TEAMS.indexOf(team), di: who, key: TEAMS.indexOf(team) * 2 + who });
  const room = { mercedes: '#8f9a9e', racingbulls: '#2a50d8', haas: '#a3a7a9', audi: '#8a8f92', cadillac: '#2b2e33' }, ink = { mercedes: '#0c0e10', haas: '#0c0e10', audi: '#0c0e10', mclaren: '#0c0e10' };
  const show = () => { sec.style.setProperty('--room', room[team.id] || team.base); sec.style.setProperty('--ink', ink[team.id] || '#fff'); num.textContent = team.drivers[who].n; drivers.replaceChildren(Object.assign(document.createElement('p'), { textContent: team.name }), ...team.drivers.map((d, i) => { const b = document.createElement('button'); b.type = 'button'; b.ariaPressed = i === who; b.innerHTML = `<b>${d.n}</b>${d.name}`; b.onclick = () => { who = i; show(); drivers.querySelectorAll('button')[i].focus({ preventScroll: true }); }; return b; })); [...teams.children].forEach((b, i) => { b.ariaPressed = TEAMS[i] === team; }); car?.dress(entry()); };
  teams.append(...TEAMS.map(t => { const b = document.createElement('button'); b.type = 'button'; b.ariaLabel = b.title = t.name; b.style.cssText = `--a:${t.base};--b:${t.second};--c:${t.accent}`; b.onclick = () => { team = t; who = 0; show(); }; return b; })); show();
  lazy(sec, async () => { const { createGarage } = await import('./garage.js'); car = await createGarage($('canvas', sec), base, { phone: small, still, entry: entry() }); car.dress(entry()); addEventListener('resize', car.fit); watch(sec, on => active(car.draw, on)); }); }

// ---- how fast is your start
{ const pad = $('.pad'), out = $('.st-out'), lamps = $$('.pad i'); let state = 'idle', t0 = 0, run = 0, best = 0; try { best = +localStorage.getItem('gp-start') || 0; } catch {}
  const off = () => lamps.forEach(l => l.classList.remove('on')), say = t => { out.textContent = t; };
  const go = async () => { const me = ++run; state = 'lights'; off(); say('Wait for it'); for (const l of lamps) { await wait(650); if (me !== run) return; l.classList.add('on'); } await wait(700 + Math.random() * 2300); if (me !== run) return; requestAnimationFrame(t => { off(); state = 'go'; t0 = t; }); };
  const hit = e => { if (state === 'idle') return go(); if (state === 'lights') { run++; state = 'idle'; off(); return say('Jump start. Press to try again'); } const s = Math.max(0, (e.timeStamp - t0) / 1000); state = 'idle'; const new1 = !best || s < best; if (new1) { best = s; try { localStorage.setItem('gp-start', s); } catch {} } say(`${s.toFixed(3)} seconds${new1 ? ', your best' : `, best ${best.toFixed(3)}`}`); };
  pad.addEventListener('pointerdown', e => { if (e.button === 0) hit(e); }); pad.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); hit(e); } }); pad.addEventListener('click', e => { if (e.detail === 0 && !e.pointerType) hit(e); }); watch(pad, on => { if (!on && state !== 'idle') { run++; state = 'idle'; off(); say('Press to begin'); } }); }
