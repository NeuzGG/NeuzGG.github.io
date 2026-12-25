# Neuz portfolio

A single page where about 6,900 real 3D blocks rebuild themselves into something new for every chapter: the name NEUZ, a gamer potato, a PC, four game windows, a turntable, three servers, a pile of projects, a robot, Mt. Apo, a Philippine eagle, a city made from GitHub activity, a stacking game and the Discord logo.

Plain HTML, CSS and JavaScript. No build step: open `index.html` and it runs.

## Things to edit

| What | Where |
| --- | --- |
| Discord name and link, GitHub accounts, the project list | `assets/js/config.js` |
| All the text, and the NeuzStrap, NeuzBlox and Raya chapters | `index.html` |
| Chapter colours | "Grounds" at the top of `assets/css/style.css` |
| The city (GitHub activity per month) | `CITY` in `assets/js/config.js` |
| The timeline next to the city | `data-story` in `index.html` |
| App pages on the monitor | `data-screens` in `index.html`, pictures are `assets/img/app-*.png` |
| The stacking game | `assets/js/game.js` |
| The sculptures | `assets/js/shapes.js` |
| Block count and quality levels | `TIERS` at the top of `assets/js/stage.js` |
| The beat | `assets/js/beat.js` |

Repo counts, stars, and the NeuzStrap version and downloads load live from GitHub. If GitHub can't be reached, the numbers written in the files are shown.

## Weak PCs

Quality drops by itself if the page runs slowly, ending at potato mode: 1,700 blocks and no shadows. Visitors can also switch it on in the menu bar. Without WebGL, or with reduced motion turned on, the page still shows everything.

Add `?q=high`, `?q=mid` or `?q=potato` to the address to lock a quality level while testing.

## Run and publish

```bash
python -m http.server 5173
```

To publish on GitHub Pages, put everything in this folder into the `NeuzGG.github.io` repository and push to `main`.

Uses [three.js](https://threejs.org) and [Lenis](https://github.com/darkroomengineering/lenis) (both MIT), and the Anybody and Onest fonts (SIL Open Font License).
