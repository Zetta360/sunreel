// Go or no go? Checks everything that has to be right before a release, and says what is not:
//
// node tools/release.mjs           before npm publish, in a clean copy of main. Takes about two minutes.
// node tools/release.mjs --after   after it: do npm, the public page and GitHub give away what was built here?
//
// It only reads and builds. It publishes nothing.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url)), read = (name) => readFileSync(join(root, name), "utf8"), { version } = JSON.parse(read("js/package.json"));
const PAGE = "https://zetta360.github.io/sunreel/", FILES = ["CHANGELOG.md", "LICENSE", "README.md", "index.d.ts", "index.js", "licences.txt", "package.json", "sun.d.ts", "sun.js", "times.d.ts", "times.js", "wasm.js"];
const results = [], say = (state, name, why = "") => { results.push(state); console.log(`${state.padEnd(7)} ${name}${why ? `: ${why}` : ""}`); };
/// A check gives nothing if all is well, or says what is not.
const check = async (name, look) => { try { const wrong = await look(); say(wrong ? "NO GO" : "ok", name, wrong || ""); } catch (x) { say("NO GO", name, x.message); } };
/// The end of what a program said if it failed, or nothing.
const run = (...command) => new Promise((done) => {
  const p = spawn(command[0], command.slice(1), { cwd: root, stdio: ["ignore", "pipe", "pipe"] }); let said = "";
  for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (said += d));
  p.on("error", (x) => done(x.message)); p.on("close", (code) => done(code ? said.trim().split("\n").slice(-15).join("\n") || `ended with ${code}` : ""));
});
const git = (...a) => spawnSync("git", a, { cwd: root, encoding: "utf8" }).stdout.trim();
const pack = (...more) => JSON.parse(spawnSync("npm", ["pack", "--json", ...more], { cwd: join(root, "build/js"), encoding: "utf8" }).stdout)[0];
const npm = async () => { const r = await fetch(`https://registry.npmjs.org/sunreel/${version}`); if (r.status !== 404 && !r.ok) throw new Error(`npm answers ${r.status}`); return r.ok ? r.json() : null; };

console.log(`sunreel ${version}\n`);
if (process.argv.includes("--after")) {
  await check("npm has what was built here", async () => { const there = await npm(); return !there ? "not there" : there.dist.shasum !== pack("--dry-run").shasum && "another content"; });
  await check("the public page is the one that was built here", async () => {
    const other = (await Promise.all(readdirSync(join(root, "build/web")).map(async (f) => {
      const r = await fetch(PAGE + f, { cache: "no-store" }), sum = (b) => createHash("sha256").update(b).digest("hex");
      return r.ok && sum(Buffer.from(await r.arrayBuffer())) === sum(readFileSync(join(root, "build/web", f))) ? null : f;
    }))).filter(Boolean);
    return other.length && `different: ${other.join(", ")}`;
  });
  await check("GitHub has the release", async () => !(await fetch(`https://api.github.com/repos/Zetta360/sunreel/releases/tags/v${version}`)).ok && `no v${version}`);
} else {
  await check("nothing is left uncommitted", () => git("status", "--porcelain"));
  await check("this is main as it is on GitHub", () => git("rev-parse", "HEAD") !== git("ls-remote", "https://github.com/Zetta360/sunreel.git", "refs/heads/main").split("\t")[0] && "another state");
  await check("the version is new", async () => (await npm()) && `${version} is on npm already`);
  await check("CHANGELOG.md says what is new", () => read("CHANGELOG.md").match(/^## (.*)$/m)[1] !== version && `it does not start with ${version}`);
  await check("every link inside the guides leads somewhere", () => {
    // As GitHub makes the address of a title.
    const titles = (file) => [...readFileSync(file, "utf8").matchAll(/^#+ (.*)$/gm)].map((m) => m[1].toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-")), lost = [];
    for (const guide of git("ls-files", "*.md").split("\n")) for (const [, link] of read(guide).replace(/```[\s\S]*?```/g, "").matchAll(/\]\(([^)\s]+)\)/g)) {
      // A link to this project on GitHub is checked here, because the page and npm need such ones.
      const near = link.replace(/^https:\/\/github\.com\/Zetta360\/sunreel(\/blob\/main\/|(?=#))/, "/"), [path, title] = near.split("#");
      if (/^https?:/.test(near)) continue;
      const file = path === "/" ? join(root, "README.md") : path.startsWith("/") ? join(root, path) : path ? resolve(root, dirname(guide), path) : join(root, guide);
      if (!existsSync(file) || (title && !titles(file).includes(title))) lost.push(`${guide}: ${link}`);
    }
    return lost.join(", ");
  });
  // Blood builds one thing at a time.
  await check("the package can be built", () => run("tools/js.sh"));
  await check("the page can be built", () => run("tools/web.sh"));
  await check("the package holds its 12 files and nothing else", () => { const is = pack("--dry-run").files.map((f) => f.path).sort(); return is.join() !== FILES.join() && is.join(", "); });
  const firefox = process.env.FIREFOX ?? "/Applications/Firefox.app/Contents/MacOS/firefox", seed = String(Date.now() % 1e9);
  await Promise.all([
    check("the tests in Blood", () => run("tools/blood.sh", "test", "--release")),
    check("the tests of the package", () => run("node", "--test", "js/test.mjs")),
    check(`a minute of trying to break it, with the seed ${seed}`, () => run("node", "js/fuzz.mjs", "60", seed)),
    (async () => {
      await check("the page in Chrome", () => run("node", "tools/page-test.mjs"));
      if (existsSync(firefox)) await check("the page in Firefox", () => run("node", "tools/page-test.mjs", "--firefox")); else say("OPEN", "the page in Firefox", "not on this computer. GitHub's tests open it there");
    })(),
  ]);
  await check("a stranger can install it and gets the right answer", async () => {
    const home = mkdtempSync(join(tmpdir(), "sunreel-"));
    try {
      const { filename } = pack("--pack-destination", home), at = { cwd: home, encoding: "utf8" };
      writeFileSync(join(home, "package.json"), "{}");
      const put = spawnSync("npm", ["install", "--offline", "--no-audit", "--no-fund", join(home, filename)], at);
      if (put.status) return put.stderr;
      // The first example of the README, as it stands there.
      const [code, line] = read("README.md").match(/```js\n([\s\S]*?)```/)[1].trim().split(/\n\n/), [, ask, says] = line.match(/^(.*); \/\/ \{ height: ([\d.]+, azimuth: [\d.]+) \}$/);
      writeFileSync(join(home, "a.mjs"), `${code}\nconst s = ${ask};\nconsole.log(s.height.toFixed(3) + ", azimuth: " + s.azimuth.toFixed(3));`);
      const { stdout, stderr } = spawnSync("node", ["a.mjs"], at);
      return stdout.trim() !== says && `${stdout}${stderr}`;
    } finally { rmSync(home, { recursive: true, force: true }); }
  });
}
const no = results.filter((s) => s === "NO GO").length;
console.log(no ? `\nNO GO: ${no} of ${results.length} checks failed.` : "\nGO. What no program can check is in CONTRIBUTING.md, under releases.");
process.exitCode = no ? 1 : 0;
