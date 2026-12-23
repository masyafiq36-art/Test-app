# Pasar Malam

A 3D night market stall game for the browser, built for Chrome on iPhone.
Plan your stock and prices, cook and serve through a 75-second night, pay the rent, repeat.

## Run it

```bash
npm install
npm run dev
```

`npm run dev` also prints a network address. Open it on a phone on the same Wi-Fi.

| Command | What it does |
| --- | --- |
| `npm test` | Checks the game rules and balance |
| `npm run build` | Production build in `dist/` |
| `npm run build:single` | Whole game in one file, `dist-single/index.html` |

## Publishing

Pushing does not change the live game. To publish, run "Publish game" from the Actions tab: it tests, builds and
puts the game on <https://masyafiq36-art.github.io/Test-app/>. A failing test stops it, so the live game stays as it was.
The repository must be public, with Settings > Pages > Source set to "GitHub Actions".

## Layout

```
index.html
src/
  main.js            connects everything, runs the frame loop
  config.js          every tuning value: prices, timers, upgrades
  audio.js           generated sound effects
  game/              rules only, no 3D or HTML
    economy.js       stock, prices, upgrades, rent
    night.js         customers, cooking, serving
    storage.js       saving
  scene/             three.js
    world.js         renderer, camera, automatic quality
    market.js        lane, stalls, lights, skyline
    people.js        customers and crowd
    counter.js       your stall and the food
    geo.js           shape helpers
  ui/                HTML interface, styles, icons
  assets/            signboard font (SIL OFL)
tests/               rule tests
```

Rules never touch the display. `night.js` emits events (`sold`, `missed`, `ready`…) and `main.js`
turns them into sound and visuals.

To add a dish: an entry in `ITEMS` (`config.js`), an icon (`ui/icons.js`), and a 3D model plus
positions (`scene/counter.js`). The cooking bar is laid out for three.

## Performance rules

- Merge static scenery into one mesh with vertex colours. Aim for under 60 draw calls.
- No real-time shadows or extra lights. Light pools are painted into the ground texture.
- Resolution drops automatically if the frame rate stays below 45.
- Turn on "Show frame rate" in the pause menu to check a real phone.
