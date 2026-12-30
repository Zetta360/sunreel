# Daylight Room

Furnished rooms with real daylight, in the browser and on a Mac. Written in [Blood](https://github.com/anomalyco/blood)
with the engine [Fletch](https://github.com/jonathanperis/fletch).

![A living room in the late afternoon](docs/living-room.jpg)

You describe a room in a few lines: its size, its windows and what stands in it. The library works out once how the light
of the sky and the sun spreads through it, bounce by bounce, for every hour of the day. That takes a few minutes and
gives a file of about one megabyte. With it, a browser can show the room at any time of day at full speed.

[Look around in both rooms](https://zetta360.github.io/daylight-room/)

![A reading room around noon](docs/reading-room.jpg)

## A room

```blood
let plan = room.Plan {
    wide: 4.0f32,
    deep: 3.5f32,
    high: 2.6f32,
    openings: [
        room.Opening.window(.South, 1.0f32, 1.8f32, 0.8f32, 1.4f32),
        room.Opening.door(.West, 2.3f32, 0.9f32, 2.05f32),
    ],
    things: [
        room.Thing.new(.Sofa, 2.0f32, 0.5f32, 0.0f32),
        room.Thing.new(.Rug, 2.0f32, 1.7f32, 0.0f32),
        room.Thing.new(.Plant, 3.6f32, 3.1f32, 0.0f32),
    ],
    place: room.Place { latitude: 48.0f32, tilt: 23.4f32, first_hour: 6u32, last_hour: 20u32 },
}
```

Everything is in metres. X runs from west to east and Z from north to south, both from the corner of the room. A thing
stands on its middle and faces south until you turn it. There are sofas, armchairs, tables, rugs, bookshelves, plants
and vases, and every size and colour can be changed. [examples/rooms](examples/rooms/rooms.blood) has the two rooms above.

Work out the light and keep the file:

```blood
let effort = daylight.Effort { draft: 256u32, final: 8192u32, bounces: 20u32 }
let (bytes, _) = provide { std.tasks.PoolTasks } { plan.light(effort)? }
```

Then draw the room, inside any canvas of Fletch:

```blood
let r = room.Room.load(move plan, move book, 1600u32, 1000u32, 4u32, 1024u32)?
let _ = r.set_hour(16.5f32)
r.draw(room.look(eye, target, 58.0f32), .Baked, r.exposure(), 5.0f32)
```

`book` is what `room.Book.read` makes of the file. `Room.load` refuses the light of another room.

## Try it

This needs a Mac with an Apple chip. The first script fetches Blood 0.0.22, wasi-sdk 35 (together about 300 MB) and the
packages of Fletch. It checks them, puts them in `.tools` and `.blood`, and leaves the rest of your computer alone.

```sh
tools/setup.sh
tools/web.sh
python3 -m http.server --bind 127.0.0.1 --directory build
```

Now open http://127.0.0.1:8000/web/. Add `?room=reading&time=9:15` to start in the other room or at another time, and
`backend=webgl2` or `backend=webgpu` to choose how it is drawn. `build/web` is the whole page, ready for any web server.

To put a room into a page of your own, use [web/viewer.mjs](web/viewer.mjs):

```js
const room = await openRoom({ canvas, which: 0, light: await fetchLight("./living.bin.gz"), width: 1600, height: 1000 });
room.draw({ eye: [4.6, 1.55, 3.9], at: [1.9, 0.85, 1.0], fov: 58, hour: 16.5 });
```

The same rooms in a window on the Mac:

```sh
gunzip -k -c web/living.bin.gz > build/living.bin
tools/blood.sh build room_mac.main --release -o build/room_mac
LIGHT_FILE=build/living.bin build/room_mac
```

After you change a room, its light has to be worked out again:

```sh
tools/blood.sh build room_light.main --release --opt 3 -o build/room_light
ROOM=0 LIGHT_FILE=build/living.bin LIGHT_FINAL=8192 build/room_light
gzip -9 -c build/living.bin > web/living.bin.gz
```

Leave `LIGHT_FINAL` out for a quicker and grainier draft. The tests run with `tools/blood.sh test --release`.

## What is where

| Folder | What it does |
|---|---|
| `packages/daylight` | Works out how light spreads. Knows nothing about rooms or Fletch, only triangles. |
| `packages/room` | The plan, the furniture, the light file, the time of day and the drawing. |
| `examples/rooms` | The two rooms. |
| `examples/light` | Works out their light. |
| `examples/mac`, `examples/web` | Show them on a Mac and in the browser. |
| `web` | The page around it: walking around, the time of day, and fewer pixels for slow devices. |
| `tools` | Setup, building the page, and measuring speed and light files. |

## How the light works

- Every spot of the walls, floor and ceiling and every corner of the furniture looks around in thousands of directions
  and adds up what it sees. Doing that again with the result adds the next bounce.
- Sky, ground and the sun at each full hour are kept apart. Light adds up, so any hour is their sum, each times its
  own colour. Between two full hours the picture blends from one to the next.
- The sun that falls directly on something is not in the file. It is drawn live, so its edges are sharp and always in
  the right place.
- The tests compare the result with the textbook formula for light through a hole, check that no light is lost or made
  up, and check that it lands where it was worked out.

## Limits

- Rooms are rectangular, with up to 4 windows and closed doors. There is no lamp light, only daylight.
- Windows have no glass, and outside there is only sky and a hazy horizon.
- Nothing can move without working out the light again.
- Sun and sky are a believable clear day for a latitude and a season, not measured weather.
- Between full hours the light is a blend. In the living room, 95 % of the places on walls, floor and ceiling were within
  10 % of the exact light at half hours, and within 22 % at 17:30, when the sun is low.
- On an M3 Pro both rooms run at 60 frames a second at 3200 x 2000, in Chrome with WebGPU and with WebGL2. Loading the
  next hour takes 7 to 19 ms of one frame. Safari was only tried in the simulator of an iPad, which says nothing about
  speed. Firefox and slower devices have not been tried.
- The first visit loads 1.2 MB for the living room and 1.8 MB for the reading room, 2.5 MB for both, if the server
  compresses scripts and `.wasm`.
- Fletch is a beta and Blood is young. Both are pinned to exact versions.

## Licence

[MIT](LICENSE). The finished page contains parts of Blood and Fletch, which are MIT as well. Their notices are in
[licences](licences), and `tools/web.sh` puts them next to the page as `licences.txt`.
