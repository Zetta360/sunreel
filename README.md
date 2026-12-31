<a href="https://zetta360.github.io/sunreel/"><img src="docs/page.jpg" alt="Sunreel: the sun writes HELLO on the wall of a dark room, simulated. Beside it the words, and the day as a curve."></a>

# Sunreel

**Tell the sun what to draw on your wall, and at what time.** Two dark sheets in the window do the rest.

**[Open it in the browser ↗](https://zetta360.github.io/sunreel/)** or [watch the film](https://zetta360.github.io/sunreel/film.mp4), 51 seconds with sound.

You write a word, draw a small film, or choose a clock. Sunreel works out two sheets with narrow slits for your window.
At 11:30 the sun writes HELLO on the wall behind the room, an hour later SUN, and in between there are only patches of
light, as under a tree. There is no projector and no power. The page shows it live in a room, with beams in the air and
light that bounces off walls and floor, and gives you both sheets as files to print, and a small kit to try first.

![Two words woven into one sheet of strips. Where the light falls, only HELLO is left.](docs/sheet.png)

*Two words in one sheet. Where the light falls through the slits, only one of them is left.*

Written in [Blood](https://github.com/anomalyco/blood) with the engine [Fletch](https://github.com/jonathanperis/fletch).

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
in `build/js`, and `node --test js/test.mjs` tests it. It is not on npm yet.

## What is where

| Folder | What it does |
|---|---|
| `packages/sunreel` | The sun, the two sheets, their files, and the light that bounces through the room. |
| `packages/room` | The room, its furniture and the drawing. |
| `examples/web`, `web` | The page. `engrave.mjs` prints its pictures as grain, `figures.mjs` moves them. |
| `examples/js`, `js` | The package for JavaScript. |
| `bench` | Compares where the sun stands with NASA and with others. |
| `examples/proof` | Draws the wall with nothing but exact rays, to check the live room against. |

## What was checked

- The sun stands where NASA says, within 0.0005 degrees from 1973 to 2050. See [below](#how-exact-the-sun-is).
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

Compared with [NASA's Horizons](https://ssd.jpl.nasa.gov/horizons/) at 7,634 moments from 1973 to 2050 and 60 places that
were drawn at random:

| | mean error | worst error | calls per second |
|---|---|---|---|
| **sunreel** | 0.00008° | 0.00048° | 8,799,000 |
| suncalc 2.1.4 | 0.00432° | 0.01591° | 4,490,000 |
| @litejs/sun 26.8.0 | 0.00434° | 0.01751° | 878,000 |
| astronomy-engine 2.1.19 | 0.00097° | 0.00293° | 278,000 |
| nrel-spa 2.2.0 | 0.00146° | 0.00747° | 189,000 |
| nrel-spa, told NASA's air | 0.00099° | 0.00309° | 187,000 |
| nrel-spa, told the air and how the Earth turned at each moment | 0.00011° | 0.00055° | 186,000 |

Node 26 on an Apple M3 Pro. [bench/sun.mjs](bench/sun.mjs) draws new places and moments every time, so your numbers will
differ a little. What to know about them:

- **You will not see the difference.** The sun is 0.53 degrees wide. For a picture on a wall, all of these are good enough.
- Most of the gain is one thing that others leave to you: the Earth does not turn as evenly as a clock. Sunreel has a table
  of that. How it will turn in the future is unknown to everybody. The table ends in 2027 and stays there, as NASA's does.
- Sunreel's path of the sun is fitted to Horizons, and Horizons is the judge here. The moments of the comparison were not
  used for the fit, and `astronomy-engine` and `nrel-spa` are closest to it among the others too.
- Near the horizon, real air bends the light by up to some tenths of a degree more or less than any of these say.
- Above 60 degrees of latitude the last row and Sunreel are off by the same amount at the same moments.
- The speed is for days that were asked for before. The first question about a new stretch of eight days takes about 16
  millionths of a second. `suncalc` is smaller and does more: moon, sunrise and sunset.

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
- Tried in Chrome with WebGPU and WebGL 2 on a Mac, and in Safari in the simulators of an iPad and an iPhone. Firefox and slower devices
  have not been tried.

## Contributing

Contributions are welcome, and every pull request is reviewed by a person, one by one. [CONTRIBUTING.md](CONTRIBUTING.md)
says where help counts most and how to start. The page can be changed without Blood and on any computer.

## Licence

[MIT](LICENSE). The finished page contains parts of Blood and Fletch, which are MIT as well. Their notices are in
[licences](licences), and `tools/web.sh` puts them next to the page as `licences.txt`. The letters are a reduced copy of
IBM Plex Mono under the SIL Open Font License, made with `tools/font.py`.
