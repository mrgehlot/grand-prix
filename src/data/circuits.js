// Every circuit in the game. The big files with the road, the hills and the trees are only loaded for the one being raced on.
import spa from './spa.json' with { type: 'json' }; import { Track } from '../sim/track.js';
/** km, corners and rise (metres from the lowest to the highest point) are for the menus. pole: seconds, for the starting order */
export const CIRCUITS = {
  spa: { name: 'Spa-Francorchamps', gp: 'Belgian Grand Prix', land: 'Belgium', km: 7.004, corners: 19, rise: 102, pole: 104.4, line: 'Seven fast kilometres through the forest' },
};
export const DEFAULT = 'spa', isCircuit = id => Object.hasOwn(CIRCUITS, id);
const files = {}, ready = new Map([['spa', new Track(spa)]]), coming = new Map();
/** the circuit, if it is here already */
export const have = id => ready.get(id);
/** brings a circuit in, once */
export function bring(id) { if (!isCircuit(id)) id = DEFAULT; if (ready.has(id)) return Promise.resolve(ready.get(id)); if (!coming.has(id)) coming.set(id, files[id]().then(m => { const t = new Track(m.default); ready.set(id, t); coming.delete(id); return t; }, e => { coming.delete(id); throw e; })); return coming.get(id); }
