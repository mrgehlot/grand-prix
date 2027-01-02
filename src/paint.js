// Your own car colours: four colours and a finish. Everyone in the race gets the same car to look at.
export const FINISH = ['gloss', 'satin', 'matte', 'chrome'], READY = [['White heat', '#e9ecee', '#16181b', '#e0252e', '#f2f4f5'], ['Ardennes', '#0e6b57', '#0a1f1b', '#f0c93a', '#f0c93a'], ['Marshal', '#f2a900', '#15171a', '#f4f4f4', '#15171a'], ['After dark', '#5b2a86', '#140a1f', '#35d0c0', '#35d0c0']], ZONES = ['Body', 'Base', 'Stripe', 'Helmet'];
const hex = /^#[0-9a-f]{6}$/;
/** what arrives from another computer: [four colours, finish 0 to 3], or nothing for the team's own paint */
export const cleanPaint = p => Array.isArray(p) && p.length === 5 && p.slice(0, 4).every(c => typeof c === 'string' && hex.test(c)) && [0, 1, 2, 3].includes(p[4]) ? p : null;
/** S.paint: { k: 'team', a number of READY, or 'own', c: own colours, f: finish } */
export const coloursOf = (P, e) => P.k === 'team' ? [e.team.base, e.team.second, e.team.accent, e.helmet[0]] : P.k === 'own' ? P.c : READY[P.k].slice(1);
export const toSend = (P, e) => P.k === 'team' && !P.f ? null : [...coloursOf(P, e), P.f];
const light = c => { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); return r * .3 + g * .59 + b * .11; };
/** the driver's entry with these colours on the car */
export function painted(e, p) { if (!p) return e; const [a, b, c, h, f] = p, own = a !== e.team.base || b !== e.team.second || c !== e.team.accent; return { ...e, key: e.key + ':' + p.join(''), finish: FINISH[f], helmet: h === e.helmet[0] ? e.helmet : [h, light(h) > .5 ? '#16181b' : '#eef1ee', c], team: own ? { ...e.team, base: a, second: b, accent: c, halo: b, ink: light(a) > .55 ? '#0d1114' : '#ffffff' } : e.team }; }
