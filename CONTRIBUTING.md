# Contributing

Contributions are welcome: code, corrections, ideas, and above all news from real windows.

**Every pull request is reviewed by [Petru Popa](https://github.com/Zetta360), one by one.** Nothing goes in without that
review. It can take a while, and some things will be declined. If they are, you will hear why.

## Where help counts most

- **Build one.** Nobody has made a full-size window from these files yet. Cut or print a small piece, hold it into the
  sun and show what happens. A photo and the measurements are worth more than any code, also if it does not work.
- **Use it from other languages.** The calculation in `packages/sunreel` needs only mathematics and no graphics. A
  small package for JavaScript would let anybody use it in their own page or program.
- **Real sheets.** The sheets are taken as infinitely thin, and light does not bend at the slits. Material thickness and
  the width of a laser cut are missing too.
- **Other computers.** The scripts only know Macs with an Apple chip. Blood exists for Linux and Windows as well.
- **Other browsers.** Firefox, real phones and slower graphics chips have not been tried.

## How to go about it

1. For anything larger than a small fix, [open an issue](https://github.com/Zetta360/sunreel/issues/new) first, so that
   nobody works for nothing.
2. Fork the project and make a branch.
3. Change one thing in each pull request. Small ones are reviewed sooner.
4. Check your change, see below, and write in the pull request what you checked and what you did not.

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
narrow as a phone, and with `?backend=webgl2` in the address too.

## Changing the calculation or the room

This needs a Mac with an Apple chip for now. The first script loads about 300 MB into the folder of the project and
changes nothing else on your computer.

```sh
tools/setup.sh
tools/blood.sh test --release
tools/web.sh
```

All tests have to pass. If you change what the sun or the sheets do, add a test that fails without your change.

## What a change should keep

- **It stays honest.** The page and the README say what was checked and what was not. Please do the same.
- **It stays small.** No new dependency if a few lines will do.
- **It stays free to use.** Your contribution comes under the [MIT licence](LICENSE) of the project. Only bring in code,
  fonts and pictures that allow this, and say where they are from.

And be kind to each other.
