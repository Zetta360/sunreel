# What changed

## 0.3.1

Better:

- `null` instead of the options gets an error that says what is missing, and so does a value that cannot even be written down, such as a
  symbol. Before, JavaScript's own error came up, which helps nobody.
- All functions were tried with millions of wrong, extreme and random questions. Nothing else broke.

Nothing that worked in 0.3.0 works differently.

## 0.3.0

New:

- `sunReaches({ from, hours, facing, tilt, houses, skyline }, place)`: from when to when the sun reaches a window, a garden or a solar
  panel, past the houses, trees and hills around it, for a day or a whole year.

Better:

- `sunTimes` is almost twice as fast. Its times are the same, to the last or last but one millisecond.

Nothing that worked in 0.2.0 works differently.

## 0.2.0

New, from one import, `"sunreel"`, or on their own from `"sunreel/times.js"`:

- `sunTimes(day, place)`: sunrise, sunset, noon, dawn, dusk, night and the golden hours of a day, also near the poles.
- `sunWhen({ from, height }, place)` and `sunWhen({ from, azimuth }, place)`: when the sun is at a height or in a direction.
- `sunOn(sun, { facing, tilt })`: how the sun meets a window, a wall or a solar panel.
- `sunVector(sun)`: the direction towards the sun for 3D programs.
- `sunAt(date, place, { air: false })`: without the bending of light in the air.

Better:

- Dates from another frame are taken as dates.
- `sunHours` stops at the end of 2099. Calls without any options, `room: null` and very wide or high pictures get an error that
  says what is wrong, or work.

Nothing that worked in 0.1.0 works differently.

## 0.1.0

The first release on npm.
