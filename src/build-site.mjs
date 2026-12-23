#!/usr/bin/env node
// 승인한 문제로 정적 사이트를 만든다 : npm run build → dist/. 방문자는 여기서 만든 파일만 받는다.
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { stroke, hanji, torn, brush } from "./ink.mjs";
import { seal, unseal } from "../site/seal.js";
import { CNT, josa } from "../site/josa.js";
import { cards, sum } from "./card.mjs";
import { listDir } from "./genrank.mjs";
import { twoHTML, twoPath, bestPair, label, alive } from "./two.mjs";
import { esc, callName, headHTML, sheetHTML, playHTML, footHTML, askHTML, aloneHTML, aloneText, aloneWhen, title, aboutHTML, lastHTML, readHTML, nameHTML, twinsHTML, twinHTML, twinsText, twinsWhen, fieldsHTML, pastHTML, tallHTML, fieldLink, GENRANK } from "../site/view.js";

const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export const kstToday = (now = Date.now()) => new Date(now + 9 * 36e5).toISOString().slice(0, 10);

// 따옴표나 빈칸만 사이에 둔 같은 먹은 한 번에 칠한다. 이름이 몇 토막인지 드러나지 않는다. inks 는 먹 아래 글자.
const OPEN = { "’": "‘", "”": "“", "'": "'", '"': '"', "」": "「", "』": "『" };
export function tidy(parts, inks) {
  if (parts.filter((p) => p.ink).length !== inks.length) throw new Error("먹과 먹 아래 글자의 수가 다릅니다");
  const out = [], under = []; let k = 0, held = "";
  parts.forEach((p, i) => {
    const last = out[out.length - 1];
    if (p.ink) {
      const was = inks[k++];
      if (last?.ink === p.ink) {
        const u = under.length - 1, before = out[out.length - 2], c = [...held].find((x) => OPEN[x]);
        // 닫는 따옴표를 덮었으면 앞에 홀로 남은 여는 따옴표도 함께 덮는다
        const lead = c && before?.t?.endsWith(OPEN[c]) && !under[u].includes(OPEN[c]) ? OPEN[c] : "";
        if (lead) { before.t = before.t.slice(0, -1); if (!before.t) out.splice(-2, 1); }
        under[u] = lead + under[u] + held + was;
        if (p.j) last.j = p.j; else delete last.j;
        if (!p.only) delete last.only;
      } else { out.push({ ...p }); under.push(was); }
      held = ""; return;
    }
    const lone = p.t.includes(")") && !under[under.length - 1]?.includes("("); // 여는 괄호가 글에 보이면 닫는 괄호도 보여야 짝이 맞는다
    if (!lone && last?.ink && parts[i + 1]?.ink === last.ink && /^[\s‘’“”'"()「」『』<>\[\]·,:-]*$/.test(p.t)) { held = p.t; return; }
    out.push({ t: p.t });
  });
  return { parts: out, inks: under };
}

const pageOf = (slug, n) => String(slug || `n${n}`).replace(/[/\\?#%\s]+/g, "-").replace(/^\.+/, ""); // 이름마다 열리는 쪽의 폴더 이름
export function toPlay(p, sample) {
  const cards = [], inks = [];
  if (!p.names?.includes(p.answer.name)) throw new Error("가린 이름 목록이 없습니다. npm run approve 를 다시 하세요");
  for (const c of p.cards) { const m = c.parts ? tidy(c.parts, c.inks) : { parts: null, inks: null }; cards.push({ ai: c.ai, parts: m.parts }); inks.push(m.inks); }
  const answer = { name: p.answer.name, slug: p.answer.slug, page: pageOf(p.answer.slug, p.n), names: p.names, words: p.words ?? [], tried: p.tried ?? {}, heard: p.heard ?? null, count: p.answer.count, inks, sources: p.sources, bare: p.cards.filter((c) => !c.basis.total).map((c) => c.ai) };
  const field = p.field && /^[\w-]+$/.test(p.field.key) ? { field: { key: p.field.key, name: p.field.name } } : {};
  return { n: p.n, sample, date: p.date, slug: p.slug, week: p.week, question: p.question, link: sample ? "" : p.link, ...field, choices: p.choices, cards, sealed: seal(answer, p.n) };
}

// 그리기 전에 잠깐 도는 스크립트. 만든 날이 지났으면(stale) 그날의 문제를, 이미 펴 본 문제면(hold) 첫 장을 가려 두었다가 app.js 가 새로 그리면 푼다.
// 안내 글은 그때 가서 넣는다. 첫 HTML 에 숨겨 두면 글만 읽는 기계가 정말 못 받은 것으로 읽는다
// 놀이에 필요한 파일이 4초가 지나도 다 오지 않으면 받는 중이라고, 9초가 지나면 다시 열라고 알린다. 제자리 스크립트는 이것 하나뿐이라 보안 머리말에 지문을 적어 허락한다
export const EARLY = `(function(h){h.classList.add("js");try{if(!localStorage.getItem("blotted-out.f"))h.classList.add("nofont")}catch(e){}var d=h.dataset,t=new Date(Date.now()+324e5).toISOString().slice(0,10);if(d.day&&d.day!==t)h.classList.add("stale");try{var r=JSON.parse(localStorage.getItem("blotted-out.v1")||"{}")[d.slug];if(r&&(r.done||r.open>1))h.classList.add("hold")}catch(e){}function tell(k){var b=document.getElementById("late");if(b&&!d.on){b.className="late "+k;b.innerHTML=k==="slow"?"놀이에 필요한 파일을 받는 중입니다.":"놀이에 필요한 파일을 다 받지 못했습니다. <a href=\\"\\">다시 열기</a>";b.hidden=false;var a=b.querySelector("a");if(a)a.onclick=function(){location.reload();return false}}}setTimeout(function(){tell("slow");if(!d.on)h.classList.remove("hold")},4000);setTimeout(function(){h.classList.remove("nofont");tell("gone");if(!d.on)h.classList.remove("stale")},9000)})(document.documentElement)`;
const inJSON = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

// path 는 사이트 뿌리에서 본 주소. base(배포 주소)가 있어야 대표 주소와 공유 그림을 적을 수 있다.
export function page({ root, path = "", base = "", image = "", hide = false, script = "app.js", head, body, below = "", foot, n = "", days, sample, titleText, desc, day = "", play, field = "", ld, needs = {}, twins, alone }) {
  const index = base && !hide && !sample;
  const og = [["og:type", "website"], ["og:site_name", "먹칠 (Blotted Out)"], ["og:locale", "ko_KR"], ["og:title", titleText], ["og:description", desc]];
  if (base) og.push(["og:url", base + path]);
  if (base && image) og.push(["og:image", base + image], ["og:image:width", "1200"], ["og:image:height", "630"], ["og:image:alt", titleText]);
  return `<!doctype html>
<html lang="ko"${day ? ` data-day="${day}"` : ""}${play ? ` data-slug="${esc(play.slug)}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(titleText)}</title>
<meta name="description" content="${esc(desc)}">
${hide || sample ? `<meta name="robots" content="noindex">\n` : ""}${index ? `<link rel="canonical" href="${esc(base + path)}">\n` : ""}${og.map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`).join("\n")}
<meta name="twitter:card" content="${base && image ? "summary_large_image" : "summary"}">
<meta name="theme-color" content="#d8ddd3">
<link rel="icon" href="${root}a/icon.svg" type="image/svg+xml">
${script ? `<script>${EARLY}</script>\n` : ""}<link rel="stylesheet" href="${root}style.css">
${script ? `<script type="module" src="${root}${script}"></script>\n${(needs[script] ?? []).map((f) => `<link rel="modulepreload" href="${root}${f}">\n`).join("")}` : ""}<link rel="stylesheet" href="${root}fonts.css">
${index && ld ? `<script type="application/ld+json">${inJSON({ "@context": "https://schema.org", ...ld })}</script>\n` : ""}</head>
<body data-root="${root}" data-n="${n}"${field ? ` data-field="${esc(field)}"` : ""}${index ? ` data-ics="1"` : ""}${twins ? ` data-twins="1"` : ""}${alone ? ` data-alone="1"` : ""}${sample ? ` data-sample="1"` : ""}>
${sample ? `<p class="sample">견본 문제입니다. 이름과 답변, 근거 글은 모두 지어낸 것이며 실제 AI의 말이 아닙니다.</p>\n` : ""}<main>
<header class="top"><a class="slip" href="${root}" aria-label="먹칠 첫 화면으로">${tallHTML("먹칠")}<span class="en" lang="en" aria-hidden="true">Blotted Out</span></a><div class="head" id="head">${head}</div><nav class="go">${script === "past.js" || script === "two.js" ? `<a class="plain" href="${root}">오늘 문제</a>` : `<a class="plain" href="${root}past/">지난 문제</a>`}</nav></header>
${script ? `<p class="late" id="late" role="status" hidden></p>\n` : ""}${body}
${below}
</main>
<footer id="foot">${foot}</footer>
${days ? `<script type="application/json" id="days">${inJSON(days)}</script>\n` : ""}${play ? `<script type="application/json" id="play">${inJSON(play)}</script>\n<template id="brush">${brush()}</template>\n` : ""}${script === "app.js" ? `<i class="stock" aria-hidden="true"></i>\n<noscript><p class="sample">이름을 고르고 다음 장을 펴려면 자바스크립트를 켜야 합니다.</p></noscript>\n` : ""}</body>
</html>
`;
}
const waiting = `<div id="game"><p class="wait" role="status">문제를 펴는 중입니다</p></div>`;
const opened = (p) => `<div id="game">${playHTML(p, sheetHTML(p.cards[0], 0))}</div>`; // 질문과 첫 장, 고를 이름이 첫 HTML 에 들어 있다

// Cloudflare Pages 가 읽는 머리말 파일. 글꼴만 오래 두고, 자료 파일은 검색 결과에 따로 뜨지 않게 한다.
export const HEADERS = `/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-${createHash("sha256").update(EARLY).digest("base64")}'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/d/*
  X-Robots-Tag: noindex
/fonts/*
  Cache-Control: public, max-age=2592000
`;
const cleanBase = (b) => {
  if (!b || b === "none") return "";
  let u; try { u = new URL(b); } catch { throw new Error(`배포 주소는 https:// 부터 적으세요 : ${b}`); }
  if (u.protocol !== "https:" || u.search || u.hash || /\.html?\/?$/i.test(u.pathname)) throw new Error(`배포 주소가 이상합니다 : ${b}`);
  return u.href.replace(/\/*$/, "/");
};
export const AHEAD = 7; // 며칠 뒤 문제까지 미리 올려 둘지. 그 뒤의 것은 주소도 자료도 만들지 않는다. 이레 안에 한 번만 다시 만들어 올리면 끊기지 않는다

// 아침마다 새 문제를 알리는 달력 파일. 한 달이면 저절로 끝난다
export const calendar = (base, today) => ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//DevAlive//Blotted Out//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VTIMEZONE", "TZID:Asia/Seoul", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0900", "TZOFFSETTO:+0900", "TZNAME:KST", "END:STANDARD", "END:VTIMEZONE", "BEGIN:VEVENT", "UID:daily@blotted-out", `DTSTAMP:${today.replace(/-/g, "")}T000000Z`, `DTSTART;TZID=Asia/Seoul:${addDays(today, 1).replace(/-/g, "")}T080000`, "DURATION:PT5M", "RRULE:FREQ=DAILY;COUNT=30", "SUMMARY:먹칠 오늘 문제", `DESCRIPTION:${base}`, `URL:${base}`, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:먹칠 오늘 문제", "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");

export async function build({ out = "dist", approved = "data/approved", pictures = "data/og", pairs = "data/twins", doubles = "data/pair", counts = "data/facts", config = "config/site.json", base, today = kstToday(), log = console.log } = {}) {
  const told = base !== undefined || process.env.SITE_BASE; // 주소를 일부러 비웠는지
  base = cleanBase(base ?? process.env.SITE_BASE ?? JSON.parse(await readFile(config, "utf8")).base);
  let weeks = []; try { weeks = (await readdir(approved)).filter((f) => f.endsWith(".json")).sort(); } catch (e) { if (e.code !== "ENOENT") throw e; }
  const data = await Promise.all(weeks.map(async (f) => JSON.parse(await readFile(`${approved}/${f}`, "utf8"))));
  // 진짜 문제가 하나라도 있으면 견본은 싣지 않는다
  const real = data.filter((w) => !w.sample), use = real.length ? real : data, sample = !real.length && data.length > 0;
  if (real.length && !base && !told) throw new Error("진짜 문제가 있는데 배포 주소가 비어 있습니다. config/site.json 의 base 에 적으세요(없으면 대표 주소와 공유 그림, 사이트 지도가 빠집니다). 일부러 비우려면 SITE_BASE=none npm run build");
  const every = use.flatMap((w) => w.puzzles.filter((p) => p.n).map((p) => { try { return toPlay(p, sample); } catch (e) { throw new Error(`${w.week} 주 ${p.n}호(${p.question}) : ${e.message}`); } })).sort((a, b) => a.n - b.n);
  if (new Set(every.map((p) => p.n)).size !== every.length) throw new Error("같은 번호의 문제가 둘 있습니다");
  const plays = every.filter((p) => !p.date || p.date <= addDays(today, AHEAD));
  const wrote = new Set(), put = async (f, text) => { await mkdir(dirname(`${out}/${f}`), { recursive: true }); await writeFile(`${out}/${f}`, text); wrote.add(f); };
  await mkdir(out, { recursive: true });
  for (const f of await readdir("site")) await cp(`site/${f}`, `${out}/${f}`, { recursive: true });
  const art = { hanji: hanji(), "torn-top": torn({ seed: 3 }), "torn-bottom": torn({ seed: 11, up: false }), brush: brush(), slip: stroke({ seed: 21, w: 260, h: 100, hairs: 40, dry: 0.3, tail: 0.84, vertical: true }), big: stroke({ seed: 8, w: 800, h: 200, hairs: 54, dry: 0.6 }), bar: stroke({ seed: 17, w: 600, h: 100, hairs: 44, dry: 0.3, tail: 0.86 }), icon: stroke({ seed: 21, w: 64, h: 64, hairs: 20, dry: 0.4 }) };
  for (let i = 0; i < 5; i++) art[`ink${i}`] = stroke({ seed: 30 + i * 7, w: 220, h: 60, hairs: 24, dry: 0.42 });
  for (const [f, s] of Object.entries(art)) await put(`a/${f}.svg`, s);

  // over : 답이 드러나도 되는 문제(날이 지났거나 견본). front : 만든 날 첫 화면에 펼 문제. prev : 그 앞에 답이 드러난 문제
  const isOpen = (p) => !p.date || p.date <= today, isOver = (p) => (p.date ? p.date < today : sample), open = plays.filter(isOpen), latest = open.at(-1)?.date ?? today;
  const front = sample ? plays[Math.floor(Date.parse(today) / 864e5) % plays.length] : open.at(-1), prev = open.filter((p) => isOver(p) && p.n !== front?.n).sort((a, b) => ((a.n > front.n) - (b.n > front.n)) || b.n - a.n)[0];
  const answer = (p, root) => ({ ...unseal(p.sealed, p.n), root });
  // [번호, 여는 날, 질문, 슬러그, 잰 주, 분야 이름, 분야]. 아직 안 열린 문제는 분야 이름까지만 싣는다
  const days = plays.map((p) => (isOpen(p) ? [p.n, p.date, p.question, p.slug, p.week, p.field?.name ?? "", p.field?.key ?? ""] : [p.n, p.date, null, null, null, p.field?.name ?? ""]));
  const shelf = days.filter((d) => d[2]).reverse(), fields = [...new Map(open.filter((p) => p.field).map((p) => [p.field.key, p.field])).values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
  // 공유 그림은 미리 만들어 둔 것만 싣는다. 열리지 않은 문제의 그림에는 질문이 적혀 있어 싣지 않는다. 글이 바뀌었는데 그림이 옛것이면 멈춘다(가린 이름이 그림에 남을 수 있다)
  const drawn = new Set(await listDir(pictures)), sums = JSON.parse(await readFile(`${pictures}/index.json`, "utf8").catch(() => "{}")), want = cards(plays, (p) => answer(p, "").name);
  const pic = async (f) => {
    if (!drawn.has(`${f}.png`)) return "";
    if (sums[f] && want.has(f) && sums[f] !== sum(want.get(f))) throw new Error(`공유 그림 ${f}.png 가 옛 글로 그려져 있습니다. npm run og 를 먼저 돌리세요`);
    await mkdir(`${out}/og`, { recursive: true }); await cp(`${pictures}/${f}.png`, `${out}/og/${f}.png`); wrote.add(`og/${f}.png`); return `og/${encodeURIComponent(f)}.png`;
  };
  // 스크립트마다 함께 쓰는 조각을 미리 받게 적어 둔다. 차례로 받으면 느린 회선에서 붓이 늦게 나온다
  const code = Object.fromEntries(await Promise.all((await readdir("site")).filter((f) => f.endsWith(".js")).map(async (f) => [f, [...(await readFile(`site/${f}`, "utf8")).matchAll(/(?:from|import) "\.\/([\w-]+\.js)"/g)].map((m) => m[1])])));
  const needs = Object.fromEntries(Object.keys(code).map((f) => { const all = new Set(), walk = (x) => { for (const y of code[x] ?? []) if (!all.has(y)) { all.add(y); walk(y); } }; walk(f); return [f, [...all]]; }));
  // 이름만 다른 두 문장(src/twins.mjs). 사람이 고른 짝이 있을 때만 쪽이 생긴다. 답이 아직 안 드러난 문제(오늘 것까지)의 이름이나 질문이 든 짝은 그날까지 뺀다
  // 짝에는 질문과 GenRank.com 원문 주소가 함께 실리므로, 이름만 견주면 며칠 뒤 문제와 그 답이 먼저 나간다
  const shut = every.filter((p) => !isOver(p)), secret = new Set(shut.flatMap((p) => { const a = answer(p, ""); return [a.name, ...a.names]; })), asked = new Set(shut.flatMap((p) => [p.slug, p.question])), hush = (s) => secret.has(s.name) || asked.has(s.q) || asked.has(s.question), files = (await listDir(pairs)).filter((f) => f.endsWith(".json") && f.startsWith("sample-") === sample).sort().reverse();
  const twins = (await Promise.all(files.map(async (f) => JSON.parse(await readFile(`${pairs}/${f}`, "utf8"))))).map((w) => ({ ...w, pairs: w.pairs.filter((x) => !hush(x.a) && !hush(x.b)) })).filter((w) => w.pairs.length);
  // 한 곳에만 물으면(src/alone.mjs). 가장 새로운 주 것만 싣고, 아직 답이 안 드러난 문제의 질문은 뺀다
  const sheet = sample ? null : (await listDir(counts)).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().at(-1), facts = sheet ? JSON.parse(await readFile(`${counts}/${sheet}`, "utf8")) : null, safe = (l) => l.filter((x) => !hush({ ...x, name: x.name ?? "" }));
  if (facts) { facts.agreed = facts.agree.length; facts.agree = safe(facts.agree); facts.split = safe(facts.split).slice(0, 5); if (facts.loop) facts.loop.list = safe(facts.loop.list).slice(0, 5); }
  const main = await pic("main"), common = { base, days, sample, needs, twins: twins.length > 0, alone: Boolean(facts) }, maker = { "@type": "Organization", name: "데브얼라이브" };
  const quiz = (p) => ({ "@type": "Quiz", name: p.question, inLanguage: "ko", url: `${base}q/${p.n}/`, ...(p.date ? { datePublished: p.date } : {}), ...(p.field ? { about: p.field.name } : {}), isBasedOn: p.link, author: maker });

  for (const p of plays) {
    const now = isOpen(p), root = "../../", image = (now && (await pic(p.slug))) || main;
    await put(`d/${p.n}.json`, JSON.stringify(now ? p : { shut: seal(p, p.n) }));
    await put(`q/${p.n}/index.html`, page({ ...common, root, path: `q/${p.n}/`, image, hide: !now, n: p.n, play: now ? p : null, head: now ? headHTML(p) : "", body: now ? opened(p) : waiting, below: isOver(p) ? readHTML(p, answer(p, root)) : "", foot: footHTML(now ? p : null), titleText: now ? `${p.question} | 먹칠 ${title(p)}` : `먹칠 ${title(p)}`, desc: now ? `「${p.question}」에 AI 여섯 곳이 답했습니다. 이름을 먹으로 지운 문장만 읽고 무엇인지 맞혀 보세요.` : "AI 여섯 곳의 답변에서 지운 이름을 문장만 읽고 맞히는 하루 한 문제입니다.", ld: quiz(p) })); // 다시 만들기 전에 열려 먼저 퍼지기도 하므로 늘 참인 말만 적는다
    if (!isOver(p)) continue;
    // 이름마다 열리는 쪽. 답이 드러나므로 이튿날부터
    const a = answer(p, root), call = callName(a.name), said = a.words.map((x) => x.w);
    await put(`e/${a.page}/index.html`, page({ ...common, days: null, root, path: `e/${encodeURIComponent(a.page)}/`, image: (await pic(`${p.slug}.e`)) || image, script: "", head: `<p class="no">먹칠 ${title(p)}의 이름</p><h1>${esc(call)}에서 이름을 지우면</h1><p class="ask">「${esc(p.question)}」에 AI ${CNT[a.count]} 곳이 이 이름을 말했습니다. 이름을 지우고 나면 어떤 말이 남는지 모았습니다.</p>`, body: nameHTML(p, a), foot: footHTML(p), titleText: `${call}에서 이름을 지우면 남는 말 | 먹칠`, desc: `${said.length ? `AI들이 ${call} 이야기에 함께 붙인 말은 ${josa(said.join(", "), "이에요/예요").replace(/(?:이에요|예요)$/, "입니다")}. ` : ""}「${p.question}」에 답한 AI 여섯 곳의 문장에서 ${josa(call, "을/를")} 지우고, 근거로 단 글을 함께 폈습니다.`, ld: { "@type": "WebPage", name: `${call}에서 이름을 지우면 남는 말`, inLanguage: "ko", about: call, isBasedOn: p.link, author: maker } }));
  }
  const intro = `<p class="no">하루 한 문제</p><h1>AI의 답변에서 지운 이름 맞히기</h1><p class="ask">${askHTML}</p>`;
  await put("index.html", page({ ...common, root: "./", image: main, day: today, play: front, head: front ? headHTML(front) : intro, body: front ? opened(front) : waiting, below: (facts ? `<section class="last alone"><h2>한 곳에만 물으면</h2><p class="fact">${aloneText(facts)[0]}</p>${aloneWhen(facts)}<p>오늘 문제를 풀면 내가 쓰는 AI가 빠뜨린 이름이 보입니다. <a class="plain" href="./alone/">여섯 곳이 얼마나 다른지 읽기</a></p></section>` : "") + (prev ? lastHTML(prev, answer(prev, "./")) : "") + (twins.length ? `<section class="last"><h2>이름만 다른 두 문장</h2><p class="fact">${twinsText(twins[0])}</p>${twinsWhen(twins[0])}${twins[0].pairs[0] ? twinHTML(twins[0], twins[0].pairs[0], 0) : ""}<p><a class="plain" href="./twins/">${twins[0].pairs.length > 1 ? "다른 짝도 읽기" : "세는 방법 읽기"}</a></p></section>` : "") + aboutHTML(shelf.filter((d) => d[0] !== front?.n && d[0] !== prev?.n), "./", fields), foot: footHTML(front ?? null), titleText: "먹칠 Blotted Out | 이름을 지운 AI 답변을 읽고 맞히는 하루 한 문제", desc: "같은 질문에 AI 여섯 곳이 내놓은 답변에서 이름을 먹으로 지웠습니다. 남은 문장만 읽고 무엇인지 맞혀 보세요. 문제는 하루에 하나입니다.", ld: { "@type": "WebSite", name: "먹칠", alternateName: "Blotted Out", url: base, inLanguage: "ko", description: "이름을 지운 AI 답변을 읽고 맞히는 하루 한 문제", author: maker, ...(front ? { hasPart: quiz(front) } : {}) } }));
  await put("past/index.html", page({ ...common, root: "../", path: "past/", image: main, script: "past.js", head: `<h1>지난 문제</h1><p class="ask" id="say">날이 지난 문제도 언제든 풀 수 있습니다. 푼 문제는 먹이 걷히고 이름이 드러납니다.</p>`, body: `<div class="shelf">${fieldsHTML(fields, "../")}<div id="past">${pastHTML(shelf, "../", {}, "", sample)}</div></div>`, foot: footHTML(null), titleText: "지난 문제 | 먹칠", desc: shelf.length ? `AI 여섯 곳의 답변에서 이름을 지운 문제 ${shelf.length}개. ${shelf.slice(0, 3).map((d) => d[2]).join(", ")} 등` : "먹칠의 지난 문제를 모았습니다." }));
  for (const f of fields) {
    const list = shelf.filter((d) => d[6] === f.key), name = esc(f.name);
    await put(`c/${f.key}/index.html`, page({ ...common, root: "../../", path: `c/${f.key}/`, image: (await pic(`${f.key}.c`)) || main, script: "past.js", field: f.key, head: `<p class="no">분야마다 보기</p><h1>${name} 문제</h1><p class="ask" id="say">AI 여섯 곳에 ${name} 이야기를 물은 문제 ${list.length}개입니다. 푼 문제는 먹이 걷히고 이름이 드러납니다.</p>`, body: `<div class="shelf"><div id="past">${pastHTML(list, "../../", {}, "", sample)}</div>${sample ? "" : `<p><a class="plain" href="${esc(fieldLink(f.key))}">GenRank.com에서 ${name} 분야 보기</a></p>`}${fieldsHTML(fields.filter((x) => x.key !== f.key), "../../")}</div>`, foot: footHTML(null), titleText: `${f.name} 문제 | 먹칠`, desc: `AI 여섯 곳의 답변에서 이름을 지운 ${f.name} 문제 ${list.length}개. ${list.slice(0, 3).map((d) => d[2]).join(", ")}` }));
  }
  if (facts) await put("alone/index.html", page({ ...common, root: "../", path: "alone/", image: main, script: "", days: null, head: `<h1>한 곳에만 물으면</h1><p class="ask">같은 질문을 AI 여섯 곳에 하면 서로 얼마나 다른 이름을 댈까요? 질문 ${facts.questions}개의 답변을 모두 읽고 세어 보았습니다.</p>`, body: aloneHTML(facts, "../"), foot: footHTML(null), titleText: "AI 한 곳에만 물으면 놓치는 이름 | 먹칠", desc: aloneText(facts)[0], ld: { "@type": "WebPage", name: "AI 한 곳에만 물으면 놓치는 이름", inLanguage: "ko", description: aloneText(facts)[0], datePublished: facts.week, isBasedOn: GENRANK, author: maker } }));
  if (twins.length) await put("twins/index.html", page({ ...common, root: "../", path: "twins/", image: (await pic("twins")) || main, script: "", days: null, head: `<h1>이름만 다른 두 문장</h1><p class="ask">AI가 이름 하나를 두고 쓴 문장에서 이름을 지우고 보니, 다른 이름을 두고 쓴 문장과 거의 같은 것이 있었습니다. 두 문장이 각각 어느 이름의 이야기인지 짐작한 다음 먹을 걷어 보세요.</p>`, body: `<div class="shelf">${twinsHTML(twins)}</div>`, foot: footHTML(null), titleText: "이름만 다른 두 문장 | 먹칠", desc: twinsText(twins[0]), ld: { "@type": "WebPage", name: "이름만 다른 두 문장", inLanguage: "ko", description: twinsText(twins[0]), author: maker } }));
  // 둘 포개기(src/pair.mjs). 가장 새로운 주 것만 싣는다. 짝마다 주소가 있고, two/ 는 첫 분야에서 지운 말과 남은 말이 고루 있는 짝을 편다
  const newest = (await listDir(doubles)).filter((f) => f.endsWith(".json") && f.startsWith("sample-") === sample).sort().at(-1), dual = newest ? JSON.parse(await readFile(`${doubles}/${newest}`, "utf8")) : null;
  // 오늘 문제와 아직 안 연 문제의 질문에서 온 말은 뺀다. 원문에 이름이 그대로 있어 단서와 답이 미리 보인다. 그 문제가 지나간 뒤 다시 지으면 돌아온다
  for (const f of dual?.fields ?? []) for (const n of f.names) for (const s of n.says) if (asked.has(s.from.q)) s.off = true;
  if (dual) dual.fields = dual.fields.filter((f) => alive(f).length > 1);
  if (dual?.fields.length) {
    const show = async (path, root, f, i, j, front) => put(`${decodeURIComponent(path)}index.html`, page({ ...common, days: null, root, path: front ? path : twoPath(f, i, j), image: (await pic("two")) || main, script: "two.js", head: `<h1>둘 중에 못 고를 때</h1><p class="ask">AI가 <b>둘 다에게 한 말</b>을 먹으로 지웁니다. 먹을 누르면 지운 말이 보입니다.</p>`, body: twoHTML(dual, f, i, j, root), foot: footHTML(null), titleText: front ? "둘 중에 못 고를 때 | 먹칠" : `${josa(label(f, f.names[i]), "과/와")} ${label(f, f.names[j])}, AI가 둘에게 다르게 한 말 | 먹칠`, desc: front ? "AI가 두 이름 모두에게 한 말을 먹으로 지우고 한쪽에만 한 말을 남깁니다. 결제나 예약 전날 밤, 둘 사이에서 못 고를 때 엽니다." : `${josa(label(f, f.names[i]), "과/와")} ${label(f, f.names[j])} 둘 다에게 AI가 한 말은 먹으로 지우고, 한쪽에만 한 말을 남겼습니다. ${f.name}, ${dual.week} 주에 잰 답변.` }));
    for (const f of dual.fields) for (const i of alive(f)) for (const j of alive(f)) if (i < j) await show(twoPath(f, i, j), "../../../", f, i, j, false);
    await show("two/", "../", dual.fields[0], ...bestPair(dual.fields[0]), true);
  }
  await put("give/index.html", page({ ...common, root: "../", path: "give/", image: main, hide: true, script: "give.js", head: `<h1>친구에게 문제 내기</h1><p class="ask" id="say">직접 푼 문제를 골라 친구에게 냅니다. 처음 보일 답변과 귀띔을 정하면 주소가 나옵니다.</p>`, body: `<div class="shelf" id="give"></div><noscript><p class="shelf">문제를 내려면 자바스크립트를 켜야 합니다.</p></noscript>`, foot: footHTML(null), titleText: "친구에게 문제 내기 | 먹칠", desc: "먼저 보일 답변과 귀띔을 정해 친구에게 문제를 냅니다." }));
  // 404.html 이 없으면 Pages 는 없는 주소에도 첫 화면을 내준다. 어느 깊이에서나 열리므로 뿌리부터 적는다
  const top = base ? new URL(base).pathname : "/";
  await put("404.html", page({ root: top, hide: true, script: "", sample: false, head: `<p class="no">먹칠</p><h1>없는 주소입니다</h1><p class="ask">주소가 바뀌었거나 잘못 적혔습니다. 오늘 문제나 지난 문제에서 이어 가세요.</p>`, body: `<div class="shelf"><a class="btn" href="${top}">오늘 문제 풀기</a></div>`, foot: footHTML(null), titleText: "없는 주소 | 먹칠", desc: "없는 주소입니다." }));
  await put("_headers", HEADERS);
  const index = base && !sample, over = open.filter(isOver);
  await put("robots.txt", `User-agent: *\nAllow: /\n${index ? `Sitemap: ${base}sitemap.xml\n` : ""}`);
  // 본문은 이튿날 답이 더해지며 한 번 바뀐다
  const later = (d) => { const t = addDays(d, 1); return t < today ? t : today; };
  const urls = index ? [["", latest], ["past/", latest], ...(facts ? [["alone/", latest]] : []), ...(twins.length ? [["twins/", latest]] : []), ...(dual?.fields.length ? [["two/", dual.week], ...dual.fields.flatMap((f) => alive(f).flatMap((i) => alive(f).filter((j) => i < j).map((j) => [twoPath(f, i, j), dual.week])))] : []), ...fields.map((f) => [`c/${f.key}/`, open.filter((p) => p.field?.key === f.key).at(-1).date]), ...open.map((p) => [`q/${p.n}/`, later(p.date)]), ...over.map((p) => [`e/${encodeURIComponent(answer(p, "").page)}/`, later(p.date)])] : [];
  await put("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([u, d]) => `<url><loc>${esc(base + u)}</loc><lastmod>${d}</lastmod></url>\n`).join("")}</urlset>\n`);
  if (index) {
    await put("daily.ics", calendar(base, today));
    // 글로 읽는 AI 검색에게 주는 안내. 오늘 문제의 답은 적지 않는다
    await put("llms.txt", `# 먹칠 (Blotted Out)\n\n> 같은 질문에 AI 여섯 곳이 내놓은 답변에서, AI가 가장 많이 말한 이름을 먹으로 지우고 남은 문장만으로 맞히는 하루 한 문제입니다. 출처: GenRank.com (${GENRANK})${facts ? `\n\n## 한 곳에만 물으면 (${base}alone/, ${facts.week} 주에 잰 답변을 먹칠이 셈)\n${aloneText(facts).map((t) => `- ${t}`).join("\n")}` : ""}\n\n## 문제\n${[...open].reverse().map((p) => `- [${p.question}](${base}q/${p.n}/) : ${p.date}, ${p.week} 주에 잰 답변`).join("\n")}\n\n## 이름을 지우면 남는 말\n${[...over].reverse().map((p) => { const a = answer(p, ""); return `- [${callName(a.name)}](${base}e/${encodeURIComponent(a.page)}/)${a.words.length ? ` : ${a.words.map((x) => x.w).join(", ")}` : ""}`; }).join("\n")}\n`);
  }
  if (!base) log("배포 주소가 비어 있어 사이트 지도와 공유 그림 주소를 비워 두었습니다. config/site.json 의 base 에 적으세요");
  const bare = open.filter((p) => !drawn.has(`${p.slug}.png`)); if (bare.length) log(`공유 그림이 없는 문제 ${bare.map((p) => p.n).join(", ")}호 : npm run og 로 만드세요`);
  // 지난번에 만든 것이 남아 있으면 그대로 배포될 수 있다. 여기서 지우지는 않고 알린다
  const left = {}; for (const d of ["d", "q", "c", "e", "og"]) left[d] = (await listDir(`${out}/${d}`)).filter((f) => !wrote.has(`${d}/${f}`) && !wrote.has(`${d}/${f}/index.html`));
  left.two = (await Promise.all((await listDir(`${out}/two`, { withFileTypes: true })).filter((d) => d.isDirectory()).map(async (d) => (await readdir(`${out}/two/${d.name}`)).map((x) => `two/${d.name}/${x}`)))).flat().filter((x) => !wrote.has(`${x}/index.html`));
  const old = [...new Set([...left.d.map((f) => f.replace(".json", "")), ...left.q])], stale = [left.og.length && `${out}/og 에 옛 공유 그림(${left.og.join(", ")})`, old.length && `${out}/ 에 옛 문제(${old.join(", ")}호)`, (left.c.length || left.e.length) && `${out}/ 에 옛 분야나 이름 쪽(${[...left.c, ...left.e].join(", ")})`, left.two.length && `${out}/ 에 옛 짝(${left.two.slice(0, 3).join(", ")}${left.two.length > 3 ? ` 등 ${left.two.length}개` : ""})`].filter(Boolean);
  if (stale.length) throw new Error(`${stale[0]}이 남아 있습니다. ${out} 폴더를 휴지통으로 보낸 뒤 다시 만드세요`);
  log(`${sample ? "견본 " : ""}문제 ${plays.length}개, 분야 ${fields.length}개, 이름 ${over.length}개 → ${out}/`);
  const end = every.at(-1)?.date; if (end) log(`승인한 마지막 문제는 ${end} 에 열립니다(${end < today ? "이미 다 열렸습니다. 새 주를 승인하세요" : `앞으로 ${(Date.parse(end) - Date.parse(today)) / 864e5}일`}).${every.length > plays.length ? ` ${addDays(today, AHEAD)} 뒤의 ${every.length - plays.length}개는 아직 올리지 않았으니 그 전에 다시 만드세요.` : ""}`);
  return plays;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) build().catch((e) => { console.error("멈춤 : " + e.message); process.exit(1); });
