# Prakhar Bhardwaj: portfolio

My portfolio is a 3D sports car. Unlock it, sit inside, open the engine, and drive a road where each project is a place.

- **Cockpit:** about me and education
- **Engine:** six cylinders, one for each group of skills
- **Boot:** experience and resume
- **Drive:** Cineva, PhishGuard, CIRD, AI Proctoring and more

There is also a text version, which appears on its own if a device can't run 3D.

## Run it

Double-click `start.bat` on Windows, or run `python serve.py` and open http://localhost:5179. Opening `index.html` directly won't work, because browsers block JavaScript modules from plain files.

## Driving

W or ↑ to go, A/D or ←/→ to steer, Space to brake, C to change view.

## How it's made

Plain HTML, CSS and JavaScript with [Three.js](https://threejs.org), and no build step. The car, the road and the sounds are all generated in code.

| File | What it does |
| --- | --- |
| `index.html` | The page and all the text |
| `js/car.js` | The car |
| `js/world.js` | The road and the project stops |
| `js/main.js` | Camera, controls and driving |
| `js/sound.js` | Engine, doors and other sounds |
| `js/env.js` | Studio reflections |
