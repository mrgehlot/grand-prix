# Grand Prix

A Formula 1 race for friends on the same Wi-Fi: the 2027 teams and drivers at Spa-Francorchamps, in the browser, on computers and phones.

![A car on the wet grid at Spa](docs/menu.jpg)

## Download and play

1. Get `Grand-Prix-Mac.zip` or `Grand-Prix-Windows.zip` from [Releases](../../releases/latest) and unzip it.
2. Open `Play.command` on a Mac or `Play.bat` on Windows. Nothing else to install.
3. The first time, your computer warns that the game is not signed by a registered developer. `Read me first.txt` in the folder has the steps.

Your browser opens the game. Keep the other window open while you play.

## Race with friends on the same Wi-Fi

- A friend who also has the game sees **Join your race** in their own menu.
- A friend without it, phones too, scans the code in your menu or opens the address under it.

Up to 22 cars: players take drivers, the computer fills the rest. The game never leaves your network.

On a phone, scan the code with the camera and turn it sideways to drive: the left thumb steers by sliding, the right thumb works Go and Brake (higher is harder). On an iPhone, Share then Add to Home Screen removes the browser bars.

If a friend cannot connect: check that both are on the same Wi-Fi (not a guest network), and that the computer's firewall allows Node.js.

![Phone controls](docs/phone.jpg)

| Key | Does |
| --- | --- |
| W S, or up and down | Accelerate, brake (hold the brake when stopped to go backwards) |
| A D, or left and right | Steer |
| Space | Overtake boost, when it is lit |
| 1 2 3 | Battery: save, balanced, attack |
| E Q, F | Gears and straight mode, when their automatic help is off |
| C, B | Change camera, look back |
| R, Esc | Back on track, menu |
| P | Frame rate |

A game controller or wheel works on the computer running the game. Browsers block controllers on plain `http` addresses, so friends use the keyboard.

## Run from the source

Needs [Node.js](https://nodejs.org) 22 or newer: `npm install`, then `npm run play`, and open `http://localhost:5200`.

## What is simulated

Physics runs 480 times a second (`src/sim/car.js`): four tyres with slip, load, heat, pressure, camber and wear; front and rear wing and floor downforce that changes with ride height; drag, tow and dirty air; springs, dampers and anti-roll bars; brakes with heat and balance; a differential; eight gears; a 420 kW engine with a 300 kW electric motor, 4 MJ battery, braking recovery, 350 kW overtake mode and wings that open on straights. Off the racing line the road is dusty, grass and gravel stick to the tyres, locked wheels wear flat spots, the wind pushes, and a sliding car loses downforce. Computer drivers use the same car.

## Picture and sound

![Rain at the start](docs/rain-reflections.jpg)

Light is traced through what the camera can see (`src/render/post.js`): wet-road reflections, contact shadows, bounced light and sun shafts, with live reflections on the paint and working mirrors. Browsers do not offer a graphics chip's own ray-tracing hardware. The engine sound (`src/audio.js`) is built from exhaust pulses; nothing is recorded. Settings: Phone, Fast, Balanced, Best.

Check it yourself: `node tools/laptime.mjs laps=1` (lap time), `node tools/keys.mjs` (driven with on/off keys), `node tools/race.mjs '{"laps":2}'` (a whole race), `node tools/multi.mjs 3` (three browsers, game running), `npm test`.

## Left out

Pit stops, safety cars, penalties, cars leaving the ground, official logos.

## Data

Circuit layout © OpenStreetMap contributors (ODbL). Track heights: SPW, Relief de la Wallonie MNT 2021-2022. Hills: EU-DEM, Copernicus. Unofficial fan project, not connected to Formula 1 or the teams.
