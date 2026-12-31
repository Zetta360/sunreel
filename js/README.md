# sunreel

Tell the sun what to draw on a wall, and at what time.

You give it a place, a window and a picture for each moment. It works out two sheets with narrow slits. Hung one behind the
other in the window, they let the sunlight through so that it draws your pictures in the room. There is no projector and
no power. [See it in the browser](https://zetta360.github.io/sunreel/).

**This is a simulation.** Nobody has built a full-size window from these files yet. Try a small piece first.

```sh
npm install sunreel
```

It runs in browsers and in Node 20 or newer, and needs no other package.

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

writeFileSync("outer.svg", screen.outer.svg());
writeFileSync("inner.svg", screen.inner.svg());
console.log(`Hang them ${(screen.gap * 1000).toFixed(1)} mm apart.`);
```

Both files are in real size and show the sheets as seen from outside. `dxf()` gives the same for a cutter. The outer
sheet has the slits, and the inner one the pictures.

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
| `sunAt(date, { latitude, longitude })` | Where the sun stands: `height` above the horizon and `azimuth` from north over east, in degrees. |
| `sunHours({ place, window, room, from })` | Looks through a day: when can the sun draw in this room, on which surface, and how large? Start here if you are unsure about the time. |
| `design({ place, window, room, pictures })` | Works out the sheets. If it is not possible, the error says why. |
| `screen.outer`, `screen.inner` | The sheets, each with `svg()` and `dxf()`. |
| `screen.gap`, `slit`, `pitch`, `width`, `height` | The sizes to build it. |
| `screen.pictures` | Where in the room each picture lands and how large it is. |
| `screen.minutes` | About how long a picture stays. |
| `screen.light(date, { on, width })` | What the sun draws on a surface at any moment, as a picture. For previews and films. |
| `screen.again(picture, days)` | When a picture comes back on another day, how much higher and how much of it. |

All sizes are in metres. Dates are ordinary JavaScript dates, so write the offset of the place, as in `+02:00`. Every
option is explained in the types that come with the package.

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
