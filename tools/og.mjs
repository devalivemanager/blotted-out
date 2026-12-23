#!/usr/bin/env node
// 공유 그림(1200×630)을 만든다 : npm run og → data/og/*.png. 크롬이 깔려 있어야 한다. 글이 바뀐 그림만 다시 찍는다(지문은 data/og/index.json)
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { stroke, hanji, torn } from "../src/ink.mjs";
import { toPlay } from "../src/build-site.mjs";
import { cards, sum, W, H } from "../src/card.mjs";
import { serve } from "../src/serve.mjs";
import { unseal } from "../site/seal.js";
const run = promisify(execFile), again = process.argv.includes("--again"), dir = "data/work/og-tmp"; // 늘 같은 자리를 덮어써서 열리지 않은 문제의 글이 임시 폴더에 쌓이지 않게 한다

const plays = (await Promise.all((await readdir("data/approved")).filter((f) => f.endsWith(".json")).map(async (f) => JSON.parse(await readFile(`data/approved/${f}`, "utf8"))))).flatMap((w) => w.puzzles.filter((p) => p.n).map((p) => toPlay(p, w.sample)));
const jobs = [...cards(plays, (p) => unseal(p.sealed, p.n).name)], have = new Set(await readdir("data/og").catch(() => [])), sums = JSON.parse(await readFile("data/og/index.json", "utf8").catch(() => "{}"));
const todo = jobs.filter(([f, h]) => again || !have.has(`${f}.png`) || sums[f] !== sum(h));
if (!todo.length) { console.log("새로 만들 그림이 없습니다. 모두 다시 만들려면 npm run og -- --again"); process.exit(0); }
await mkdir(`${dir}/a`, { recursive: true }); await mkdir("data/og", { recursive: true });
for (const f of ["fonts.css", "style.css", "fonts"]) await cp(`site/${f}`, `${dir}/${f}`, { recursive: true });
const art = { hanji: hanji(), "torn-top": torn({ seed: 3 }), "torn-bottom": torn({ seed: 11, up: false }), slip: stroke({ seed: 21, w: 260, h: 100, hairs: 40, dry: 0.3, tail: 0.84, vertical: true }) };
for (let i = 0; i < 5; i++) art[`ink${i}`] = stroke({ seed: 30 + i * 7, w: 220, h: 60, hairs: 24, dry: 0.42 });
for (const [f, s] of Object.entries(art)) await writeFile(`${dir}/a/${f}.svg`, s);
const server = await serve({ dir }), port = server.address().port, chrome = process.env.CHROME ?? "google-chrome";
for (const [f, h] of todo) {
  await writeFile(`${dir}/card.html`, h);
  const to = join(process.cwd(), `data/og/${f}.png`);
  await run(chrome, ["--headless", "--disable-gpu", "--hide-scrollbars", `--user-data-dir=${join(process.cwd(), dir, "chrome")}`, `--window-size=${W},${H}`, "--virtual-time-budget=4000", `--screenshot=${to}`, `http://127.0.0.1:${port}/card.html`], { timeout: 60000 });
  const b = await readFile(to), w = b.readUInt32BE(16), t = b.readUInt32BE(20);
  if (w !== W || t !== H) throw new Error(`${f}.png 의 크기가 ${w}×${t} 입니다`);
  sums[f] = sum(h); await writeFile("data/og/index.json", JSON.stringify(sums, null, 1));
  console.log(`${f}.png ${Math.round(b.length / 1024)}KB`);
}
server.close();
