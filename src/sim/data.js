// 2027 season: entries, race numbers, engines. Colours are close to each team's 2026 livery; no logos are used.
// perf: small car differences used only when "Equal cars" is off (order follows the 2026 constructors' table as far as known).
export const TEAMS = [
  { id: 'mercedes', name: 'Mercedes', car: 'Mercedes', engine: 'Mercedes', base: '#b9c1c6', second: '#0d1114', accent: '#00d7b6', ink: '#0d1114', halo: '#0d1114', perf: 1.0, drivers: [{ n: 12, name: 'Kimi Antonelli', code: 'ANT', skill: .995, helmet: ['#f2f4f5', '#1f7be0', '#e3202c'] }, { n: 63, name: 'George Russell', code: 'RUS', skill: .99, helmet: ['#163b8f', '#e8e8ec', '#d31f2d'] }] },
  { id: 'ferrari', name: 'Ferrari', car: 'SF-27', engine: 'Ferrari', base: '#d0061a', second: '#f4f2ee', accent: '#ffe11a', ink: '#ffffff', halo: '#d0061a', perf: .996, drivers: [{ n: 16, name: 'Charles Leclerc', code: 'LEC', skill: .992, helmet: ['#f3f3f3', '#d40c1d', '#16161a'] }, { n: 44, name: 'Lewis Hamilton', code: 'HAM', skill: .99, helmet: ['#f7d417', '#7a2bbf', '#121212'] }] },
  { id: 'redbull', name: 'Red Bull', car: 'Red Bull', engine: 'Red Bull Ford', base: '#12264f', second: '#0b1836', accent: '#f0c01c', ink: '#ffffff', halo: '#0b1836', perf: .994, drivers: [{ n: 3, name: 'Max Verstappen', code: 'VER', skill: 1, helmet: ['#f4f4f4', '#d2232a', '#f0b71c'] }, { n: 6, name: 'Isack Hadjar', code: 'HAD', skill: .98, helmet: ['#1d2b6b', '#e8452c', '#ffffff'] }] },
  { id: 'mclaren', name: 'McLaren', car: 'MCL41', engine: 'Mercedes', base: '#ff7a00', second: '#15171a', accent: '#35c6ff', ink: '#15171a', halo: '#15171a', perf: .994, drivers: [{ n: 4, name: 'Lando Norris', code: 'NOR', skill: .993, helmet: ['#d7f205', '#1b1f2a', '#ff7a00'] }, { n: 81, name: 'Oscar Piastri', code: 'PIA', skill: .991, helmet: ['#1f5fd6', '#f2f2f2', '#ff7a00'] }] },
  { id: 'alpine', name: 'Alpine', car: 'A527', engine: 'Mercedes', base: '#0b5fd0', second: '#0a1020', accent: '#ff7fc4', ink: '#ffffff', halo: '#0a1020', perf: .985, drivers: [{ n: 10, name: 'Pierre Gasly', code: 'GAS', skill: .982, helmet: ['#f5f5f5', '#1a55c9', '#e02b3a'] }, { n: 43, name: 'Franco Colapinto', code: 'COL', skill: .973, helmet: ['#77c4ef', '#ffffff', '#f4bb2c'] }] },
  { id: 'racingbulls', name: 'Racing Bulls', car: 'Racing Bulls', engine: 'Red Bull Ford', base: '#eef0f3', second: '#1b3fc4', accent: '#e2222f', ink: '#1b3fc4', halo: '#1b3fc4', perf: .984, drivers: [{ n: 30, name: 'Liam Lawson', code: 'LAW', skill: .977, helmet: ['#15161b', '#e6352b', '#f4f4f4'] }, { n: 41, name: 'Arvid Lindblad', code: 'LIN', skill: .976, helmet: ['#f1d233', '#2159b8', '#ffffff'] }] },
  { id: 'haas', name: 'Haas', car: 'Haas', engine: 'Ferrari', base: '#f0f1f2', second: '#17181a', accent: '#e3102a', ink: '#17181a', halo: '#17181a', perf: .982, drivers: [{ n: 87, name: 'Oliver Bearman', code: 'BEA', skill: .983, helmet: ['#15223f', '#f5c52a', '#e2273a'] }, { n: 50, name: 'Rafael Câmara', code: 'CAM', skill: .972, helmet: ['#1b9a4a', '#f7d417', '#ffffff'] }] },
  { id: 'williams', name: 'Williams', car: 'FW50', engine: 'Mercedes', base: '#0f47d8', second: '#08112c', accent: '#6fd0ff', ink: '#ffffff', halo: '#08112c', perf: .982, drivers: [{ n: 23, name: 'Alexander Albon', code: 'ALB', skill: .982, helmet: ['#f0f0f0', '#d92536', '#1c3fae'] }, { n: 55, name: 'Carlos Sainz', code: 'SAI', skill: .986, helmet: ['#e6222f', '#f4c522', '#16181d'] }] },
  { id: 'audi', name: 'Audi', car: 'Audi', engine: 'Audi', base: '#a9adb0', second: '#131416', accent: '#f23a14', ink: '#131416', halo: '#131416', perf: .981, drivers: [{ n: 27, name: 'Nico Hülkenberg', code: 'HUL', skill: .98, helmet: ['#19191c', '#dcdcdc', '#3bd16f'] }, { n: 5, name: 'Gabriel Bortoleto', code: 'BOR', skill: .977, helmet: ['#f7d417', '#139447', '#1c4fc4'] }] },
  { id: 'aston', name: 'Aston Martin', car: 'AMR27', engine: 'Honda', base: '#04594c', second: '#072a25', accent: '#cbe000', ink: '#ffffff', halo: '#072a25', perf: .976, drivers: [{ n: 14, name: 'Fernando Alonso', code: 'ALO', skill: .99, helmet: ['#2fa5e6', '#f5d327', '#d4232f'] }, { n: 18, name: 'Lance Stroll', code: 'STR', skill: .97, helmet: ['#e9e9e9', '#c41e2c', '#0a5f52'] }] },
  { id: 'cadillac', name: 'Cadillac', car: 'Cadillac', engine: 'Ferrari', base: '#16171a', second: '#e9eaec', accent: '#c9a45b', ink: '#ffffff', halo: '#16171a', perf: .972, drivers: [{ n: 11, name: 'Sergio Pérez', code: 'PER', skill: .977, helmet: ['#f2f2f2', '#169048', '#d5212d'] }, { n: 77, name: 'Valtteri Bottas', code: 'BOT', skill: .978, helmet: ['#1f63d2', '#ffffff', '#111317'] }] },
];
export const GRID = TEAMS.flatMap((t, ti) => t.drivers.map((d, di) => ({ ...d, team: t, ti, di, key: ti * 2 + di })));
/** a team colour for thin stripes on dark panels: navy, black and deep green are lifted until they show */
export const bright = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); for (let q = 0; q < 12 && c[0] * .3 + c[1] * .59 + c[2] * .11 < 84; q++) for (let i = 0; i < 3; i++) c[i] = Math.min(255, c[i] * 1.16 + 7); return '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''); };
export const COMPOUNDS = {
  soft: { name: 'Soft', color: '#e4002b', mu: 1.035, wear: 1.7, lo: 82, hi: 112 },
  medium: { name: 'Medium', color: '#ffd100', mu: 1.0, wear: 1, lo: 88, hi: 120 },
  hard: { name: 'Hard', color: '#f4f4f4', mu: .972, wear: .62, lo: 95, hi: 130 },
  inter: { name: 'Intermediate', color: '#39b54a', mu: .9, wear: 1.5, lo: 55, hi: 95, wet: 1 },
  wet: { name: 'Full wet', color: '#0072ce', mu: .84, wear: 1.3, lo: 45, hi: 85, wet: 2 },
};
// [key, label, min, max, step, default, unit, what it does]
export const SETUP_FIELDS = [
  ['Aerodynamics', [
    ['frontWing', 'Front wing angle', 0, 20, 1, 10, '', 'More gives a sharper front end and adds drag. Too much makes the rear nervous in fast corners.'],
    ['rearWing', 'Rear wing angle', 0, 20, 1, 9, '', 'More gives rear grip at speed and costs top speed on Kemmel.'],
    ['rideF', 'Front ride height', 18, 40, 1, 26, 'mm', 'Lower feeds the floor and adds downforce, until it touches the road at Eau Rouge.'],
    ['rideR', 'Rear ride height', 32, 70, 1, 48, 'mm', 'Higher rake moves the balance forward and adds drag.'],
  ]],
  ['Suspension', [
    ['springF', 'Front springs', 140, 320, 10, 220, 'N/mm', 'Stiffer holds the floor steady and reacts faster. Softer rides kerbs.'],
    ['springR', 'Rear springs', 110, 280, 10, 180, 'N/mm', 'Softer helps traction out of La Source and the Bus Stop.'],
    ['arbF', 'Front anti-roll bar', 0, 10, 1, 5, '', 'Stiffer gives more understeer.'],
    ['arbR', 'Rear anti-roll bar', 0, 10, 1, 4, '', 'Stiffer gives more rotation, and less traction.'],
    ['camberF', 'Front camber', -4, -1, .1, -2.9, '°', 'More helps long corners, and hurts braking and the inner shoulder.'],
    ['camberR', 'Rear camber', -2.5, -.3, .1, -1.3, '°', 'Less helps traction.'],
    ['toeR', 'Rear toe-in', 0, .5, .05, .15, '°', 'More calms the rear and scrubs speed.'],
  ]],
  ['Brakes and differential', [
    ['brakeBias', 'Brake balance', 50, 64, .5, 56.5, '% front', 'Forward is stable and can lock the fronts. Rearward turns in better and can spin you.'],
    ['brakeForce', 'Brake pressure', 80, 100, 1, 96, '%', 'Less is harder to lock.'],
    ['diffOn', 'Differential on power', 10, 100, 5, 55, '%', 'More locks the rear tyres together: traction, and sudden slides.'],
    ['diffOff', 'Differential off power', 10, 100, 5, 50, '%', 'More is stable on turn-in. Less rotates.'],
  ]],
  ['Tyres and gearing', [
    ['pressF', 'Front tyre pressure', 22, 29, .2, 25.4, 'psi', 'Higher warms the middle and responds fast. Lower gives a bigger footprint and more heat.'],
    ['pressR', 'Rear tyre pressure', 19, 26, .2, 22.4, 'psi', 'Lower helps traction and runs hotter.'],
    ['final', 'Top gear speed', 325, 370, 5, 350, 'km/h', 'Shorter accelerates harder and hits the limiter in a tow.'],
  ]],
];
export const DEFAULT_SETUP = Object.fromEntries(SETUP_FIELDS.flatMap(g => g[1].map(f => [f[0], f[5]])));
export function cleanSetup(s) { const o = { ...DEFAULT_SETUP }; for (const [, fs] of SETUP_FIELDS) for (const f of fs) { const v = Number(s?.[f[0]]); if (Number.isFinite(v)) o[f[0]] = Math.min(f[3], Math.max(f[2], v)); } return o; }
export const PRESETS = {
  'Balanced': {},
  'Top speed': { frontWing: 6, rearWing: 4, final: 360, rideR: 45 },
  'More grip': { frontWing: 14, rearWing: 14, final: 340, rideF: 24, rideR: 50 },
  'Easy to drive': { frontWing: 8, rearWing: 12, arbF: 7, arbR: 2, brakeBias: 58.5, brakeForce: 90, diffOn: 35, diffOff: 65, toeR: .3, springR: 150 },
};
