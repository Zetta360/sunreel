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

Free, for browsers and Node, from 1950 to 2099. [How to use it](js/README.md). Without npm, take
[sun.js](https://zetta360.github.io/sunreel/sun.js): one file of 31 KB that needs nothing else.

**And tell the sun what to draw on your wall, and at what time.** Two dark sheets in the window do the rest.

**[Open it in the browser ↗](https://zetta360.github.io/sunreel/)** or [watch the film](https://zetta360.github.io/sunreel/film.mp4), 51 seconds with sound.

It also knows [when the sun really reaches your window or garden past the houses around it, sunrise and the golden hour, and how the
sun meets a solar panel](js/README.md#what-you-can-do-with-it).

Its sun is **the most exact of 25 packages, and the fastest once it runs**, measured against NASA's data. [See the benchmark](#the-most-exact-of-25).

You write a word, draw a small film, or choose a clock. Sunreel works out two sheets with narrow slits for your window.
At 11:30 the sun writes HELLO on the wall behind the room, an hour later SUN, and in between there are only patches of
light, as under a tree. There is no projector and no power. The page shows it live in a room, with beams in the air and
light that bounces off walls and floor, and gives you both sheets as files to print, and a small kit to try first.

![Two words woven into one sheet of strips. Where the light falls, only HELLO is left.](docs/sheet.png)

*Two words in one sheet. Where the light falls through the slits, only one of them is left.*

Written in [Blood](https://github.com/anomalyco/blood) with the engine [Fletch](https://github.com/jonathanperis/fletch).

## The most exact of 25

[![Mean error and calls per second of 25 packages. Sunreel stands alone in the corner that is both fast and exact.](docs/benchmark.svg)](#how-exact-the-sun-is)

To hit the wall at the right minute, Sunreel has to know where the sun stands. We compared it with 24 packages from npm,
all that we found and could run, and measured them all against NASA's data. **It came first in mean error, in worst
error, and in speed once it runs.** At the start it is second.
[All 25, and what to know about the numbers](#how-exact-the-sun-is). You can use it on its own, with `sunAt` in the
[package for JavaScript](js/README.md): the same file as above.

## How it works

- The sun is far away, so all its light comes in parallel. Each point of the window lights exactly one point of the room.
  So a picture on the wall can be followed back to the window, for the place, day and minute that you choose.
- The outer sheet has slits. While the sun moves, the light of each slit wanders over the inner sheet, a few centimetres
  behind it. Each picture has its own strips there, and only its own sun reaches them.
- The sun is a disc and not a point. At 4 metres it blurs everything by about 4 centimetres. That melts the slits into
  a smooth picture, and it is also why small print does not work.
- On other days the pictures come back at a slightly different minute and height. The page works out how much.

![The sun at the same hour of every day of the year draws a figure eight, one for each hour.](docs/year.png)

*The sun at 11:30 of every day of a year in Bucharest, and faintly at the other hours of the day. The picture comes on the days in yellow.*

The idea of layers that cast several pictures is not new. Baran and others built small ones, tried them in the sun and
suggested windows like this in [Manufacturing Layered Attenuators for Multiple Prescribed Shadow
Images](https://cs.dartmouth.edu/~wjarosz/publications/baran12manufacturing.html) (2012). Digital sundials use slits in
much the same way. Sunreel makes it something that anybody can design for their own window and see before it is built.

## Try it

This needs a Mac with an Apple chip. The first script fetches Blood 0.0.22, wasi-sdk 35 (together about 300 MB) and the
packages of Fletch. It checks them, puts them in `.tools` and `.blood`, and leaves the rest of your computer alone.

```sh
tools/setup.sh
tools/web.sh
python3 -m http.server --bind 127.0.0.1 --directory build
```

Now open http://127.0.0.1:8000/web/. Add `?backend=webgl2` or `?backend=webgpu` to choose how it is drawn. The address
of the page holds the whole design, so it can be shared. `build/web` is ready for any web server.

The tests run with `tools/blood.sh test --release`.

## In Blood

```blood
let to_sun = sunreel.sun_at(days, 48.86, 2.35).seen_from(180.0)
let .Some(screen) = window.screen([sunreel.Moment { to_sun: to_sun, picture: 0u32 }], pictures, wish) else { return }
let file = screen.inner_sheet().svg("My window")
```

## Try it with two sheets of film

The page gives you a test kit, a PDF for A4. Print your first two pictures on clear film, hold them 10 mm apart in the sun
and turn them a little by hand. One picture goes and the other comes, without waiting for the sun. A sheet that sits a
little to the side does no harm here. It only changes how far you turn.

A whole window has thousands of holes, often more than 30,000. That is too many to cut, so its sheets come as a PDF in real
size too, black where no light may pass. SVG and DXF are there for small pieces.

## In JavaScript

```js
const screen = design({ place, window, pictures: [{ at: new Date("2027-02-14T17:00+02:00"), image }] });
const file = screen.inner.pdf();
```

The package in [js](js) holds the calculation without the drawing, for browsers and Node. `tools/js.sh` puts it together
in `build/js`, and `node --test js/test.mjs` tests it. It is on npm as [sunreel](https://www.npmjs.com/package/sunreel).

## What is where

| Folder | What it does |
|---|---|
| `packages/sunreel` | The sun, the two sheets, their files, and the light that bounces through the room. |
| `packages/room` | The room, its furniture and the drawing. |
| `examples/web`, `web` | The page. `engrave.mjs` prints its pictures as grain, `figures.mjs` moves them. |
| `examples/js`, `js` | The package for JavaScript. |
| `bench` | Compares where the sun stands, and when it rises, with NASA and with other packages. |
| `examples/proof` | Draws the wall with nothing but exact rays, to check the live room against. |

All tests run on GitHub for every pull request, see [tests.yml](.github/workflows/tests.yml).

## What was checked

- The sun stands where NASA says, within 0.0005 degrees from 1973 to 2025, once it is one degree up and not right at the poles. See [below](#how-exact-the-sun-is).
- Rays from random points of the sun's disc, shot through both sheets, draw the pictures that were asked for. The same
  holds for sheets drawn from the cuts of the files alone, with all their bridges.
- As much light arrives in the room as comes through the screen, and bounces neither lose nor add any.
- The live wall was compared with exact rays at three moments. The likeness (correlation) was 0.94 to
  0.96. The rest is the bounced light, the armchair and the way the picture is brightened, which exact rays leave out.
- The files of the JavaScript package were checked on their own: rays sent through nothing but the holes of both SVG files
  draw the pictures with a likeness of 0.96, neither mirrored nor mixed up.
- The test kit was printed to pixels at 600 dpi and turned in simulated sun. Both pictures came out, one at a time, and also
  with the sheets 1 mm to the side, a quarter of a degree crooked and 11 mm apart. No printed kit was tried yet.

## How exact the sun is

Compared with [NASA's Horizons](https://ssd.jpl.nasa.gov/horizons/) at 7,695 moments from 1973 to 2025 and 60 places that
were drawn at random, with the sun at least one degree up and without the last degrees near the poles:

| | mean error | worst error | calls per second | with a new place in every call | on days never asked for | ms to start |
|---|---|---|---|---|---|---|
| **sunreel** | 0.00005° | 0.00021° | 9,219,000 | 6,715,000 | 6,114,000 | 1.26 |
| swisseph-wasm 1.1.0 | 0.00009° | 0.00059° | 88,000 | 68,000 | 77,000 | 11.55 |
| js-ephemeris-lite 1.5.0 | 0.00011° | 0.00040° | 24,000 | 18,000 | 23,000 | 30.41 |
| @astrologer/ephemera 1.4.0 | 0.00012° | 0.00045° | 520,000 | 501,000 | 492,000 | 11.73 |
| nrel-spa 2.2.0 | 0.00012° | 0.00044° | 196,000 | 171,000 | 159,000 | 4.78 |
| solar-spa 3.0.0 | 0.00012° | 0.00044° | 225,000 | 202,000 | 180,000 | 5.61 |
| sunrise-sunset-js 4.0.0 | 0.00012° | 0.00044° | 192,000 | 155,000 | 154,000 | 2.92 |
| open-ephemeris 0.2.0 | 0.00019° | 0.00060° | 68,000 | 58,000 | 56,000 | 10.73 |
| @astronomy-bundle/sun 9.38.0 | 0.00100° | 0.00299° | 13,000 | 13,000 | 13,000 | 7.51 |
| caelus 0.29.0 | 0.00100° | 0.00296° | 11,000 | 10,000 | 10,000 | 23.58 |
| @openwaters/almanac 0.16.1 | 0.00102° | 0.00299° | 502,000 | 484,000 | 408,000 | 9.51 |
| astronomy-engine 2.1.19 | 0.00102° | 0.00299° | 294,000 | 243,000 | 236,000 | 5.24 |
| @ricemath/solar 0.1.2 | 0.00103° | 0.00297° | 197,000 | 183,000 | 163,000 | 4.63 |
| @tubular/astronomy 3.5.6 | 0.00190° | 0.00398° | 124,000 | 113,000 | 100,000 | 207.72 |
| @observerly/astrometry 0.79.0 | 0.00220° | 0.00511° | 64,000 | 57,000 | 56,000 | 20.21 |
| astronomy-bundle 7.7.7 | 0.00231° | 0.00545° | 49,000 | 47,000 | 11,000 | 10.56 |
| meeusjs 1.0.4 | 0.00252° | 0.01023° | 397,000 | 379,000 | 379,000 | 2.12 |
| sun-position_grena3 1.1.1 | 0.00310° | 0.00970° | 897,000 | 774,000 | 851,000 | 8.85 |
| suncalc 2.1.4 | 0.00410° | 0.01530° | 4,185,000 | 4,018,000 | 3,201,000 | 1.65 |
| @ifc-lite/solar 1.15.7 | 0.00479° | 0.01777° | 3,908,000 | 3,644,000 | 3,140,000 | 2.03 |
| @litejs/sun 26.8.0 | 0.00479° | 0.01777° | 839,000 | 693,000 | 869,000 | 1.40 |
| suncalc3 2.0.5 | 0.31492° | 0.53037° | 5,417,000 | 5,183,000 | 4,654,000 | 1.64 |
| suncalc2 1.8.1 | 0.31492° | 0.53037° | 5,327,000 | 5,071,000 | 4,520,000 | 1.33 |
| suncalc-ts 3.1.2 | 0.31492° | 0.53037° | 5,356,000 | 5,030,000 | 4,454,000 | 1.10 |
| @math.gl/sun 4.1.1 | 0.32690° | 0.54255° | 5,345,000 | 5,181,000 | 4,432,000 | 1.64 |

Node 26 on an Apple M3 Pro. [bench/sun.mjs](bench/sun.mjs) draws new places and moments every time, so your numbers will
differ a little, and [bench/rivals.mjs](bench/rivals.mjs) shows how each package was asked. Is one missing, or could one do
better? Please tell us. What to know about the numbers:

- **You will not see the difference on a wall.** The sun is 0.53 degrees wide, and most of these are good enough for that.
- In four other draws Sunreel was first in both errors too.
- The first eight are all excellent. Part of what the seven after Sunreel are off, above all near the poles, is one small thing: the
  axis of the Earth wobbles by some metres, and NASA measures the azimuth from where it really points. Sunreel does the
  same with the mean place of the axis.
- Sunreel's path of the sun is fitted to Horizons, and Horizons is the measure here, which helps it a little. The moments of
  the comparison were not used for the fit.
- Most of the others leave out one thing: the Earth does not turn as evenly as a clock. Sunreel has a table of that.
  `nrel-spa`, `solar-spa` and `sunrise-sunset-js` can be told, and were told NASA's own value each time. Left alone they
  are 0.001 degrees off. How the Earth will turn in the future is unknown to everybody, so the comparison ends with 2025.
- Where a package can leave out the air, it was compared without it. `suncalc` and `@openwaters/almanac` cannot, and Sunreel was
  measured with it too, as most will use it.
  Near the horizon, real air bends the light by up to some tenths of a degree more or less than any formula says.
- `suncalc2`, `suncalc3`, `suncalc-ts` and `@math.gl/sun` use the method of the first `suncalc`. That one has become
  much more exact since. `sun-position_grena3` is made for 2010 and later, and was only asked about that.
- **Sunreel is the fastest once it runs, and the second fastest to start.** The last column is how long a new program takes to
  load a package and get answers about two different years, for Sunreel with `"sunreel/sun.js"`. The whole package,
  `"sunreel"`, takes about 0.6 ms more. Sunreel takes 1.26 ms, and only `suncalc-ts` is
  faster, with 1.10 ms. That one is 0.31 degrees off, which is beside the sun. The next that is not, `@litejs/sun`,
  takes 1.40 ms, and the quickest that is less than 0.001 degrees off, `sunrise-sunset-js`, 2.92 ms.
- It works out its first 32 answers one by one. Whoever asks about more days gets whole years at once, first one, then two,
  four and so on, until all 150 are there. That takes some milliseconds in all. So with very many questions, each about
  another day, Sunreel is up to 6 ms behind `suncalc-ts` at first, and ahead somewhere between 100,000 and 150,000.
- "On days never asked for" is for 700 questions, each nine days after the one before and about another place. A package that
  works things out ahead may have done so by then.
- The calls per second are for about 130 questions about one place before the next. With a new place in every call, the
  lead is smaller: 6.7 million against 5.2 million of `suncalc3`. Many of the others do much more: the moon, the
  planets, sunrise and sunset.
- Not compared: `sun-position`, which has to load time zones from the internet first, more packages with the same Swiss
  Ephemeris inside, services that need a key, and libraries that give only the parts to work it out yourself.

### Sunrise and sunset

21 of the packages also say when the sun rises and sets. Here they are at 60 places between 60° south and 60° north, 960 times from 1973
to 2025. NASA's data says when the middle of the sun is 50 minutes of arc under the horizon, and that is what almanacs call
sunrise and sunset:

| | mean error | worst error | days per second |
|---|---|---|---|
| **sunreel** | 0.01 s | 0.07 s | 231,000 |
| js-ephemeris-lite 1.5.0 | 0.02 s | 0.12 s | 8,270 |
| swisseph-wasm 1.1.0 | 0.25 s | 0.81 s | 746 |
| @astrologer/ephemera 1.4.0 | 0.25 s | 0.81 s | 23,000 |
| @openwaters/almanac 0.16.1 | 0.25 s | 0.78 s | 9,180 |
| open-ephemeris 0.2.0 | 0.25 s | 0.79 s | 8,220 |
| astronomy-engine 2.1.19 | 0.25 s | 0.78 s | 20,000 |
| @ricemath/solar 0.1.2 | 0.76 s | 2.06 s | 72,200 |
| @observerly/astrometry 0.79.0 | 0.78 s | 2.11 s | 990 |
| solar-spa 3.0.0 | 0.79 s | 2.10 s | 56,100 |
| nrel-spa 2.2.0 | 0.79 s | 2.10 s | 30,300 |
| sunrise-sunset-js 4.0.0 | 0.80 s | 2.23 s | 53,200 |
| astronomy-bundle 7.7.7 | 0.85 s | 2.78 s | 4,370 |
| @astronomy-bundle/sun 9.38.0 | 1.06 s | 4.12 s | 2,090 |
| suncalc 2.1.4 | 1.11 s | 5.62 s | 161,000 |
| @ifc-lite/solar 1.15.7 | 1.19 s | 5.17 s | 71,500 |
| @litejs/sun 26.8.0 | 1.22 s | 5.58 s | 144,000 |
| @tubular/astronomy 3.5.6 | 29.80 s | 32.76 s | 1,860 |
| suncalc2 1.8.1 | 78.28 s | 196.36 s | 1,100,000 |
| suncalc3 2.0.5 | 78.28 s | 196.36 s | 484,000 |
| suncalc-ts 3.1.2 | 78.28 s | 196.36 s | 1,090,000 |

- **Nobody needs hundredths of a second here.** Real air and real hills shift the sunrise by far more. It only shows that nothing is
  missing in the calculation.
- **Sunreel is the most exact, and not the fastest.** The three that are faster use the method of the first `suncalc`, and are more than a
  minute off on average. Among the other 18 it is the fastest.
- All of them do different amounts of work for a day. Sunreel gives nine times, from the end of the night to the next, and some
  others only these two.
- Those with 0.25 seconds do nothing wrong: they leave out that the Earth does not turn evenly. `@tubular/astronomy` gives whole
  minutes, and `@astronomy-bundle/sun` takes the sun as wide as it is on the day, which makes up to two seconds.
- The places are near Greenwich, within 30 degrees, so that all packages mean the same day.
- [bench/times.mjs](bench/times.mjs) measures it, and [bench/risers.mjs](bench/risers.mjs) shows how each package was asked.

[tools/sun-table.mjs](tools/sun-table.mjs) makes the table from NASA's data. It should be run again once in a few years.

## Limits

- Nobody has built a full-size window from these files yet, and nobody has printed the kit. Try the kit first.
- The sheets are taken as infinitely thin. Light that bends at narrow slits is not counted. For slits of about a
  millimetre and a few centimetres of distance that is small, but it is there.
- The slits repeat, so the pictures come back some hours earlier and later. The page says when.
- It takes a clear sky. In summer a high sun only reaches the floor through a window that looks south.
- More pictures mean narrower slits and less light, and the sheets must be lined up more exactly. In a simulated window of
  1.4 x 1.3 m, one sheet 1 mm to the side did nothing to one picture, blurred two, and ruined eight.
- A window does with one picture what a stencil does more simply and brighter. Two sheets pay off for several pictures, or
  for one that should only show at its time.
- The room is a box with some furniture, not yours. Furniture is not counted when the pictures are placed.
- Tried in Chrome with WebGPU and WebGL 2 on a Mac, in Firefox with WebGL 2 on a Mac, and in Safari in the simulators of an iPad and an
  iPhone. Real phones and slower devices have not been tried.

## Contributing

Contributions are welcome, and every pull request is reviewed by a person, one by one. [CONTRIBUTING.md](CONTRIBUTING.md)
says where help counts most and how to start. The page can be changed without Blood and on any computer.

## Licence

[MIT](LICENSE). The finished page contains parts of Blood and Fletch, which are MIT as well. Their notices are in
[licences](licences), and `tools/web.sh` puts them next to the page as `licences.txt`. The letters are a reduced copy of
IBM Plex Mono under the SIL Open Font License, made with `tools/font.py`. The sign of [indie.md](https://indie.md/), who sponsor
Sunreel, is redrawn from [their repository](https://github.com/indie-tm/indie.md), which is MIT.
