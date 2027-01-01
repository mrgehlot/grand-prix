// Everything the commentator and the race engineer can say. tools/voice.py turns these into public/voice/*.mp3.
// {N} is a driver's surname and {F} the full name: those lines are recorded once for each of the 22 drivers.
const num = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty', 'twenty one', 'twenty two'];
/** how the voice should say names that are not spelled the way they sound */
export const SAY = { LEC: ['Leclair', 'Charles Leclair'], HAD: ['Hadjar', 'Isack Hadjar'], HUL: ['Hulkenberg', 'Nico Hulkenberg'], CAM: ['Camara', 'Rafael Camara'], PER: ['Perez', 'Sergio Perez'], BOR: ['Bortoletto', 'Gabriel Bortoletto'] };
export const DRIVER = {
  pole: ['{F} starts from pole position.', 'On pole position today, {F}.'],
  launch: ['What a launch from {N}!', 'Brilliant start from {N}, straight past the cars ahead!'],
  bog: ['Poor start from {N}, and places are being lost already.'],
  lead: ['{N} takes the lead of the Belgian Grand Prix!', '{N} is through, and we have a new leader!', 'And that is the lead for {N}! What a move!'],
  pass: ['{N} makes the move, and it sticks.', 'Up another place goes {N}.', 'Lovely overtake from {N}. Clean, and very brave.', '{N} is through! Superb racing.'],
  lost: ['{N} loses a place there.', 'And {N} drops back one position.'],
  podium: ['{N} moves into the top three. That is a podium place.'],
  hunt: ['{N} is right behind the car ahead, looking for a way past.', 'Less than a second now for {N}. Overtake is available.', '{N} is closing in, lap by lap.'],
  off: ['{N} is off the road! That will cost a lot of time.', 'Oh, {N} runs wide, and onto the grass!'],
  spin: ['{N} has spun! The car is facing the wrong way!'],
  hit: ['Contact! {N} has hit something there.', 'Oh, that is a big bump for {N}. There could be damage.'],
  wing: ['There is damage to the front wing of {N}. That will hurt in the fast corners.'],
  fast: ['Fastest lap of the race goes to {N}.', 'That is a stunning lap from {N}. The fastest of anyone today.'],
  ahead: ['{N} leads, and is controlling this race beautifully.', 'Out in front, {N} is managing the gap.'],
  win: ['{F} wins the Belgian Grand Prix! What a drive!', 'The chequered flag is out, and {F} is the winner at Spa!'],
  close: ['{N} wins it, by almost nothing! What a finish!'],
  home: ['{N} brings the car home.'],
  eover: ['You are close enough to {N}. Use overtake.'], edef: ['{N} is right behind you. Defend.'],
};
export const COMMENT = {
  hello: ['Welcome to Spa-Francorchamps, and the Belgian Grand Prix.', 'Hello, and welcome to the forest of the Ardennes. This is Spa, and it is race day.', 'This is the one every driver looks forward to. Welcome to the Belgian Grand Prix.'],
  dry: ['The sun is out, and the track is dry. Conditions are perfect.', 'Dry and clear today, so there are no excuses.'],
  overcast: ['There is a lot of cloud over the hills, but it is dry for now.', 'Grey skies above us, and a cool track. Tyre warm up will matter.'],
  wet: ['And it is raining. Grip will be very hard to find today.', 'The rain is falling at Spa, and the spray is going to be terrible. Good luck to everyone.'],
  grid: ['The cars are on the grid. Watch the lights.', 'Engines are up. Here we go.'],
  go: ['The lights are out, and the Belgian Grand Prix is under way!', 'Go, go, go! They are racing at Spa!', 'Lights out, and it is a drag race down to La Source!'],
  source: ['Into La Source they go, and everyone is trying to fit through one corner!', 'La Source, the tightest corner on the lap. Be patient, and get the power down.'],
  rouge: ['Down the hill, and into Eau Rouge!', 'Up through Eau Rouge and Raidillon, flat out, and blind over the top. There is nothing like it.', 'The steep climb at Raidillon. It takes real nerve to keep the foot down here.'],
  kemmel: ['Out onto the Kemmel straight. This is the place to overtake.', 'Full throttle along Kemmel. The cars are well over three hundred here.'],
  combes: ['Hard on the brakes for Les Combes.', 'Les Combes, right, then left. Late braking wins places here.'],
  brux: ['Downhill through Bruxelles, the long right hander. The front tyres are working hard.'],
  gauche: ['The double left at Pouhon. So fast, and so long. You need complete trust in the car.', 'Pouhon, one of the great corners in racing.'],
  stavelot: ['From here it is flat out, nearly all the way home.'],
  blanch: ['Blanchimont! Over three hundred, with the barriers very close.', 'Flat through Blanchimont. Just hold your breath.'],
  chicane: ['The last chicane. One more big stop.', 'Heavy braking for the final chicane. So many races have been decided here.'],
  fact: ['Just over seven kilometres around. This is the longest lap of the season.', 'The weather here can change in minutes. It can be raining at one end of the lap, and dry at the other.', 'There is so much height on this circuit. You only understand it when you stand at the bottom of Raidillon.', 'Nineteen corners, and every one of them matters.', 'Managing the battery is half the race here. Spend it on Kemmel, and there is nothing left for the climb home.', 'In these cars the wings open on the straights. Watch the rear flap drop as the speed builds.'],
  calm: ['The field is settling into a rhythm now.', 'The gaps are small. One mistake changes everything.', 'Everyone is looking after their tyres for now.'],
  battle: ['These two are side by side!', 'There is nothing between them!', 'This is a proper fight. Neither one wants to give way.'],
  rain: ['Look at that spray. The drivers behind can hardly see a thing.', 'The racing line is shining now. Any touch of white paint, and the car will slide.'],
  half: ['We have reached half distance.'], last: ['This is it, the final lap of the Belgian Grand Prix!', 'One lap to go. Everything left in the car, use it now.'],
  end: ['What a race that was. Thank you for joining us at Spa.', 'And that is how it finishes here in Belgium. What a day.'],
};
const per = (f, a, b) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, i) => [a + i, f(a + i)]));
const tenth = n => `${num[n / 10 | 0]} point ${num[n % 10]}`;
export const ENGINEER = {
  epole: ['You are on pole. Clean start, and it is yours to control.'], estart: ['Radio check, loud and clear. Look after the tyres into La Source.', 'All systems look good. Have a clean first lap.'],
  ego: ['Good start. Now find your rhythm.'], elead: ['You are leading the race. Keep it tidy.'], elast: ['Last lap, last lap.'], ebest: ['That was your best lap so far. Keep it up.'],
  eyellow: ['Yellow flag, yellow flag. Slow car ahead.'], ewing: ['We have front wing damage. Expect the car to turn in less.'], eflat: ['You have a flat spot on that tyre. You will feel the vibration.'],
  ehot: ['The tyres are overheating. Ease off in the fast corners.', 'Tyre temperatures are high. Smooth hands, please.'], ecold: ['The tyres are still cold. Take care for a few corners.'], eworn: ['The tyres are nearly finished. Be gentle with them.'],
  ebat: ['The battery is empty. Save some energy.', 'Battery is low. Lift a little before the corners.'], efull: ['The battery is full. You can attack now.'], efuel: ['Fuel is tight. Lift and coast into the braking zones.'],
  ebrake: ['The brakes are very hot. Brake a little earlier.'], elimits: ['Watch the track limits. That lap will not count.'], eclear: ['Clear behind you. Concentrate on your own lap.'],
  eway: ['You are facing the wrong way. Turn it round.'], eup: ['Great move. Now go and get the next one.', 'Well done. That is one more place.'], edown: ['We lost one there. Heads down, we can get it back.'], eok: ['Are you okay? The car looks fine from here. Keep going.'],
  ewin: ['Yes! You have won the Belgian Grand Prix! What a drive!'], epod: ['That is a podium! Brilliant job. We are so proud of you.'], efin: ['That is the chequered flag. Good effort, bring it home.'],
  ep: per(n => `You are P ${num[n]}.`, 1, 22), eleft: per(n => n === 1 ? 'One lap to go.' : `${num[n][0].toUpperCase() + num[n].slice(1)} laps to go.`, 1, 20),
  ega: per(n => `Gap to the car ahead, ${tenth(n)}.`, 1, 50), egb: per(n => `The car behind is ${tenth(n)} back.`, 1, 20),
};
/** every recording: [file name, words] */
export function script(grid) { const out = []; for (const g of [COMMENT, ENGINEER]) for (const [k, v] of Object.entries(g)) for (const [i, t] of Object.entries(v)) out.push([`${k}-${i}`, t]); for (const [k, v] of Object.entries(DRIVER)) v.forEach((t, i) => { for (const d of grid) { const [n, f] = SAY[d.code] || [d.name.split(' ').slice(1).join(' '), d.name]; out.push([`${k}-${i}-${d.code}`, t.replace('{N}', n).replace('{F}', f)]); } }); return out; }
