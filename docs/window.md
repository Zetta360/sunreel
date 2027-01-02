# The sun writes on your wall

**[Open it in the browser ↗](https://zetta360.github.io/sunreel/)** or [watch the film](https://zetta360.github.io/sunreel/film.mp4), 51 seconds with sound.

You write a word, draw a small film, or choose a clock. Sunreel works out two sheets with narrow slits for your window.
At 11:30 the sun writes HELLO on the wall behind the room, an hour later SUN, and in between there are only patches of
light, as under a tree. There is no projector and no power.

**This is a simulation.** Nobody has printed the kit or built a full-size window yet. If you do, [please show us](https://github.com/Zetta360/sunreel/issues/new).

![Two words woven into one sheet of strips. Where the light falls, only HELLO is left.](sheet.png)

*Two words in one sheet. Where the light falls through the slits, only one of them is left.*

## How it works

- The sun is far away, so all its light comes in parallel. Each point of the window lights exactly one point of the room.
  So a picture on the wall can be followed back to the window, for the place, day and minute that you choose.
- The outer sheet has slits. While the sun moves, the light of each slit wanders over the inner sheet, a few centimetres
  behind it. Each picture has its own strips there, and only its own sun reaches them.
- The sun is a disc and not a point. At 4 metres it blurs everything by about 4 centimetres. That melts the slits into
  a smooth picture, and it is also why small print does not work.
- On other days the pictures come back at a slightly different minute and height. The page works out how much.

![The sun at the same hour of every day of the year draws a figure eight, one for each hour.](year.png)

*The sun at 11:30 of every day of a year in Bucharest, and faintly at the other hours of the day. The picture comes on the days in yellow.*

The idea of layers that cast several pictures is not new. Baran and others built small ones, tried them in the sun and
suggested windows like this in [Manufacturing Layered Attenuators for Multiple Prescribed Shadow
Images](https://cs.dartmouth.edu/~wjarosz/publications/baran12manufacturing.html) (2012). Digital sundials use slits in
much the same way. Sunreel makes it something that anybody can design for their own window and see before it is built.

## Try it with two sheets of film

The page gives you a test kit, a PDF for A4. Print your first two pictures on clear film, hold them 10 mm apart in the sun
and turn them a little by hand. One picture goes and the other comes, without waiting for the sun. A sheet that sits a
little to the side does no harm here. It only changes how far you turn.

A whole window has thousands of holes, often more than 30,000. That is too many to cut, so its sheets come as a PDF in real
size too, black where no light may pass. SVG and DXF are there for small pieces.

The page makes all these files. With the package for JavaScript, [`design` and `testKit`](../js/README.md#a-heart-on-the-wall-at-five-in-the-afternoon) do.

## In Blood

```blood
let to_sun = sunreel.sun_at(days, 48.86, 2.35).seen_from(180.0)
let .Some(screen) = window.screen([sunreel.Moment { to_sun: to_sun, picture: 0u32 }], pictures, wish) else { return }
let file = screen.inner_sheet().svg("My window")
```

## What was checked

- Rays from random points of the sun's disc, shot through both sheets, draw the pictures that were asked for. The same
  holds for sheets drawn from the cuts of the files alone, with all their bridges.
- As much light arrives in the room as comes through the screen, and bounces neither lose nor add any.
- The live wall was compared with exact rays at three moments. The likeness (correlation) was 0.94 to
  0.96. The rest is the bounced light, the armchair and the way the picture is brightened, which exact rays leave out.
- The files of the JavaScript package were checked on their own: rays sent through nothing but the holes of both SVG files
  draw the pictures with a likeness of 0.96, neither mirrored nor mixed up.
- The test kit was printed to pixels at 600 dpi and turned in simulated sun. Both pictures came out, one at a time, and also
  with the sheets 1 mm to the side, a quarter of a degree crooked and 11 mm apart. No printed kit was tried yet.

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
