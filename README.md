# Grand Prix

A Formula 1 race for friends on the same Wi-Fi: the 2027 teams and drivers at Spa-Francorchamps, in the browser, on computers and phones.

![A car on the wet grid at Spa](docs/menu.jpg)

## Download and play

1. Get `Grand-Prix-Mac.zip` or `Grand-Prix-Windows.zip` from [Releases](../../releases/latest) and unzip it.
2. **Mac:** drag **Grand Prix** into Applications and open it. **Windows:** open **Grand Prix** in the folder; it offers to put an icon on your desktop.
3. The first time, your computer warns that the game is not signed by a registered developer. `Read me first.txt` in the folder has the steps.

The game runs in its own window, and closing that window stops it.

## Race with friends on the same Wi-Fi

1. One of you presses **Host on LAN** and names the race.
2. Friends who have the game press **Join on LAN** and tap that name, or type the 6-digit party code.
3. Friends without the game, phones too, scan the picture next to the code.

Anyone can host, and several races can run on one Wi-Fi. There is no central server and the game never leaves your network. Everyone needs the same version. Up to 22 cars: players take drivers, the computer fills the rest.

If a friend cannot connect: check that both are on the same Wi-Fi (not a guest network), and that the computer's firewall allows Node.js.

![Racing on a phone](docs/phone.jpg)

## Controls

On a phone, held sideways or upright: left and right buttons steer, the car accelerates by itself, and the right thumb has Brake and Overtake. Open the menu during a race, then **Controls**, to steer by sliding instead, change the sensitivity and button size, or drag the buttons where you want them. On an iPhone, Share then Add to Home Screen removes the browser bars.

| Key | Does |
| --- | --- |
| W or up | Accelerate |
| Space, S or down | Brake, and go backwards when stopped |
| A D, or left and right | Steer |
| Shift | Overtake boost, when it is lit |
| 1 2 3 | Battery: save, balanced, attack |
| E Q, F | Gears and straight mode, when their automatic help is off |
| C, B | Change camera, look back |
| R, Esc | Back on track, menu |
| P | Frame rate |

Press or tap twice to skip the opening animation. With friends, it skips when everyone has.

A game controller or wheel works on the computer running the game. Browsers block controllers on plain `http` addresses, so friends use the keyboard.

## Run from the source

Needs [Node.js](https://nodejs.org) 22 or newer: `npm install`, then `npm run play`, and open `http://localhost:5200`. The apps are built from `app/`: `app/mac.sh` on a Mac, `app/windows.cs` with the C# compiler in Windows.

## What is simulated

Physics runs 480 times a second (`src/sim/car.js`): four tyres with slip, load, heat, pressure, camber and wear; front and rear wing and floor downforce that changes with ride height; drag, tow and dirty air; springs, dampers and anti-roll bars; brakes with heat and balance; a differential; eight gears; a 420 kW engine with a 300 kW electric motor, 4 MJ battery, braking recovery, 350 kW overtake mode and wings that open on straights. Off the racing line the road is dusty, grass and gravel stick to the tyres, locked wheels wear flat spots, the wind pushes, and a sliding car loses downforce. Computer drivers use the same car.

## Picture and sound

![Racing in the rain](docs/rain-reflections.jpg)

Light is traced through what the camera can see (`src/render/post.js`): wet-road reflections, contact shadows, bounced light and sun shafts, with live reflections on the paint and working mirrors. Browsers do not offer a graphics chip's own ray-tracing hardware. The engine sound (`src/audio.js`) is built from exhaust pulses; nothing is recorded. The commentator and the team radio (`src/commentary.js`) pick from 939 lines by what happens in the race. Settings: Phone, Fast, Balanced, Best.

Check it yourself: `node tools/laptime.mjs laps=1` (lap time), `node tools/keys.mjs` (driven with on/off keys), `node tools/race.mjs '{"laps":2}'` (a whole race), `node tools/multi.mjs 3` (three browsers, game running), `npm test`.

## Left out

Pit stops, safety cars, penalties, cars leaving the ground, official logos.

## Data

Circuit layout © OpenStreetMap contributors (ODbL). Track heights: SPW, Relief de la Wallonie MNT 2021-2022. Hills: EU-DEM, Copernicus. Commentary voice: made with [Kyutai Pocket TTS](https://github.com/kyutai-labs/pocket-tts) (code MIT, model CC BY 4.0), using one of its built-in voices. Unofficial fan project, not connected to Formula 1 or the teams.
