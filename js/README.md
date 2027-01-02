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

`height` is in degrees above the horizon, with the bending of light in the air, and `azimuth` in degrees from north over east. In a
place, west and south are negative: New York is at longitude -74. Dates from 1950 to 2099 work.

Without npm, save [sun.js](https://zetta360.github.io/sunreel/sun.js) next to your own code and import `"./sun.js"`. It is one file
of 31 KB and needs nothing else. For what comes next, save [times.js](https://zetta360.github.io/sunreel/times.js) beside it. In Node, your code has to be a module, for example with a name that ends in `.mjs`.

You use `suncalc`, and it works for you? [Then stay with it](https://github.com/Zetta360/sunreel#should-you-switch-from-suncalc).

## What you can do with it

```js
import { sunAt, sunTimes, sunWhen, sunOn, sunVector } from "sunreel";

const place = { latitude: 44.43, longitude: 26.1 }; // Bucharest
const sun = sunAt(new Date("2027-06-21T18:00+03:00"), place); // { height: 29.731, azimuth: 274.704 }
```

**The right minute for a photo.** Sunrise, sunset, and the warm light after the one and before the other:

```js
const day = sunTimes(new Date("2027-06-21T12:00+03:00"), place);

day.rise; // 05:31:03 in Bucharest, as a Date
day.goldStarts; // 20:18:58, the sun is down to 6 degrees
day.set; // 21:03:39
day.daylight; // 15.54 hours

// A Date has no time zone of its own. This is how it looks on a clock there:
day.rise.toLocaleTimeString("en-GB", { timeZone: "Europe/Bucharest" }); // "05:31:03"
```

There are `nightEnds`, `dawn`, `rise`, `goldEnds`, `noon`, `goldStarts`, `set`, `dusk` and `nightStarts`. At `noon` the sun is at its highest, and `highest` says
how high. Near the poles a time is `null` if it does not come that day. Give a moment from around midday of the day you mean, in the
time of the place, and time zones cannot get in the way.

**When does the sun stand right at the end of the street?** Or clear the roof of the house opposite?

```js
sunWhen({ from: new Date("2027-06-21T12:00+03:00"), azimuth: 270 }, place); // [{ at: 17:32:24, height: 34.646, azimuth: 270 }]
sunWhen({ from: new Date("2027-06-21T12:00+03:00"), height: 10 }, place); // in the evening, and the next morning
```

It looks 24 hours ahead, or as far as `hours` says, up to a year.

**When does the sun really reach my window?** Or the balcony, the garden, the panel on the roof, with the houses and trees around it?

```js
import { sunReaches } from "sunreel";

// One house to the south, 15 m away and 9 m higher than the window. Its corners on a map, in metres from the window.
// West and south are negative.
const houses = [{ height: 9, corners: [{ east: -12, north: -15 }, { east: 4, north: -15 }, { east: 4, north: -27 }, { east: -12, north: -27 }] }];

const day = sunReaches({ from: new Date("2027-02-14T00:00+02:00"), facing: 180, houses }, place);
day.hours; // 9.84, and 10.36 without the house
day.times; // [{ from: 07:19:06, to: 14:21:30 }, { from: 14:53:09, to: 17:41:00 }]

sunReaches({ from: new Date("2027-01-01T00:00+02:00"), hours: 8760, facing: 180, houses }, place).hours; // 3261 in the whole year
```

If you don't know the metres, look around with a compass and say how high things reach, in degrees:
`skyline: [{ azimuth: 90, height: 0 }, { azimuth: 130, height: 25 }, { azimuth: 170, height: 0 }]`. Both can be used together. Without
`facing` it is an open spot, as in a garden.

**Blinds and solar panels.** How does the sun meet a window to the west, and a panel on the roof?

```js
sunOn(sun, { facing: 270 }); // { angle: 30.07, share: 0.865, steep: 29.81 }
sunOn(sun, { facing: 180, tilt: 35 }).share; // 0.365 of what a panel gets that looks right at the sun
```

`steep` is how steeply the light comes down as seen from the side. Slats that are turned `90 - steep` degrees from flat, with the outer
edge down, face the light. They let none of it straight through if they are no further apart than they are deep. `share` is the angle alone: clouds and haze are not in it.

**A 3D room with the real sun.** `x` goes to the east, `y` up and `z` to the south:

```js
const { x, y, z } = sunVector(sun);
light.position.set(x * 50, y * 50, z * 50); // a DirectionalLight of three.js
```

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
| `sunTimes(day, place)` | Sunrise, sunset, noon, twilight and golden hours of a day. |
| `sunWhen({ from, hours, height }, place)` or with `azimuth` | When the sun is at a height or in a direction. |
| `sunReaches({ from, hours, facing, tilt, houses, skyline }, place)` | From when to when the sun reaches a spot, a window or a panel, past what stands around it, in the next 24 hours or as many as `hours` says. |
| `sunOn(sun, { facing, tilt })` | How the sun meets a window, a wall or a panel. |
| `sunVector(sun)` | The direction towards the sun, for 3D programs. |
| `sunAt(date, { latitude, longitude })` | Where the sun stands, also alone from `"sunreel/sun.js"`, which loads faster: `height` above the horizon and `azimuth` from north over east, in degrees. From 1973 to 2025 within 0.0005 degrees of NASA, with the sun at least one degree up and not right at the poles, see [the comparison](https://github.com/Zetta360/sunreel#how-exact-the-sun-is). With `{ air: false }` as a third argument, the height leaves out the bending of light in the air. |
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

- In browsers and in Node 20 or newer, with `import`. Newer versions of Node can also load it with `require`. Tested in
  Node, Chrome and Safari, and the part without the sheets in Firefox too.
- `sunAt` also runs where WebAssembly is blocked, for example by a strict Content Security Policy. It is slower there.
- Everything else needs WebAssembly. If your page has a Content Security Policy, add `'wasm-unsafe-eval'` to its `script-src`.

## Good to know

- Sunrise and sunset are those of almanacs: for a flat horizon and ordinary air. Hills, houses and the weather shift the real ones, often
  by more than a minute. With that definition the times are within a tenth of a second of NASA's data, in 30 moments of five days from
  1976 to 2027.
- `sunReaches` takes the middle of the sun, houses with flat tops and a flat Earth, and clouds are not in it. A gap or a pole that the sun
  passes in less than a minute can be missed. It was checked against rays shot at the sun every ten seconds, with 1,400 draws of houses, hills and
  windows. No real street was measured.
- `sunTimes`, `sunWhen`, `sunReaches`, `sunOn` and `sunVector` are also on their own in `"sunreel/times.js"`, without the program for the sheets.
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
