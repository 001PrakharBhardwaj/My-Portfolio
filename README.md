# Prakhar Bhardwaj: portfolio

My portfolio is a 3D sports car. Scroll to walk around it, and each part opens to show something I've made. Then take it for a drive.

It has two pages:

**The studio (`index.html`)** has all of my work.

- **Engine:** Cineva
- **Lock:** PhishGuard, with a spot-the-fake-address game
- **Dashboard:** CIRD
- **Headlights:** AI Proctoring
- **Luggage:** experience and resume
- Below the car: about me, skills, smaller projects and contact

**The drive (`drive.html`)** is only for fun, with no projects in it. It loads when someone asks for it, so the studio stays quick.

The text is ordinary HTML, so the studio can still be read if a device can't run 3D.

## Run it

Double-click `start.bat` on Windows, or run `python serve.py` and open http://localhost:5179. Opening `index.html` directly won't work, because browsers block JavaScript modules from plain files.

## Driving

W or ↑ to go, S or ↓ to brake, A/D or ←/→ to steer. Hold Space in a corner to drift. C changes the view, N turns day to night, H sounds the horn and R goes back to the start. Drag to look around. Phones get buttons on the screen.

There are ramps, cones to knock over, drift scores and lap times. Your best lap is saved in your browser. The first full lap you drive yourself unlocks a secret paint, which works in the studio too.

## How it's made

Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), and no build step. The car, the road and the sounds are all generated in code.

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | The studio page and all the text |
| `js/intro.js` | The opening: a wave of light that turns into the car when you unlock it. Click it to start the engine, then move along it to rev |
| `js/main.js` | Moves the camera around the car as you scroll |
| `js/demos.js` | The small AI Proctoring demo |
| `js/studio.js` | The showroom |
| `drive.html`, `drive.css` | The drive page |
| `js/drive.js` | Driving, cameras and controls |
| `js/world.js` | The road, ground and sky |
| `js/scenery.js` | Town, lake, tunnel, wind turbines, balloons and night lights |
| `js/things.js` | Trees, hills, clouds and parked cars |
| `js/play.js` | Ramps, cones, drifts, lap times, tyre marks and smoke |
| `js/sound.js` | Engine and other sounds |
| `js/car.js` | The car's materials and moving parts, used by both pages |
| `assets/car.bin` | The car's shape, made ahead of time so that pages load quickly |
| `tools/` | Makes `car.bin`. After changing `tools/car-source.js`, run `python tools/bake.py` and open http://localhost:5190/tools/bake.html |
| `js/paints.js` | Paint colours, remembered between the pages |
| `js/env.js` | What the paint reflects, indoors and out |

To add a small project, copy a line under "Also in the garage" in `index.html`.

Adding `?debug` to either address exposes a `debug` object in the console for testing.
