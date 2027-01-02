# Grand Prix

**A realistic Formula 1 race for you and your friends on the same Wi-Fi.** The 2027 teams and drivers on six real Grand Prix circuits, on Mac, Windows and phones. No account, no central server, nothing to install for friends who join.

![A red car on the grid at Monaco, with the town behind it](docs/hero.jpg)

[**Website and trailers**](https://mrgehlot.github.io/grand-prix/) · [**Download for Mac or Windows**](../../releases/latest) · [**Play in your browser**](https://mrgehlot.github.io/grand-prix/play/) · [Race with friends](#race-with-friends-on-the-same-wi-fi) · [Controls](#controls) · [How it works](#how-it-works)

<img src="docs/race.gif" width="100%" alt="Filmed in the game: on track, from above and in the rain">

- **22 cars, 11 teams, six real circuits.** Spa, Monaco, Monza, Silverstone, Suzuka and Interlagos, built from open map data and measured heights, each with what stands around it: the harbour and the tunnel, the old banking, the bridge where the track crosses itself.
- **Physics worth learning.** Tyres heat up and wear, the air behind a rival costs you grip, and the battery has to last the lap.
- **Pit stops you drive yourself.** Your engineer calls you in, you hold the brake in the box while the crew changes the tyres, and you let go on green.
- **Your car, your way.** Four body colours and four finishes, from matte to chrome, engine, setup and tyre plan in a garage you can walk around.
- **Rain that changes the race.** Wet roads reflect the cars, the spray hides them, and you need different tyres.
- **Play on what you have.** A friend scans a code and races from their phone's browser.
- **A commentator and a race engineer** who react to what happens, with 1,079 recorded lines.

| | |
| --- | --- |
| ![Side by side at Monza, the brakes of the car on the left glowing](docs/chase.jpg) | ![The view from the cockpit in the rain at Spa](docs/cockpit.jpg) |
| ![A blue car on the grid at Monza](docs/car.jpg) | ![A red car on a soaked road, the barrier mirrored in it](docs/rain.jpg) |

## Download and play

1. Get `Grand-Prix-Mac.zip` or `Grand-Prix-Windows.zip` from [Releases](../../releases/latest) and unzip it.
2. **Mac:** drag **Grand Prix** into Applications and open it. **Windows:** open **Grand Prix** in the folder; it offers to put an icon on your desktop.
3. The first time, your computer warns that the game is not signed by a registered developer. `Read me first.txt` in the folder has the steps.

The game runs in its own window, and closing that window stops it.

## Play on your phone

Open [the browser version](https://mrgehlot.github.io/grand-prix/play/) and press **Start race**. **Add to Home Screen** gives it an icon and the whole screen, and after the first visit it also works without internet. It is for races against the computer: a website is not allowed to open a friend's race on your Wi-Fi. To join one, scan the code on the host's screen with your phone's camera.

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
| B, N, T | When your engineer asks: box this lap, stay out, other tyres |
| R, Esc | Back on track, menu |
| P | Frame rate |

Press or tap twice to skip the opening animation. With friends, it skips when everyone has.

A game controller or wheel works on the computer running the game. Browsers block controllers on plain `http` addresses, so friends use the keyboard.

## How it works

Plain JavaScript and WebGL, with two libraries in the game: [three.js](https://threejs.org) for drawing and one that makes the QR code. Everything else here was written for it, from the tyre model to the WebSocket server.

![The race room runs on the computer that hosts. Every player drives on their own device and talks to that room over Wi-Fi.](docs/network.svg)

**Racing together.** Each player's device simulates their own car, so steering answers at once. The host's room simulates the computer drivers, keeps the order and sends every car 30 times a second. The other cars are then moved forward to the present moment, so that everyone sees the same race. Copies of the game find each other with a short hello on the local network (`server/`, `src/net/`).

**The car.** The physics runs 480 times a second, with the same code in the browser and in the room (`src/sim/car.js`):

- Four tyres with slip, load, heat, pressure, camber and wear. Off the racing line the road is dusty, grass and gravel stick to the tyres, and locked wheels wear flat spots.
- Front and rear wing and floor downforce that changes with ride height, plus drag, tow, dirty air and wind. A sliding car loses downforce.
- Springs, dampers, anti-roll bars, a differential, eight gears, and brakes with heat and balance.
- A 420 kW engine with a 300 kW electric motor, a 4 MJ battery, braking recovery, a 350 kW overtake mode, and wings that open on the straights.

Computer drivers use the same car.

**The picture.** Light is traced through what the camera can see (`src/render/post.js`): wet-road reflections, contact shadows, bounced light and sun shafts, with live reflections on the paint and working mirrors. The car was modelled in Blender, the textures are made when the game loads, and 22,000 trees stand where the map has woods. The picture size adapts to keep the game smooth. Settings: Phone, Fast, Balanced, Best.

**The sound.** The engine, tyres, kerbs and wind are made live, one sample at a time (`src/sound/engine.js`): every cylinder fires on its own, the pressure waves bounce in the exhaust, and each engine maker has its own voice. Its overtones were matched to recordings of V6 turbo race cars. `src/audio.js` places it around you, with echoes off the barriers and rival cars. Only the crowd is a recording ([freesound 455660](https://freesound.org/s/455660/), public domain). `node tools/sound/clips.mjs <folder>` writes sound files of the game being driven. The voices (`src/commentary.js`) pick their lines from what happens in the race.

**The apps.** The Mac app is a small Swift window and the Windows app a small C# launcher (`app/`). Each release is built by GitHub Actions, then opened and closed on GitHub's Mac and Windows machines before it is published.

## Run from the source

Needs [Node.js](https://nodejs.org) 22 or newer.

```sh
npm install
npm run play
```

Then open `http://localhost:5200`. `app/mac.sh` builds the Mac app, and `app/windows.cs` is compiled with the C# compiler in Windows.

| Check | What it does |
| --- | --- |
| `npm test` | Unit tests for the car, the race room and the network |
| `node tools/laptime.mjs laps=1` | Lap time of the computer driver |
| `node tools/race.mjs '{"laps":2}'` | A whole race without a picture |
| `node tools/multi.mjs 3` | Three browsers racing each other, with the game running |

| Folder | What is in it |
| --- | --- |
| `src/sim` | The car, the circuit, the computer drivers |
| `src/render` | Everything you see |
| `src/net`, `server` | Racing together |
| `src/ui` | Menus, race screen, touch controls |
| `app`, `tools` | The Mac and Windows apps, checks and builders |

## Left out

Safety cars, cars leaving the ground, official logos.

## Data

Circuit layout © OpenStreetMap contributors (ODbL). Track heights: SPW, Relief de la Wallonie MNT 2021-2022. Hills: EU-DEM, Copernicus. Monaco, Monza, Silverstone, Suzuka and Interlagos: OpenStreetMap contributors (ODbL) by way of Overture Maps, road widths from the TUM racetrack-database (LGPL-3.0), outlines from f1-circuits by Tomislav Bacinger (MIT), heights from the Copernicus DEM (© DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018, provided under COPERNICUS by the European Union and ESA). How a circuit is made: `tools/tracks/build.mjs`. Commentary voice: made with [Kyutai Pocket TTS](https://github.com/kyutai-labs/pocket-tts) (code MIT, model CC BY 4.0), using one of its built-in voices. Unofficial fan project, not connected to Formula 1 or the teams.
