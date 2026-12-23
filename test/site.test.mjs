import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { tempDir } from "./tmp.mjs";
import { tidy, build, EARLY } from "../src/build-site.mjs";
import { basisTable } from "../src/make-week.mjs";
import { approve, emptyDays } from "../src/approve.mjs";
import { maskPair } from "../src/mask.mjs";
import { serve } from "../src/serve.mjs";
import { seal, unseal, readPlay } from "../site/seal.js";
import { josa } from "../site/josa.js";
import { match } from "../site/find.js";
import { shareText, factText, sheetHTML, pastHTML, pastSay, pastState, wordsHTML, whenHTML, triedHTML, twinsHTML, twinsText, basisHTML, aboutHTML, headHTML } from "../site/view.js";

const T = (t) => ({ t }), A = { ink: "answer" }, O = { ink: "other" };

test("따옴표만 사이에 둔 같은 먹은 하나로 합치고, 다른 먹이나 글이 있으면 두지 않는다", () => {
  assert.deepEqual(tidy([A, T("의 "), A, T(" ‘"), A, T("’"), A, T(" 문구")], ["회사", "이름은", "광고", "이라는"]), { parts: [A, T("의 "), A, T(" 문구")], inks: ["회사", "이름은 ‘광고’이라는"] });
  assert.deepEqual(tidy([A, T(" "), O], ["가", "나"]), { parts: [A, T(" "), O], inks: ["가", "나"] });
  assert.throws(() => tidy([A, O], ["가"]));
});
// 먹을 걷으면 원문이 그대로 나와야 한다. 되찾는 셈이 아니라 가릴 때 적어 둔 글자라 어떤 글이 와도 어긋나지 않는다
test("먹을 걷으면 원문과 같고, 두 이름이 붙거나 빈칸만 두어도 이름이 섞이지 않는다", () => {
  const terms = { answer: ["고래등짬뽕", "고래등", "Goraedeung", "No.1라면"], other: ["번개비빔면", "바다부엌"] };
  const back = (text) => { const m = maskPair(text, terms), t = tidy(m.parts, m.inks); let k = 0; return { text: t.parts.map((p) => p.t ?? t.inks[k++]).join(""), inks: t.inks }; };
  for (const x of ["고래등 짬뽕 번개비빔면보다 낫다", "바다부엌고래등짬뽕은 붉다", "라면(일명 ‘고래등짬뽕’)은 맵다", "고래등짬뽕(Goraedeung)은 맵다", "고래등짬뽕 (Goraedeung) 맵다", "추천은 No.1라면.", "고래등짬뽕 고래등짬뽕 고래등짬뽕", "번개비빔면, 고래등짬뽕, 번개비빔면", "맵다 맵다 고래등짬뽕 맵다 맵다"]) assert.equal(back(x).text, x);
  assert.deepEqual(back("고래등 짬뽕 번개비빔면보다 낫다").inks.slice(0, 2).map((s) => s.trim()), ["고래등 짬뽕", "번개비빔면"]);
  assert.deepEqual(back("바다부엌고래등짬뽕은 붉다").inks, ["바다부엌", "고래등짬뽕은"]);
});
test("접은 답은 펴면 그대로이고, 접힌 글에는 이름이 보이지 않는다", () => {
  const v = { name: "고래등짬뽕", list: ["é", "—", "🍜"] }, s = seal(v, 7);
  assert.deepEqual(unseal(s, 7), v);
  assert.ok(!Buffer.from(s, "base64").toString("utf8").includes("고래등"));
});
test("조사", () => {
  assert.equal(josa("달무리탕면", "은/는"), "달무리탕면은"); assert.equal(josa("돌담국수", "은/는"), "돌담국수는");
  assert.equal(josa("별", "으로/로"), "별로"); assert.equal(josa("고래등짬뽕", "으로/로"), "고래등짬뽕으로"); assert.equal(josa("길 3", "은/는"), "길 3은"); assert.equal(josa("길 8", "으로/로"), "길 8로"); assert.equal(josa("길 2", "은/는"), "길 2는"); assert.equal(josa("Doran", "은/는"), "Doran은"); assert.equal(josa("Player", "이/가"), "Player가"); assert.equal(josa("KFC", "을/를"), "KFC를"); assert.equal(josa("Switch", "은/는"), "Switch은(는)"); assert.equal(josa("자석담 (Jaseok-Dam)", "은/는"), "자석담 (Jaseok-Dam)은"); assert.equal(josa("구슬", "으로서/로서"), "구슬로서");
});
test("이름 찾기 : 부분 글자 · 첫소리 · 빈칸 무시", () => {
  assert.ok(match("달무리탕면", "무리")); assert.ok(match("달무리탕면", "ㄷㅁㄹ")); assert.ok(match("은비늘 숲길", "비늘숲")); assert.ok(match("Dokkaebi Market", "dokk"));
  assert.ok(!match("달무리탕면", "ㄱㄴ")); assert.ok(!match("달무리탕면", "국수")); assert.ok(match("달무리탕면", ""));
});
test("공유 글에는 번호와 단서 수만 있고, 못 맞힌 판은 여섯째 장에서 맞힌 판과 다르다", () => {
  assert.equal(shareText({ n: 12, question: "질문" }, { open: 2, done: "hit" }), "먹칠 12호\n단서 2장");
  assert.equal(shareText({ n: 12 }, { open: 6, done: "miss" }), "먹칠 12호\n못 맞힘"); assert.equal(shareText({ n: 12 }, { open: 6, done: "hit" }), "먹칠 12호\n단서 6장");
});
test("근거 표 : 꼬리표가 다른 같은 주소는 한 글로 세고, 여럿이 단 글이 먼저다", () => {
  const c = (url, title) => ({ url, title, domain: new URL(url).hostname.replace("www.", ""), type: "media" });
  const r = [{ model_id: "a", status: "ok", citations: [c("https://www.x.example/1?utm_source=a", "글"), c("https://y.example/2", "둘")] }, { model_id: "b", status: "ok", citations: [c("https://x.example/1/#top", "글")] }, { model_id: "c", status: "error", citations: [c("https://y.example/2", "둘")] }];
  const t = basisTable(r, { a: "가", b: "나" }, ["y.example"]);
  assert.equal(t.total, 2); assert.deepEqual(t.list[0].ais, ["가", "나"]); assert.equal(t.list[1].own, true); assert.equal(t.own, 1); assert.equal(t.shared, 1);
});
test("근거 표 : 주소가 비거나 깨져도 멈추지 않고, 서로 다른 글을 한 글로 세지 않는다", () => {
  const t = basisTable([{ model_id: "a", status: "ok", citations: [{ url: "https://m.x.example/1", title: "하나" }, { url: "깨진 주소", title: "둘" }, { url: "또 깨진 주소", title: "둘" }, { url: "제목도 없는 깨진 주소" }, {}, null] }], {}, ["x.example"]);
  assert.equal(t.total, 3); assert.equal(t.own, 1); assert.ok(t.list.every((x) => x.domain || x.title));
});
test("근거를 사실대로 말한다 : 없음 · 한 편 · 안 겹침 · 겹침", () => {
  const s = (ais, more = {}) => ({ name: "가", sources: { total: ais.length, citing: new Set(ais.flat()).size, list: ais.map((a, i) => ({ ais: a, domain: `d${i}`, title: `t${i}` })), ...more } });
  assert.match(factText(s([]))[0], /달지 않았습니다/); assert.match(factText(s([["나"]]))[0], /한 편뿐입니다. 나의 답변에 d0/);
  assert.match(factText(s([["나"], ["다"], ["다"]]))[0], /AI 두 곳이 글 3편을 근거로 달았고, 겹친 글은 없습니다/); assert.match(factText(s([["나", "다", "라"], ["다"]]))[0], /AI 세 곳이 같은 글/);
});
test("글 속의 꺾쇠는 화면에서 태그가 되지 않는다", () => {
  assert.ok(!sheetHTML({ ai: "<b>x", parts: [T("<script>alert(1)</script>")] }, 0).includes("<script>"));
});

const one = (i, over = {}) => ({ n: i + 1, date: `2026-12-${29 + i}`, slug: `slug-${i}`, question: `물음 ${i}`, category: "c", field: { key: "food-noodle", name: "라면" }, week: "2026-12-27", link: `https://www.genrank.com/ko-kr/q/slug-${i}`, answer: { name: "정답이름", slug: "답-이름", count: 6 }, names: ["정답이름", "정답별명"], choices: ["딴이름", "다른것"], cards: Array.from({ length: 6 }, (_, k) => ({ ai: `AI${k}`, named: true, parts: [A, T(` 글 ${k}`)], inks: ["정답이름은"], full: `정답이름은 글 ${k}`, basis: { total: 1 } })), sources: { list: [], total: 0, shared: 0, own: 0 }, ...over });
const week = (puzzles, sample = false) => ({ week: "2026-12-27", sample, puzzles });
// 설정(config/site.json)과 고른 짝(data/twins)도 시험용 폴더의 것만 읽는다. 배포 주소를 적거나 진짜 짝을 골라 둔 저장소에서도 시험 결과가 같아야 한다
async function make(weeks, today, dir, { site = "", tw = {}, du = {}, ...more } = {}) {
  dir ??= await tempDir(); await mkdir(join(dir, "in"), { recursive: true }); await mkdir(join(dir, "tw"), { recursive: true }); await mkdir(join(dir, "du"), { recursive: true }); for (const [f, w] of Object.entries(du)) await writeFile(join(dir, "du", f), JSON.stringify(w));
  await writeFile(join(dir, "site.json"), JSON.stringify({ base: site })); for (const [f, w] of Object.entries(tw)) await writeFile(join(dir, "tw", f), JSON.stringify(w));
  for (const [f, w] of Object.entries(weeks)) await writeFile(join(dir, "in", f), JSON.stringify(w));
  const plays = await build({ out: join(dir, "out"), approved: join(dir, "in"), pictures: join(dir, "og"), pairs: join(dir, "tw"), doubles: join(dir, "du"), counts: join(dir, "fa"), config: join(dir, "site.json"), base: "", today, log: () => {}, ...more });
  const all = async () => Promise.all((await readdir(join(dir, "out"), { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !/woff2|svg|png/.test(f.name)).map(async (f) => [join(f.parentPath, f.name), await readFile(join(f.parentPath, f.name), "utf8")]));
  return { dir, plays, read: (f) => readFile(join(dir, "out", f), "utf8"), all };
}
test("승인 : 앞 일곱은 번호와 날짜를 받고 나머지는 예비, 다음 주는 이어서, 지난 주는 다시 못 바꾼다", () => {
  const conf = { playFrom: 2, perWeek: 7 }, w = (d) => ({ week: d, sample: false, puzzles: Array.from({ length: 9 }, (_, i) => ({ slug: `${d}-${i}`, blocked: i === 8 })) });
  const a = approve(w("2026-12-27"), [2, 1, 3, 4, 5, 6, 7, 8], [], conf);
  assert.deepEqual(a.puzzles.map((p) => p.n), [1, 2, 3, 4, 5, 6, 7, null]); assert.equal(a.puzzles[0].slug, "2026-12-27-1"); assert.equal(a.puzzles[0].date, "2026-12-29"); assert.equal(a.puzzles[6].date, "2027-01-04");
  const b = approve(w("2027-01-03"), [1, 2], [a], conf); assert.equal(b.puzzles[0].n, 8); assert.equal(b.puzzles[0].date, "2027-01-05");
  assert.equal(approve(w("2027-01-03"), [3], [a, b], conf).puzzles[0].n, 8);
  assert.throws(() => approve(w("2026-12-27"), [1], [a, b], conf), /번호가 밀립니다/); assert.throws(() => approve(w("2027-01-10"), [9], [], conf), /승인할 수 없습니다/);
});
test("사이트 : 진짜 문제가 있으면 견본을 싣지 않고 예비는 내보내지 않는다. 출처 · 질문 주소 · 측정한 주가 있다", async () => {
  const s = await make({ "2026-12-27.json": week([one(0), one(1), one(2, { n: null, date: null })]), "sample-x.json": week([one(5)], true) }, "2026-12-30");
  assert.deepEqual(s.plays.map((p) => p.n), [1, 2]); assert.ok(s.plays.every((p) => !p.sample));
  const h = await s.read("q/1/index.html");
  assert.match(h, /출처: <a href="https:\/\/www\.genrank\.com/); assert.ok(h.includes("https://www.genrank.com/ko-kr/q/slug-0")); assert.ok(h.includes("2026년 12월 27일")); assert.ok(h.includes("<h1>물음 0</h1>")); assert.ok(!h.includes("견본"));
});
test("사이트 : 오늘 문제의 답은 페이지와 자료 파일에 그대로 적히지 않고, 아직 열리지 않은 문제는 질문도 질문 주소도 싣지 않는다", async () => {
  const mine = (i) => ({ answer: { name: `정답${i}번이름`, slug: `ans-${i}`, count: 6 }, names: [`정답${i}번이름`], cards: one(i).cards.map((c) => ({ ...c, inks: [`정답${i}번이름은`] })) });
  const s = await make({ "2026-12-27.json": week([one(0, mine(0)), one(1, mine(1)), one(2, mine(2))]) }, "2026-12-30", undefined, { base: "https://blotted-out.example" }), files = (await readdir(join(s.dir, "out"), { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !/woff2|svg/.test(f.name)).map((f) => join(f.parentPath, f.name));
  for (const f of files) { const h = await readFile(f, "utf8"); assert.ok(!h.includes("정답1번이름") && !h.includes("ans-1"), `오늘 답이 ${f} 에 있음`); for (const x of ["물음 2", "slug-2", "정답2번이름", "ans-2"]) assert.ok(!h.includes(x), `안 열린 문제의 ${x} 가 ${f} 에 있음`); }
  assert.ok((await s.read("index.html")).includes("정답0번이름")); // 어제 문제는 첫 화면 아래에 먹이 걷힌 채로 있다
});
// 둘 포개기의 원문에는 이름이 그대로 있다. 오늘이나 며칠 뒤 문제의 질문에서 온 말이면 단서와 답이 미리 보인다
test("사이트 : 둘 포개기에 오늘 문제와 아직 안 연 문제의 질문에서 온 말이 새지 않고, 남은 말이 모자란 이름은 뺐다가 문제가 지나가면 돌아온다", async () => {
  const say = (t, i, q = `slug-${i}`) => ({ t, by: 3, ais: 3, why: [], from: { ai: "가", q, question: `물음 ${i}`, s: `${t} 원문` } }), says = (n) => [say(`${n} 어제 말`, 0), say(`${n} 딴 말`, 77, "other"), say(`${n} 오늘 말`, 1), say(`${n} 내일 말`, 2)];
  const names = ["흰산", "검은산", "누런산"].map((name, k) => ({ name, slug: `m${k}`, answers: 5, sentences: 9, says: k === 2 ? says(name).slice(1) : says(name) })), du = { "2026-12-27.json": { week: "2026-12-27", sample: false, rule: { says: 7 }, fields: [{ key: "k", name: "산", questions: 3, names, same: { "0-1": [[0, 2, 2, "비밀 까닭"], [1, 2, 2, "비밀 까닭"], [0, 1, 1, "딴 까닭"], [1, 1, 1, "딴 까닭"]] } }] } };
  const at = (today) => make({ "2026-12-27.json": week([one(0), one(1), one(2)]) }, today, undefined, { base: "https://blotted-out.example", du }), now = await at("2026-12-30"), home = await now.read("two/index.html");
  assert.ok(home.includes("흰산 어제 말") && home.includes("검은산 딴 말") && home.includes("딴 까닭"));
  for (const [f, h] of await now.all()) if (f.includes("/two/")) for (const x of ["오늘 말", "내일 말", "slug-1", "slug-2", "물음 1", "물음 2", "비밀 까닭", "누런산"]) assert.ok(!h.includes(x), `${x} 가 ${f} 에 있음`);
  assert.ok((await now.read("sitemap.xml")).includes("m0~m1") && !(await now.read("sitemap.xml")).includes("m2")); await assert.rejects(now.read("two/k/m0~m2/index.html"));
  const later = await at("2027-01-02"); assert.ok((await later.read("two/k/m0~m1/index.html")).includes("흰산 내일 말")); assert.ok((await later.read("two/k/m0~m2/index.html")).includes("누런산 내일 말"));
  // 남은 이름이 둘이 안 되면 그 쪽을 아예 만들지 않는다
  du["2026-12-27.json"].fields[0].names.length = 1; const bare = await at("2026-12-30"); await assert.rejects(bare.read("two/index.html")); assert.ok(!(await bare.read("sitemap.xml")).includes("two/"));
});
// 짝에는 질문과 GenRank.com 원문 주소가 함께 실린다. 이름만 견주면 며칠 뒤 문제의 질문과 답이 보이는 주소가 먼저 나간다
test("사이트 : 이름만 다른 두 문장에서 아직 안 열린 문제와 오늘 문제의 질문 · 원문 주소가 새지 않는다(만든 파일을 모두 훑는다)", async () => {
  const S = (name, i, q = `slug-${i}`, question = `물음 ${i}`) => ({ name, slug: name, ai: "AI", q, question, parts: [{ ink: "answer", j: "은/는" }, { t: " 국물이 진합니다." }], inks: [`${name}은`] });
  const pair = (a, b) => ({ a, b }), names = (i) => ({ answer: { name: `정답${i}번이름`, slug: `ans-${i}`, count: 6 }, names: [`정답${i}번이름`, `별명${i}번`], cards: one(i).cards.map((c) => ({ ...c, inks: [`정답${i}번이름은`] })) });
  const weeks = { "2026-12-27.json": week([one(0, names(0)), one(1, names(1)), one(2, names(2)), one(9, { ...names(9), date: "2027-01-20" })]) };
  const pairs = [pair(S("달빛면", 0), S("구름탕", 50)), pair(S("오늘짝가", 1), S("오늘짝나", 50)), pair(S("앞짝가", 50), S("앞짝나", 2)), pair(S("먼짝가", 9), S("먼짝나", 9)), pair(S("별명2번", 50), S("새벽면", 51)), pair(S("같은질문", 77, "딴-주소", "물음 2"), S("새벽탕", 51))];
  const s = await make(weeks, "2026-12-30", undefined, { base: "https://blotted-out.example", tw: { "2026-12-27.json": { week: "2026-12-27", sample: false, total: 100, twins: 20, pairs } } });
  const t = await s.read("twins/index.html"), home = await s.read("index.html"); assert.ok(t.includes("달빛면") && t.includes("/ko-kr/q/slug-0"));
  for (const x of ["slug-1", "물음 1", "오늘짝", "정답1번이름"]) assert.ok(!t.includes(x), `오늘 문제의 ${x} 가 /twins/ 에 있음`);
  for (const [f, h] of await s.all()) for (const x of ["slug-2", "물음 2", "slug-9", "물음 9", "앞짝", "먼짝", "별명2번", "같은질문"]) assert.ok(!h.includes(x), `안 열린 문제의 ${x} 가 ${f} 에 있음`);
  // 문제가 하나도 안 열린 날에는 그 문제들에서 나온 짝이 모두 빠진다
  const none = await make(weeks, "2026-12-28", undefined, { base: "https://blotted-out.example", tw: { "2026-12-27.json": { week: "2026-12-27", sample: false, total: 100, twins: 20, pairs: pairs.slice(0, 4) } } });
  await assert.rejects(none.read("twins/index.html")); for (const [f, h] of await none.all()) assert.ok(!/물음 \d|slug-\d/.test(h), f);
  assert.match(home, /2026년 12월 27일 주에 잰 답변을 먹칠이 직접 센 숫자입니다\. 출처: <a href="https:\/\/www\.genrank\.com\/ko-kr">GenRank\.com<\/a>/);
});
test("사이트 : 첫 HTML 에 오늘 질문과 첫 장, 고를 이름이 들어 있고, 지난 문제의 답과 잰 주 · 원문 주소가 이어진다", async () => {
  const s = await make({ "2026-12-27.json": week([one(0), one(1)]) }, "2026-12-30"), h = await s.read("index.html");
  assert.match(h, /<h1>물음 1<\/h1>/); assert.match(h, /<html lang="ko" data-day="2026-12-30" data-slug="slug-1">/); assert.ok(h.includes("AI0의 답변") && h.includes("딴이름") && !h.includes("문제를 펴는 중입니다"));
  const last = h.match(/<section class="last"[\s\S]*?<\/section>/)[0]; assert.ok(last.includes("<h2>12월 29일에 지운 이름</h2>") && last.includes("물음 0") && last.includes("<mark>정답이름</mark>") && /주에 잰 답변, <a href="https:\/\/www\.genrank\.com\/ko-kr\/q\/slug-0">/.test(last) && last.includes("https://www.genrank.com/ko-kr/e/%EB%8B%B5-%EC%9D%B4%EB%A6%84") && last.includes("https://www.genrank.com/ko-kr/c/food-noodle"));
  assert.equal(JSON.parse(h.match(/id="play">(.*?)<\/script>/)[1]).n, 2);
  // 다시 만들어 올리기 전에 자정을 넘기면 「어제」는 거짓이 된다. 위 문제의 답으로 읽히지 않게 이름보다 먼저 알린다
  assert.ok(!h.includes("어제")); assert.ok(last.indexOf("위 문제의 답이 아닙니다") > 0 && last.indexOf("위 문제의 답이 아닙니다") < last.indexOf("정답이름"));
});
test("첫 화면 : 질문이 AI 에게 물은 것이고 검은 칸이 AI 가 가장 많이 말한 이름임을 한 줄씩으로 알린다", () => {
  const text = (h) => h.replace(/<[^>]+>/g, "").trim(), h = headHTML({ n: 7, question: "라면 추천해 줘" }), [before, after] = h.split(/<h1>.*<\/h1>/);
  assert.ok(text(before).endsWith("AI 여섯 곳에 물었습니다")); assert.equal(text(after), "검은 칸은 AI가 가장 많이 말한 이름, 무엇일까요?");
  // 진한 먹은 붓이 덮고, 옅은 먹에는 무엇을 가렸는지 적어 둔다
  const s = sheetHTML({ ai: "가", parts: [A, T(" 말고 "), O, T(" 어때요")] }, 0); assert.ok(s.includes(">맞힐 이름</i>") && s.includes(">다른 이름</i>"));
});
test("사이트 : 분야와 이름마다 주소가 있고, 이름 쪽은 문제가 열린 이튿날부터 생긴다", async () => {
  const s = await make({ "2026-12-27.json": week([one(0), one(1, { answer: { name: "정답이름", slug: "오늘/답", count: 6 } })]) }, "2026-12-30"), f = await s.read("c/food-noodle/index.html"), e = await s.read("e/답-이름/index.html");
  assert.ok(f.includes("<h1>라면 문제</h1>") && f.includes("물음 0") && f.includes("물음 1") && !f.includes("정답이름") && f.includes("https://www.genrank.com/ko-kr/c/food-noodle"));
  assert.ok(e.includes("<h1>정답이름에서 이름을 지우면</h1>") && e.includes("물음 0") && e.includes("https://www.genrank.com/ko-kr/e/%EB%8B%B5-%EC%9D%B4%EB%A6%84")); await assert.rejects(s.read("e/오늘-답/index.html"));
  assert.ok((await s.read("past/index.html")).includes('href="../c/food-noodle/"'));
});
test("사이트 : 질문에 태그를 닫는 글이 있어도 페이지가 끊기지 않는다", async () => {
  const h = await (await make({ "a.json": week([one(0, { question: "</script><img src=x onerror=alert(1)>" })]) }, "2026-12-30")).read("index.html");
  assert.ok(!h.includes("<img src=x")); assert.equal(JSON.parse(h.match(/id="days">(.*?)<\/script>/)[1])[0][2], "</script><img src=x onerror=alert(1)>");
});
test("사이트 : 승인한 문제가 없으면 빈 채로 만들고 견본이라고 하지 않는다. 옛 문제가 남아 있으면 알리고 멈춘다", async () => {
  const none = await make({}, "2026-12-30"); assert.equal(none.plays.length, 0); assert.ok(!(await none.read("index.html")).includes("견본"));
  const s = await make({ "a.json": week([one(0), one(1)]) }, "2026-12-30");
  await assert.rejects(make({ "a.json": week([one(0)]) }, "2026-12-30", s.dir), /옛 문제\(2호\)/);
});
test("견본 문제에는 견본이라고 적히고 없는 질문 주소로 잇지 않는다", async () => {
  const s = await make({ "sample-x.json": week([one(0, { date: null })], true) }, "2026-12-30"), h = await s.read("q/1/index.html");
  assert.ok(h.includes("견본 문제입니다")); assert.ok(!h.includes("/ko-kr/q/"));
});

test("날이 지난 문제만 답과 근거를 글로 싣고, 검색 결과의 짧은 글에는 답이 나오지 않게 한다", async () => {
  const s = await make({ "a.json": week([one(0), one(1)]) }, "2026-12-30"), h = await s.read("q/1/index.html");
  const box = h.match(/<details class="read">([\s\S]*?)<\/details>/)[1];
  assert.match(box, /data-nosnippet/); assert.match(box, /<mark>정답이름<\/mark>입니다/);
  assert.ok(!h.replace(box, "").includes("정답이름")); assert.ok(!(await s.read("q/2/index.html")).includes("<details"));
});
test("사이트 지도 : 배포 주소가 있으면 열린 문제만 싣고, 대표 주소와 공유 그림은 온전한 주소로 적는다", async () => {
  const dir = await tempDir(); await mkdir(join(dir, "og"), { recursive: true });
  for (const f of ["main.png", "slug-0.png", "slug-2.png"]) await writeFile(join(dir, "og", f), "그림");
  const s = await make({ "a.json": week([one(0), one(1), one(2)]) }, "2026-12-30", dir, { base: "https://blotted-out.example" });
  const map = await s.read("sitemap.xml"); assert.deepEqual([...map.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), ["", "past/", "c/food-noodle/", "q/1/", "q/2/", "e/%EB%8B%B5-%EC%9D%B4%EB%A6%84/"].map((u) => `https://blotted-out.example/${u}`));
  assert.match(await s.read("robots.txt"), /Sitemap: https:\/\/blotted-out\.example\/sitemap\.xml/);
  const [a, b, c] = await Promise.all([1, 2, 3].map((n) => s.read(`q/${n}/index.html`)));
  assert.ok(a.includes('<link rel="canonical" href="https://blotted-out.example/q/1/">')); assert.ok(a.includes('content="https://blotted-out.example/og/slug-0.png"')); assert.ok(b.includes("/og/main.png"));
  assert.ok(c.includes("noindex") && !c.includes("canonical")); await assert.rejects(s.read("og/slug-2.png"));
  await assert.rejects(make({}, "2026-12-30", undefined, { base: "http://a.example" }), /배포 주소가 이상합니다/);
});
test("견본이나 배포 주소가 없을 때는 검색에 내놓지 않는다", async () => {
  const s = await make({ "sample-x.json": week([one(0, { date: null })], true) }, "2026-12-30", undefined, { base: "https://blotted-out.example/" });
  assert.ok(!(await s.read("sitemap.xml")).includes("<loc>")); assert.match(await s.read("q/1/index.html"), /name="robots" content="noindex"/);
  const n = await make({ "a.json": week([one(0)]) }, "2026-12-30"); assert.ok(!(await n.read("sitemap.xml")).includes("<loc>")); assert.ok(!(await n.read("q/1/index.html")).includes("og:image"));
});
test("없는 주소 화면은 뿌리 주소로 잇고 검색에서 빠진다", async () => {
  const h = await (await make({ "a.json": week([one(0)]) }, "2026-12-30")).read("404.html");
  assert.match(h, /noindex/); assert.match(h, /href="\/style\.css"/); assert.match(h, /href="\/past\/"/); assert.match(h, /출처: <a href="https:\/\/www\.genrank\.com/);
});
test("보관함 : 푼 문제에만 이름이 드러나고, 풀던 문제와 못 맞힌 문제를 가른다", () => {
  const list = [[3, "2026-12-31", "셋", "c"], [2, "2026-12-30", "둘", "b"], [1, "2026-12-29", "하나", "a"]];
  const mine = { 1: { done: "hit", open: 2, name: "고래등짬뽕" }, 2: { done: null, open: 3, name: "새면안됨" } }, h = pastHTML(list, "../", mine, "2026-12-31");
  assert.ok(h.includes("<mark>고래등짬뽕</mark>") && h.includes("둘째 장에서 맞힘") && h.includes("셋째 장까지 폄") && h.includes("아직 안 풂") && h.includes("오늘 문제")); assert.ok(!h.includes("새면안됨"));
  assert.match(pastSay(list, mine), /3문제 가운데 1문제를 풀어 1문제를 맞혔습니다/); assert.equal(pastState({ done: "miss", open: 6 }), "못 맞힘"); assert.match(pastHTML([], "../"), /아직 열린 문제가 없습니다/);
});

test("만든 날 열리지 않은 문제의 자료는 접혀 있고, 여는 날 펴면 그대로다. 날짜 경계는 여는 날 자정이다", async () => {
  const w = { "a.json": week([one(0)]) }; // 2026-12-29 에 열린다
  const before = JSON.parse(await (await make(w, "2026-12-28")).read("d/1.json")), on = await make(w, "2026-12-29"), after = await make(w, "2026-12-30");
  assert.deepEqual(Object.keys(before), ["shut"]); assert.equal(readPlay(before, 1).question, "물음 0"); assert.deepEqual(readPlay(before, 1), JSON.parse(await on.read("d/1.json")));
  assert.ok((await on.read("q/1/index.html")).includes("<h1>물음 0</h1>") && !(await on.read("q/1/index.html")).includes("<details")); assert.ok((await after.read("q/1/index.html")).includes("<details"));
});
test("내보내는 화면에는 보안 머리말이 막을 것(제자리 모양 · 제자리 스크립트)이 없다", async () => {
  const s = await make({ "a.json": week([one(0), one(1)]) }, "2026-12-30");
  for (const f of ["index.html", "q/1/index.html", "past/index.html", "404.html"]) { const h = await s.read(f); assert.ok(!/ style=| on\w+=/.test(h), f); assert.equal([...h.matchAll(/<script([^>]*)>/g)].filter((m) => !/src=|application\/(?:ld\+)?json/.test(m[1])).length, f === "404.html" ? 0 : 1, f); }
  // 제자리 스크립트는 하나뿐이고, 머리말에 그 지문이 있다
  const h = await s.read("index.html"), own = [...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]); assert.deepEqual(own, [EARLY]);
  assert.ok((await s.read("_headers")).includes(`'sha256-${createHash("sha256").update(own[0]).digest("base64")}'`)); assert.equal([...(await s.read("q/1/index.html")).matchAll(/<script>/g)].length, 1);
});
test("미리보기 서버 : 밖으로 나가지 않고, 다른 사이트로 넘기지 않고, 없는 주소는 404 화면", async () => {
  const s = await make({ "a.json": week([one(0)]) }, "2026-12-30"), server = await serve({ dir: join(s.dir, "out") }), at = `http://127.0.0.1:${server.address().port}`;
  const go = (p) => fetch(at + p, { redirect: "manual" });
  try {
    const home = await go("/"); assert.equal(home.status, 200); assert.match(home.headers.get("content-security-policy"), /default-src 'self'/);
    assert.equal((await go("/%2Fevil.example/x")).headers.get("location"), "/evil.example/x/"); assert.equal((await go("/past")).headers.get("location"), "/past/");
    assert.ok([403, 404].includes((await go("/%2e%2e%2fin/a.json")).status)); const none = await go("/none/"); assert.equal(none.status, 404); assert.match(await none.text(), /없는 주소입니다/);
    await writeFile(join(s.dir, "out/_headers"), "/*\n  X-New: 1\n"); assert.equal((await go("/")).headers.get("x-new"), "1"); // 켜 둔 채 다시 만들어도 새 머리말로 연다
  } finally { server.close(); }
});
test("지난번 견본의 공유 그림이 남아 있으면 알리고 멈춘다", async () => {
  const dir = await tempDir(); await mkdir(join(dir, "og")); await mkdir(join(dir, "out/og"), { recursive: true }); await writeFile(join(dir, "og/main.png"), "그림"); await writeFile(join(dir, "out/og/old.png"), "옛 그림");
  await assert.rejects(make({ "a.json": week([one(0)]) }, "2026-12-30", dir), /옛 공유 그림\(old\.png\)/);
});

test("늘 붙는 말 : 누를 단추와 접힌 근거 문장. 못 골랐으면 「없습니다」라고 적지 않고 칸을 내지 않는다. 글 속의 꺾쇠는 태그가 되지 않는다", () => {
  const h = wordsHTML({ words: [{ w: "국물", by: [{ ai: "가", s: ["이 ", "국물", "이 <b>붉다"] }] }] });
  assert.match(h, /<button aria-expanded="false" aria-controls="w0">국물<\/button>/); assert.match(h, /<ul id="w0" hidden/); assert.ok(h.includes("이 <mark>국물</mark>이 &lt;b&gt;붉다"));
  for (const a of [{ words: [] }, {}]) for (const open of [false, true]) assert.equal(wordsHTML(a, open), "");
});
test("데이터 옆에 잰 주와 원문 링크가 있다 : 문제, 글로 읽기, 보관함", async () => {
  assert.match(whenHTML({ week: "2026-12-27", link: "https://www.genrank.com/ko-kr/q/x" }), /2026년 12월 27일 주에 잰 답변, <a href="https:\/\/www\.genrank\.com\/ko-kr\/q\/x">/);
  const s = await make({ "a.json": week([one(0), one(1)]) }, "2026-12-30"), past = await s.read("past/index.html");
  assert.equal(past.match(/2026년 12월 27일 주에 잰 답변, <a href="https:\/\/www\.genrank\.com\/ko-kr\/q\/slug-\d">/g).length, 2); assert.match((await s.read("q/1/index.html")).match(/<details[\s\S]*<\/details>/)[0], /주에 잰 답변, <a href/);
});

test("이레 뒤보다 먼 문제는 주소도 자료도 만들지 않고, 닫힌 문제의 머리말은 열린 뒤에도 참이다", async () => {
  const far = one(9, { n: 10, date: "2027-01-20", question: "먼 물음", slug: "far-slug" }), s = await make({ "a.json": week([one(0), one(1), one(2), far]) }, "2026-12-30");
  assert.deepEqual(s.plays.map((p) => p.n), [1, 2, 3]); await assert.rejects(s.read("q/10/index.html")); await assert.rejects(s.read("d/10.json"));
  const h = await s.read("q/3/index.html"); assert.match(h, /name="robots" content="noindex"/); assert.ok(!/열리지 않은 문제/.test(h.split("</head>")[0]));
});
test("배포 주소는 설정 파일의 base 에서 읽고, 따로 주면 그것이 먼저다", async () => {
  const w = { "a.json": week([one(0)]) }, s = await make(w, "2026-12-30", undefined, { site: "https://blotted-out.example/", base: undefined }); assert.ok((await s.read("index.html")).includes('<link rel="canonical" href="https://blotted-out.example/">'));
  assert.ok(!(await (await make(w, "2026-12-30", undefined, { site: "https://blotted-out.example/", base: "" })).read("index.html")).includes("canonical"));
});
test("진짜 문제가 있는데 배포 주소를 비우면 멈추고, 이상한 주소는 한국어로 알린다", async () => {
  await assert.rejects(make({ "a.json": week([one(0)]) }, "2026-12-30", undefined, { base: undefined }), /배포 주소가 비어 있습니다/);
  for (const b of ["blotted-out.example", "https://blotted-out.example/index.html", "https://a.example/?x=1"]) await assert.rejects(make({}, "2026-12-30", undefined, { base: b }), /배포 주소/);
});
test("공유 그림이 옛 글로 그려져 있으면 싣지 않고 멈춘다", async () => {
  const dir = await tempDir(); await mkdir(join(dir, "og")); await writeFile(join(dir, "og/slug-0.png"), "그림"); await writeFile(join(dir, "og/index.json"), JSON.stringify({ "slug-0": "0000" }));
  await assert.rejects(make({ "a.json": week([one(0)]) }, "2026-12-30", dir), /옛 글로 그려져/);
});
test("승인 : 일곱 개가 안 되면 비는 날을 알리고, 번호를 빈칸으로 나누면 덮어쓰지 않고 멈춘다", async () => {
  const conf = { playFrom: 2, perWeek: 7 }, a = approve({ week: "2026-12-27", sample: false, puzzles: [{ slug: "a" }, { slug: "b" }] }, [1, 2], [], conf); assert.deepEqual(emptyDays(a, conf), ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
  const { spawnSync } = await import("node:child_process"), r = spawnSync(process.execPath, ["src/approve.mjs", "2099-01-04", "1", "2", "3"], { encoding: "utf8" }); assert.equal(r.status, 1); assert.match(r.stderr, /쉼표로 이어/);
});
test("이름 찾기 : 자판에서 붙은 겹자음도 첫소리로 푼다", () => { assert.ok(match("감성 캠핑", "ㄳㅋㅍ")); assert.ok(match("밥상국수", "ㅄㄱㅅ")); });

test("끼워 본 이름 : 같은 답변에 나온 이름도 참인 말로 적고, 못 찾은 이름을 없다고 단정하지 않는다", () => {
  const h = triedHTML({ tried: { 달빛판: { slug: "y" }, 구슬나라: { slug: "x", ai: "가", line: "구슬이 굴러갑니다." } } }, ["달빛판", "구슬나라", "칠교"]);
  assert.ok(h.includes("<b>달빛판</b>은 여섯 답변에 정답 말고도 나온 이름입니다.</p>") && h.includes("가의 말은 이렇습니다. 「구슬이 굴러갑니다.」") && h.includes("<b>칠교</b>는 여섯 답변에서 찾지 못한 이름입니다."));
  for (const x of ["다른 답변", "어디에도 없는", "누구에게나", "떼어 말한 문장은 없습니다"]) assert.ok(!h.includes(x), x);
});
test("이름만 다른 두 문장 : 권한 문장이라고 적지 않고, 잰 주와 원문은 접힌 곳 밖에 한 번씩, 센 방법에 길이 조건이 있다", () => {
  const S = (name, q) => ({ name, ai: "가", q, question: `${q} 물음`, parts: [A, T(" 글")], inks: [name] }), w = { week: "2026-12-20", sample: false, total: 2431, twins: 318, rule: { letters: 16, max: 110, near: 0.6 }, pairs: [{ a: S("달빛면", "a"), b: S("구름탕", "a") }, { a: S("솔잎면", "b"), b: S("새벽탕", "c") }] }, h = twinsHTML([w]);
  assert.match(twinsText(w), /318개는 다른 이름을 두고 쓴 문장과 거의 같은 말이었습니다/); assert.ok(!/권한 문장|추천 문장|열에 여섯 넘게/.test(h + twinsText(w)));
  const out = h.replace(/<details>[\s\S]*?<\/details>/g, ""), links = [...out.matchAll(/\/ko-kr\/q\/(\w+)"/g)].map((m) => m[1]); assert.deepEqual(links, ["a", "b", "c"]); assert.ok(out.includes("2026년 12월 20일 주에 잰 답변") && out.includes("(이름이 보입니다)"));
  assert.ok(!/<mark>|달빛면|구름탕|솔잎면|새벽탕/.test(out.replace(/<h2>센 방법[\s\S]*/, ""))); assert.ok(h.includes("16자가 안 되는") && h.includes("110자가 넘는") && h.includes("열에 여섯 이상") && h.includes("말리는 문장인지는 가르지 않았습니다"));
});
test("첫 화면 설명 : 「가장 많이 나온 이름」이 아니라 「AI가 가장 많이 말한 이름」이라고 쓴다", () => {
  assert.ok(aboutHTML([], "./").includes("AI가 가장 많이 말한 이름을 먹으로 지웠습니다")); assert.ok(!/가장 많이 나온/.test(aboutHTML([], "./")));
});
test("풀다가 인터넷이 끊겨도 답 화면이 깨지지 않는다 : 근거 표의 먹점과 틀린 이름의 줄은 나중에 받는 그림이 아니다", async () => {
  const h = basisHTML({ root: "./", sources: { total: 1, list: [{ title: "글", domain: "d.example", ais: ["가"] }] } }, ["가", "나"]); assert.ok(!h.includes("<img")); assert.match(h, /role="img" aria-label="달았음"/);
  const s = await make({ "a.json": week([one(0), one(1)]) }, "2026-12-30"); for (const [f, x] of await s.all()) assert.ok(!/a\/(?:drop|strike)\.svg/.test(x), f);
});
test("그리기 전 스크립트 : 놀이 파일이 늦으면 4초에 받는 중, 9초에 다시 열라고 알리며 가려 둔 것을 풀고, 다 왔으면 아무 말도 하지 않는다", async () => {
  const { runInNewContext } = await import("node:vm"); let opened = 0; const link = {};
  const go = (on) => { const set = new Set(["hold", "stale"]), late = { hidden: true, className: "late", querySelector: () => link }, jobs = [], h = { dataset: { ...(on ? { on: "1" } : {}) }, classList: { add: (c) => set.add(c), remove: (c) => set.delete(c) } }; runInNewContext(EARLY, { document: { documentElement: h, getElementById: () => late }, localStorage: { getItem: () => null }, location: { reload: () => opened++ }, setTimeout: (f, ms) => jobs.push([ms, f]), Date }); const see = {}; for (const [ms, f] of jobs.sort((a, b) => a[0] - b[0])) { f(); see[ms] = [late.hidden ? "" : late.className, set.has("hold"), set.has("stale")]; } return see; };
  assert.deepEqual(go(true), { 4000: ["", true, true], 9000: ["", true, true] }); assert.equal(link.onclick, undefined); // 스크립트가 왔으면 가린 것은 새로 그린 뒤에 app.js 가 푼다
  assert.deepEqual(go(false), { 4000: ["late slow", false, true], 9000: ["late gone", false, false] }); assert.equal(link.onclick(), false); assert.equal(opened, 1); // 주소의 # 뒤(귀띔)를 지키며 다시 연다
  const h = await (await make({ "a.json": week([one(0)]) }, "2026-12-30")).read("index.html"), late = h.match(/<p class="late" id="late"[\s\S]*?<\/p>/)[0]; assert.match(late, /hidden><\/p>$/); assert.ok(!h.replace(/<script>[\s\S]*?<\/script>/g, "").includes("받지 못했습니다")); // 글만 읽는 기계가 정말 못 받은 것으로 읽지 않게, 안내는 그때 가서 넣는다
});
test("두 탭 : 먼저 끝낸 기록은 덮지 않고 빠진 이름만 채우며, 둘 다 푸는 중이면 더 많이 편 쪽을 남긴다", async () => {
  const box = new Map(), was = [globalThis.document, globalThis.localStorage]; globalThis.document = { querySelector: () => ({ textContent: "[]" }) };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, writable: true, value: { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) } });
  try {
    const { store } = await import("../site/store.js"), at = () => store.all().a;
    store.put("a", { open: 4, wrong: ["가", "나", "다"], done: null }); store.put("a", { open: 2, wrong: ["라"], done: null }); assert.equal(at().open, 4); assert.equal(at().wrong.length, 3);
    store.put("a", { open: 2, wrong: ["라"], done: "hit" }); store.put("a", { open: 6, wrong: [], done: "miss", name: "정답", question: "물음" }); assert.deepEqual([at().open, at().done, at().name, at().question], [2, "hit", "정답", "물음"]);
    store.put("a", { open: 3, wrong: [], done: null }); assert.equal(at().done, "hit"); store.put("b", { open: 1, wrong: [], done: null }); store.put("b", { open: 2, wrong: [], done: null }); assert.equal(store.all().b.open, 2);
  } finally { [globalThis.document, globalThis.localStorage] = was; }
});
test("친구에게 내기 : 보내는 단추가 답변 다섯 장보다 먼저 오고, 답변 아래에 잰 주와 원문이 붙는다. 귀띔 예시는 어느 분야에나 맞는다", async () => {
  const js = await readFile(new URL("../site/give.js", import.meta.url), "utf8"), at = (x) => { const i = js.indexOf(x); assert.ok(i > 0, x); return i; };
  assert.ok(at('id="hint"') < at('id="send"') && at('id="send"') < at('class="picks"') && at('class="picks"') < at("${whenHTML(p,")); assert.ok(!/끓여 준/.test(js));
});
// 브라우저 없이 잴 수 없는 것 가운데, 실제로 한 번씩 났던 일만 글로 지켜 본다
test("화면 코드 : 틀린 기록은 연출보다 먼저 적고, 새 문제가 있을 때만 알리고, 「지난 문제」가 머리글에 덮이지 않는다", async () => {
  const [js, css] = await Promise.all(["app.js", "style.css"].map((f) => readFile(new URL(`../site/${f}`, import.meta.url), "utf8")));
  const reply = js.slice(js.indexOf("const reply = async")), z = (s) => Number(css.match(new RegExp(`^\\${s} \\{[^}]*z-index: (\\d+)`, "m"))?.[1]);
  assert.ok(reply.indexOf("advance()") > 0 && reply.indexOf("advance()") < reply.indexOf("await cross(")); // 연출 도중에 새로 열어도 틀린 것이 남는다
  assert.match(js, /#next-day"\) && days\.some\(\(d\) => !d\[1\] \|\| d\[1\] === today\(\)\)/); assert.ok(z(".go") > z(".head")); // 붓 위에 올린 머리글이 오른쪽 위 갈피를 덮어 눌리지 않던 일
  assert.ok(!/querySelector(?:All)?\([^)]*:has\(/.test(js)); // :has 를 모르는 브라우저에서는 놀이가 멈춘다
});
