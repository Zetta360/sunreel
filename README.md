<a href="https://zetta360.github.io/sunreel/"><img src="docs/page.jpg" alt="Sunreel: the sun writes HELLO on the wall of a dark room, simulated. Beside it the words, and the day as a curve."></a>

# Sunreel

**Know where the sun is, for any place and any minute, with one call in JavaScript.** Turn blinds and solar panels, light a
3D room like the real one, or find the right minute for a photo.

```sh
npm install sunreel
```

```js
import { sunAt } from "sunreel/sun.js";

sunAt(new Date("2027-06-21T12:30+03:00"), { latitude: 44.43, longitude: 26.1 }); // { height: 66.887, azimuth: 151.358 }
```

Degrees above the horizon as the eye sees it, through the air, and degrees from north over east. West and south are negative: New York is at
longitude -74. Free, for browsers and Node, from 1950 to 2099, with types and without any other package. Without npm, take
[sun.js](https://zetta360.github.io/sunreel/sun.js), one file of 31 KB.

**And when does it really reach your window, past the house across the street?**

```js
import { sunReaches } from "sunreel";

// A house to the south, 15 m away and 9 m higher than the window. Its corners on a map, in metres from the
// window. West and south are negative.
const houses = [{ height: 9, corners: [{ east: -12, north: -15 }, { east: 4, north: -15 }, { east: 4, north: -27 }, { east: -12, north: -27 }] }];

const day = sunReaches({ from: new Date("2027-02-14T00:00+02:00"), facing: 180, houses }, { latitude: 44.43, longitude: 26.1 });
day.times; // [{ from: 07:19:06, to: 14:21:30 }, { from: 14:53:09, to: 17:41:00 }], as dates
day.times[0].from.toLocaleTimeString("en-GB", { timeZone: "Europe/Bucharest" }); // "07:19:06", on a clock there
```

Sunrise and the golden hour, blinds, solar panels and 3D light are in **[the guide](js/README.md)**.

## How exact the sun is

[![Mean error and calls per second of 25 packages. Sunreel stands alone in the corner that is both fast and exact.](docs/benchmark.svg)](docs/benchmark.md)

**The most exact of 25 packages, and the fastest once it runs**, measured against NASA's data. At the start it is second, and for
sunrise three others are faster. [All the numbers, and what to know about them](docs/benchmark.md).

## Should you switch from suncalc?

**If suncalc works for you, stay with it.** It is used far more and has been for years. Sunreel is new, has one maintainer, and its
functions may still change before 1.0. suncalc is 0.004 degrees off on average, the sun is 0.53 degrees wide, and it knows the moon
as well, which Sunreel does not.

Take Sunreel if you need more than that: when the sun gets past the houses, how it meets a wall or a panel, or exact positions. Both give
degrees, with the azimuth from north over east. suncalc before version 2 gave radians from the south, and left out
that the air bends the light.

## The sun can write on your wall

![Two words woven into one sheet of strips. Where the light falls, only HELLO is left.](docs/sheet.png)

You write a word and choose a time. Sunreel works out two dark sheets with narrow slits for your window, and the sun does the rest, without
projector or power. **[Try it in the browser ↗](https://zetta360.github.io/sunreel/)**, [watch the film](https://zetta360.github.io/sunreel/film.mp4), or
read [how it works](docs/window.md). It is a simulation: nobody has built a window yet.

## What was checked

- The sun stands where NASA says, within 0.0005 degrees from 1973 to 2025, once it is one degree up and not right at the poles.
- The times of `sunReaches` agree with rays that a second program shoots at the sun, past houses drawn at random. **No real street was measured.**
- Every pull request runs [all tests](.github/workflows/tests.yml), and a program that [tries to break it](js/fuzz.mjs) with wrong, extreme and random input.
- The page was tried in Chrome with WebGPU and WebGL 2 on a Mac, in Firefox with WebGL 2 on a Mac, and in Safari in the simulators of an iPad and an
  iPhone. **Real phones have not been tried.**
- [What was checked for the sheets](docs/window.md#what-was-checked), and [their limits](docs/window.md#limits).

## Contributing

Contributions are welcome, and every pull request is reviewed by a person, one by one. [CONTRIBUTING.md](CONTRIBUTING.md)
says where help counts most, what is where, and how to start. The page can be changed on any computer.

## Licence

Written in [Blood](https://github.com/anomalyco/blood) with the engine [Fletch](https://github.com/jonathanperis/fletch).

[MIT](LICENSE). The finished page contains parts of Blood and Fletch, which are MIT as well. Their notices are in
[licences](licences), and `tools/web.sh` puts them next to the page as `licences.txt`. The letters are a reduced copy of
IBM Plex Mono under the SIL Open Font License, made with `tools/font.py`. The sign of [indie.md](https://indie.md/), who sponsor
Sunreel, is redrawn from [their repository](https://github.com/indie-tm/indie.md), which is MIT.
