# Hold the Fence

**English** | [Español](README.es.md)

A small 3D medieval survival game that runs in the browser. Defend the gate from endless waves of skeletons, risk leaving the fence to grab coins, and spend them on towers and upgrades.

![Hold the Fence gameplay](docs/screenshot.png)

## Features

- Endless waves with a boss every 10 waves
- 5 enemy types, including an armored warrior and a mage that summons minions when defeated
- 3 lives and a health bar that refills after every wave
- 2 buildable towers and 4 shop upgrades
- Pick 1 of 3 random perks every 5 waves
- Best score saved on the device
- English and Spanish
- Keyboard and touch controls

## How to run

The game uses JavaScript modules, so it needs a local server. Opening `index.html` with a double click does not work.

- **VS Code:** install the Live Server extension, right-click `index.html` and choose *Open with Live Server*.
- **Python:** run `python -m http.server 8000` in this folder and open <http://localhost:8000>.

An internet connection is needed: Three.js and the fonts load from a CDN. There is nothing to install or build.

## How to play

| Action | Keyboard | Touch |
|---|---|---|
| Move | WASD or arrow keys | Drag anywhere |
| Shoot | Automatic | Automatic |
| Buy | Stand on a tile (it pays faster the longer you stay) | Same |
| Pause, restart or change language | P or Esc | Pause button |

Coins left on the ground are collected when the wave ends. Touching a skeleton costs health; at zero you lose a life and come back after 3 seconds. The run ends when the gate falls or you lose your 3 lives.

## Project structure

| File | Responsibility |
|---|---|
| `js/main.js` | Starts the game and connects every system |
| `js/config.js` | Balance values and constants |
| `js/scene.js` | Renderer, camera, lights and scenery |
| `js/models.js` | Model loading and character animation |
| `js/hero.js` | Movement, shooting and damage taken |
| `js/enemies.js` | Enemy behavior and life cycle |
| `js/waves.js` | What spawns and when |
| `js/towers.js` | Tower building and targeting |
| `js/projectiles.js` | Homing arrows |
| `js/coins.js` | Coin drops, pickup and payments |
| `js/shop.js` | Floor tiles that sell upgrades |
| `js/perks.js` | Perks picked every 5 waves |
| `js/score.js` | Points and best score |
| `js/particles.js` | Burst effects |
| `js/input.js` | Keyboard and touch joystick |
| `js/audio.js` | Synthesized sounds |
| `js/ui.js` | HUD, side panel, menus and dialogs |
| `js/overlay.js` | Bars and damage numbers over the 3D scene |
| `js/guide.js` | First-run tips and new enemy notices |
| `js/i18n.js` | English and Spanish texts |
| `js/storage.js` | Safe access to localStorage |

To change the difficulty, edit `js/config.js`.

## Built with

- JavaScript (ES modules), HTML and CSS
- [Three.js](https://threejs.org/) r160

This project was developed with AI assistance (Claude).

## Credits and license

- Code: [MIT](LICENSE)
- 3D models and animations: [KayKit](https://www.kaylousberg.com) by Kay Lousberg, [CC0](assets/LICENSE-KAYKIT.txt)
