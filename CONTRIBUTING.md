# Contributing

Contributions are welcome: code, corrections, ideas, and above all news from real windows.

**Every pull request is reviewed by [Petru Popa](https://github.com/Zetta360), one by one.** Nothing goes in without that
review. It can take a while, and some things will be declined. If they are, you will hear why.

## Where help counts most

- **Build one.** Nobody has tried this in real sun yet. Print the test kit from the page on clear film, hold it into the
  sun and show what happens. A photo and the measurements are worth more than any code, also if it does not work.
- **Build something with it.** The package in `js` brings the calculation to any page or program. Tell us what is missing
  when you use it.
- **Real sheets.** The sheets are taken as infinitely thin, and light does not bend at the slits. Material thickness and
  the width of a laser cut are missing too.
- **Other computers.** The scripts only know Macs with an Apple chip. Blood exists for Linux and Windows as well.
- **Other devices.** Real phones and slower graphics chips have not been tried.

## How to go about it

1. For anything larger than a small fix, [open an issue](https://github.com/Zetta360/sunreel/issues/new) first, so that
   nobody works for nothing.
2. Fork the project and make a branch.
3. Change one thing in each pull request. Small ones are reviewed sooner.
4. Check your change, see below, and write in the pull request what you checked and what you did not.

## What is where

| Folder | What it does |
|---|---|
| `packages/sunreel` | The sun, the two sheets, their files, and the light that bounces through the room. |
| `packages/room` | The room, its furniture and the drawing. |
| `examples/web`, `web` | The page. `engrave.mjs` prints its pictures as grain, `figures.mjs` moves them. |
| `examples/js`, `js` | The package for JavaScript. |
| `bench` | Compares where the sun stands, and when it rises, with NASA and with other packages. |
| `examples/proof` | Draws the wall with nothing but exact rays, to check the live room against. |

## Changing the page

You need neither Blood nor a Mac for that. The finished program comes from the public page:

```sh
git clone https://github.com/Zetta360/sunreel
cd sunreel
git clone --depth 1 --branch gh-pages https://github.com/Zetta360/sunreel build/web
cp web/* build/web/
python3 -m http.server --bind 127.0.0.1 --directory build
```

Open http://127.0.0.1:8000/web/, and copy the files again after every change. Look at it in a wide window and in one as
narrow as a phone, and with `?backend=webgl2` in the address too. On a Mac with Chrome and Node 22 or newer,
`node tools/page-test.mjs` does a part of that for you, and with `--firefox` in Firefox too.

## Changing the calculation or the room

This needs a Mac with an Apple chip for now. The first script loads about 300 MB into the folder of the project and
changes nothing else on your computer.

```sh
tools/setup.sh
tools/blood.sh test --release
tools/web.sh
tools/js.sh
node --test js/test.mjs
node js/fuzz.mjs
node tools/page-test.mjs
```

All tests have to pass. If you change what the sun or the sheets do, add a test that fails without your change.

## Changing the package without a Mac

For `js/index.js`, `js/times.js` and the tests you need only Node 20 or newer. The finished programs come from npm, from version 0.2.0 on:

```sh
npm pack sunreel
mkdir -p build/js
tar -xzf sunreel-*.tgz -C build/js --strip-components 1
node tools/index-js.mjs build/js
node --test js/test.mjs
```

Repeat the last two lines after every change. `js/sun.js` is put together with a program in Blood, so changes to it are only tested
on a Mac, or by GitHub in your pull request.

## What happens with your pull request

GitHub builds everything and runs all these tests. It takes some minutes, and for your first contribution it only starts
after a click of the reviewer. A red cross is no drama: open "Details" and it says what went wrong. Green does not mean
accepted. The tests know if the page works, and not if a change is good. That is what the review is for.

## Releases on npm

Only for those who may publish. Set the new version in `js/package.json`, say in `CHANGELOG.md` what changed, and merge it. Then, from a clean copy of `main`:

1. `node tools/release.mjs` builds and checks everything, and ends with "GO" or "NO GO". With a "NO GO" nothing goes out.
2. What no program can check: does each sentence on the page and in the guides still hold? Is everything that was not tried still named?
3. `npm publish`, in `build/js`. In `js` itself npm refuses, because that folder is not finished.
4. The files of `build/web` go to the branch `gh-pages`.
5. `gh release create v0.3.0 --title 0.3.0`, with the right number and what `CHANGELOG.md` says about it.
6. `node tools/release.mjs --after` looks if npm, the page and GitHub give away what was built here.

## What a change should keep

- **It stays honest.** The page and the README say what was checked and what was not. Please do the same.
- **It stays small.** No new dependency if a few lines will do.
- **It stays free to use.** Your contribution comes under the [MIT licence](LICENSE) of the project. Only bring in code,
  fonts and pictures that allow this, and say where they are from.

And be kind to each other.
