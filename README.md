# Prakhar Bhardwaj: portfolio

My portfolio is a 3D sports car. The car tells you about me, and the road takes you to my projects.

- **Cockpit:** about me and education
- **Engine:** six cylinders, one for each group of skills
- **Boot:** experience and resume
- **Drive:** a tour of my projects. The car stops at each one, and a big roadside screen plays a short demo of it

"Go straight to my projects" on the first screen skips the car and starts the tour. Adding `#projects` to the address does the same.

There is also a text version, which appears on its own if a device can't run 3D.

## Run it

Double-click `start.bat` on Windows, or run `python serve.py` and open http://localhost:5179. Opening `index.html` directly won't work, because browsers block JavaScript modules from plain files.

## Driving

W or ↑ to go, S or ↓ to brake, A/D or ←/→ to steer. C changes the view, N turns day to night, H sounds the horn. Autopilot does the driving for you.

The car keeps to a gentle pace, slows down beside each project and stops there. Visit all six stops to unlock a secret paint and free drive: no speed limit, with ramps, cones, drifting (hold Space in a corner) and lap times. Your best lap is saved in your browser.

## How it's made

Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), and no build step. The car, the road and the sounds are all generated in code.

| File | What it does |
| --- | --- |
| `index.html` | The page and all the text |
| `js/car.js` | The car |
| `js/studio.js` | The showroom |
| `js/posters.js` | A short demo of each project, for the roadside screens and the panels |
| `js/world.js` | The road, the signs and the project stops |
| `js/things.js` | Trees, hills, clouds and parked cars |
| `js/scenery.js` | Town, lake, tunnel, wind turbines, balloons and night lights |
| `js/play.js` | Tyre marks and smoke, and the ramps, cones and lap times in free drive |
| `js/main.js` | Camera, controls and driving |
| `js/sound.js` | Engine, doors and other sounds |
| `js/env.js` | What the paint reflects, indoors and out |

Adding `?debug` to the address exposes a `debug` object in the console for testing.
