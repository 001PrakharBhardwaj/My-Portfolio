# Prakhar Bhardwaj: portfolio

My portfolio is a showroom with a 3D sports car in it. My projects hang on the walls. Unlock the car, sit inside, open the engine, and drive a road where each project is a place.

- **Projects:** all of them in one list, or click a screen on the wall
- **Cockpit:** about me and education
- **Engine:** six cylinders, one for each group of skills
- **Boot:** experience and resume
- **Drive:** visit Cineva, PhishGuard, CIRD, AI Proctoring and more by road

There is also a text version, which appears on its own if a device can't run 3D.

## Run it

Double-click `start.bat` on Windows, or run `python serve.py` and open http://localhost:5179. Opening `index.html` directly won't work, because browsers block JavaScript modules from plain files.

## Driving

W or ↑ to go, S or ↓ to brake, A/D or ←/→ to steer. Hold Space in a corner to drift. C changes the view, N turns day to night, H sounds the horn.

Seven letters are hidden along the road. Find them all to unlock a secret paint. Cross the start line at the wheel to time a lap; your best lap is saved in your browser.

## How it's made

Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), and no build step. The car, the road and the sounds are all generated in code.

| File | What it does |
| --- | --- |
| `index.html` | The page and all the text |
| `js/car.js` | The car |
| `js/studio.js` | The showroom and its project wall |
| `js/posters.js` | One picture for each project, used on the wall and in the panels |
| `js/world.js` | The road and the project stops |
| `js/things.js` | Trees, hills, clouds and parked cars |
| `js/scenery.js` | Town, lake, tunnel, wind turbines, balloons and night lights |
| `js/play.js` | Letters, ramps, cones, drifting and lap times |
| `js/main.js` | Camera, controls and driving |
| `js/sound.js` | Engine, doors and other sounds |
| `js/env.js` | What the paint reflects, indoors and out |

Adding `?debug` to the address exposes a `debug` object in the console for testing.
