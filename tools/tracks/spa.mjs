// What Spa has that the map data does not say: where people stand, which corners have boards, and the pit lane. Adds it to src/data/spa.json.
import fs from 'node:fs'; import { Track } from '../../src/sim/track.js'; import { lane } from './pit.mjs';
const F = new URL('../../src/data/spa.json', import.meta.url), d = JSON.parse(fs.readFileSync(F)), t = new Track(d);
Object.assign(d, { id: 'spa', sectors: [2290, 5060] /* after Les Combes, before Blanchimont */,
  // [metres, side: 1 is left, length]
  stands: [[560, -1, 70], [1010, 1, 90], [2060, 1, 60], [3520, -1, 110], [6290, -1, 70], [6700, 1, 120], [6560, 1, 60]],
  // [from metres, to metres, side]
  banks: [[230, 900, 1], [420, 800, -1], [980, 1500, -1], [1120, 1400, 1], [2000, 2330, -1], [2560, 2800, 1], [3330, 3900, 1], [3600, 3900, -1], [4480, 4700, 1], [5650, 5950, 1], [6180, 6560, 1], [6350, 6640, -1]],
  boards: [[7, 1], [2030, 1], [2640, 1], [3430, -1], [4130, 1], [4545, 1], [6338, 1]], towers: [[40, -1], [700, 1], [1250, -1], [2290, 1], [2950, -1], [3700, -1], [4620, -1], [5800, -1], [6420, 1]],
  crowd: [0, 260, 1130, 2130, 3600, 6420, 6900, 7004] /* where the crowd is loudest, in metres of the lap */, woods: [[1500, 6200]] });
// The map's pit lane runs through the garages' forecourt; the lane itself is the long straight part, with its way in and its way out.
const pt = d.pit.map(([x, z]) => [x, z]); d.pitlane = lane(t, pt, { side: -1, box: -1, limit: 80, teams: 11 });
fs.writeFileSync(F, JSON.stringify(d)); const P = d.pitlane; console.log({ path: P.path.length * 5, sIn: P.sIn, sOut: P.sOut, boxes: P.boxes });
