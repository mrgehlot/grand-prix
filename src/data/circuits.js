// Every circuit in the game. The big files with the road, the hills and the trees are only loaded for the one being raced on.
import spa from './spa.json' with { type: 'json' }; import { Track } from '../sim/track.js';
/** km, corners and rise (metres from the lowest to the highest point) are for the menus. pole: seconds, for the starting order */
export const CIRCUITS = {
  spa: { name: 'Spa-Francorchamps', gp: 'Belgian Grand Prix', land: 'Belgium', km: 7.004, corners: 19, rise: 102, pole: 104.4, line: 'Seven fast kilometres through the forest' },
  monaco: { name: 'Monaco', gp: 'Monaco Grand Prix', land: 'Monaco', km: 3.337, corners: 19, rise: 42, pole: 71, line: 'Walls all the way round, and a tunnel by the sea' },
  monza: { name: 'Monza', gp: 'Italian Grand Prix', land: 'Italy', km: 5.793, corners: 11, rise: 13, pole: 80, line: 'The fastest lap there is, through a royal park' },
  silverstone: { name: 'Silverstone', gp: 'British Grand Prix', land: 'Great Britain', km: 5.891, corners: 18, rise: 11, pole: 87, line: 'Wide, windy and very fast through Becketts' },
  suzuka: { name: 'Suzuka', gp: 'Japanese Grand Prix', land: 'Japan', km: 5.807, corners: 18, rise: 40, pole: 88, line: 'A figure of eight that crosses over itself' },
  interlagos: { name: 'Interlagos', gp: 'São Paulo Grand Prix', land: 'Brazil', km: 4.309, corners: 15, rise: 43, pole: 70, line: 'A steep bowl in the middle of a huge city' },
};
export const DEFAULT = 'spa', isCircuit = id => Object.hasOwn(CIRCUITS, id);
const files = { monaco: () => import('./monaco.json', { with: { type: 'json' } }), monza: () => import('./monza.json', { with: { type: 'json' } }), silverstone: () => import('./silverstone.json', { with: { type: 'json' } }), suzuka: () => import('./suzuka.json', { with: { type: 'json' } }), interlagos: () => import('./interlagos.json', { with: { type: 'json' } }) }, ready = new Map([['spa', new Track(spa)]]), coming = new Map();
/** the circuit, if it is here already */
export const have = id => ready.get(id);
/** brings a circuit in, once */
export function bring(id) { if (!isCircuit(id)) id = DEFAULT; if (ready.has(id)) return Promise.resolve(ready.get(id)); if (!coming.has(id)) coming.set(id, files[id]().then(m => { const t = new Track(m.default); ready.set(id, t); coming.delete(id); return t; }, e => { coming.delete(id); throw e; })); return coming.get(id); }
