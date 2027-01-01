# sunreel

**Know where the sun is, for any place and any minute, with one call.** Turn blinds and solar panels, light a 3D room like the
real one, or find the right minute for a photo.

```sh
npm install sunreel
```

```js
import { sunAt } from "sunreel/sun.js";

sunAt(new Date("2027-06-21T12:30+03:00"), { latitude: 44.43, longitude: 26.1 }); // { height: 66.887, azimuth: 151.358 }
```

`height` is in degrees above the horizon, with the bending of light in the air, and `azimuth` in degrees from north over east. Dates
from 1950 to 2099 work.

Without npm, save [sun.js](https://zetta360.github.io/sunreel/sun.js) next to your own code and import `"./sun.js"`. It is one file
of 31 KB and needs nothing else. In Node, your code has to be a module, for example with a name that ends in `.mjs`.

**And tell the sun what to draw on a wall, and at what time.**

You give it a place, a window and a picture for each moment. It works out two sheets with narrow slits. Hung one behind the
other in the window, they let the sunlight through so that it draws your pictures in the room. There is no projector and
no power. [See it in the browser](https://zetta360.github.io/sunreel/).

**This is a simulation.** Nobody has built a full-size window from these files yet. Try the test kit first.

## A heart on the wall, at five in the afternoon

```js
import { writeFileSync } from "node:fs";
import { design } from "sunreel";

// 96 x 96 pixels, one value for each: 255 is light, 0 is dark.
const heart = { width: 96, height: 96, data: new Uint8Array(96 * 96) };
for (let i = 0; i < heart.data.length; i++) {
  const x = (i % 96) / 38 - 1.25, y = 1.3 - Math.floor(i / 96) / 38;
  if ((x * x + y * y - 1) ** 3 < x * x * y ** 3) heart.data[i] = 255;
}

const screen = design({
  place: { latitude: 44.43, longitude: 26.1 },
  window: { width: 1.4, height: 1.3, facing: 225 }, // It looks south-west.
  pictures: [{ at: new Date("2027-02-14T17:00+02:00"), image: heart }],
});

writeFileSync("outer.pdf", screen.outer.pdf());
writeFileSync("inner.pdf", screen.inner.pdf());
console.log(`Hang them ${(screen.gap * 1000).toFixed(1)} mm apart.`);
```

Both files are in real size and show the sheets as seen from outside. They are black where no light may pass, to be printed
on clear film. `svg()` and `dxf()` give the outlines for a cutter, but a whole window has far too many holes to cut. The outer
sheet has the slits, and the inner one the pictures.

## Try it by hand first

```js
import { testKit } from "sunreel";

// A second picture, made like the heart above.
const ring = { width: 96, height: 96, data: new Uint8Array(96 * 96) };
for (let i = 0; i < ring.data.length; i++) {
  if (Math.abs(Math.hypot((i % 96) - 47.5, Math.floor(i / 96) - 47.5) - 30) < 9) ring.data[i] = 255;
}

writeFileSync("kit.pdf", testKit(heart, ring));
```

This makes a PDF for A4: one page that says how, and two for clear film. Hold them 10 mm apart in the sun and turn them a
little. One picture goes, the other comes. Both pictures need the same size, and simple shapes and short words work best.

## Words, in the browser

A picture can come straight from a canvas. White is light.

```js
function word(text) {
  const g = new OffscreenCanvas(320, 96).getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, 320, 96);
  g.fillStyle = "#fff"; g.font = "800 88px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 160, 52, 304);
  return g.getImageData(0, 0, 320, 96);
}

const screen = design({
  place: { latitude: 44.43, longitude: 26.1 },
  window: { width: 1.6, height: 1.4, facing: 225 },
  pictures: [
    { at: new Date("2027-02-14T16:00+02:00"), image: word("HELLO") },
    { at: new Date("2027-02-14T17:00+02:00"), image: word("SUN") },
  ],
});
```

## What there is

| | |
|---|---|
| `sunAt(date, { latitude, longitude })` | Where the sun stands, also alone from `"sunreel/sun.js"`, which loads faster: `height` above the horizon and `azimuth` from north over east, in degrees. From 1973 to 2025 within 0.0005 degrees of NASA, with the sun at least one degree up and not right at the poles, see [the comparison](https://github.com/Zetta360/sunreel#how-exact-the-sun-is). |
| `sunHours({ place, window, room, from })` | Looks through a day: when can the sun draw in this room, on which surface, and how large? Start here if you are unsure about the time. |
| `design({ place, window, room, pictures })` | Works out the sheets. If it is not possible, the error says why. |
| `screen.outer`, `screen.inner` | The sheets, each with `pdf()` to print, and `svg()` and `dxf()` to cut. |
| `testKit(picture, picture)` | The kit to try by hand, as a PDF. |
| `screen.gap`, `slit`, `pitch`, `width`, `height` | The sizes to build it. |
| `screen.pictures` | Where in the room each picture lands and how large it is. |
| `screen.minutes` | About how long a picture stays. |
| `screen.light(date, { on, width })` | What the sun draws on a surface at any moment, as a picture. For previews and films. |
| `screen.again(picture, days)` | When a picture comes back on another day, how much higher and how much of it. |

All sizes are in metres. Dates are ordinary JavaScript dates, so write the offset of the place, as in `+02:00`. Every
option is explained in the types that come with the package.

## Where it runs

- In browsers and in Node 20 or newer, with `import`. Newer versions of Node can also load it with `require`. Tested in Chrome and Node.
- `sunAt` also runs where WebAssembly is blocked, for example by a strict Content Security Policy. It is slower there.
- Everything else needs WebAssembly. If your page has a Content Security Policy, add `'wasm-unsafe-eval'` to its `script-src`.

## Good to know

- A low sun reaches the walls, a high one only the floor. `sunHours()` shows which at every hour.
- The window has to be at least about 40 cm wide and high, or no picture fits through it. The wall around it is taken as
  25 cm thick.
- The sun moves on, and the slits repeat. So a picture shows for some minutes, and comes back some hours earlier and later.
- The sheets are taken as infinitely thin. Light that bends at narrow slits is not counted.
- `light()` leaves out the light that bounces around in the room.
- With more pictures the slits get narrower, less light comes through, and the sheets must be lined up more exactly.

## Licence

MIT. The calculation is written in [Blood](https://github.com/anomalyco/blood), and parts of Blood are in the package. Their
notices are in `licences.txt`. The code is at [Zetta360/sunreel](https://github.com/Zetta360/sunreel), and contributions
are welcome.
