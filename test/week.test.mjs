import test from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { tempDir } from "./tmp.mjs";
import { SampleSource, ApiSource, listDir } from "../src/genrank.mjs";
import { makeWeek, notice, narrow } from "../src/make-week.mjs";
import { judge, choiceList } from "../src/select.mjs";
import { toSentences, pickClue, MAX_CLUE } from "../src/clue.mjs";
import { norm } from "../src/mask.mjs";
const fields = JSON.parse(await readFile("config/fields.json", "utf8")), extra = JSON.parse(await readFile("config/mask-extra.json", "utf8")).terms;
const src = new SampleSource();
const run = async (o = {}) => makeWeek({ src, week: "2026-12-20", fields, extra, keys: await src.keys(), log() {}, ...o });

test("견본 여덟 질문 : 문제 넷, 버림 넷과 그 까닭", async () => {
  const { got, dropped } = await run();
  assert.deepEqual(got.map((g) => g.puzzle.answer.name).sort(), ["고래등짬뽕", "노래주머니", "도깨비시장", "은비늘숲길"].sort());
  const why = Object.fromEntries(dropped.map((d) => [d.slug, d.why]));
  assert.match(why["sample-noodle-tie"], /동률/); assert.match(why["sample-boardgame-split"], /3곳뿐/);
  assert.match(why["sample-trail-short"], /답변이 4곳/); assert.match(why["sample-player-clinic"], /병원/);
});
test("모든 문제 : 단서 여섯 장, 짧고, 가린 문장 어디에도 정답 이름이 없다", async () => {
  for (const { puzzle: p, problems } of (await run()).got) {
    assert.equal(problems.length, 0); assert.equal(p.cards.length, 6);
    assert.equal(new Set(p.cards.map((c) => c.ai)).size, 6);
    const shown = norm(JSON.stringify(p.cards.map((c) => c.parts)));
    for (const n of p.names) if (norm(n).length > 2) assert.ok(!shown.includes(norm(n)), `${p.answer.name} : ${n}`);
    for (const c of p.cards) if (c.full) assert.ok(c.full.length <= MAX_CLUE);
    assert.ok(p.choices.includes(p.answer.name)); assert.deepEqual(p.choices, [...p.choices].sort((a, b) => a.localeCompare(b, "ko")));
  }
});
test("보기 이름의 분야 : 질문에 넓은 분야만 적혀 있으면 우리가 물은 분야를, 더 좁은 분야가 있으면 그쪽을 쓰고 모자라면 채운다", async () => {
  const toys = "products-baby-toys"; assert.equal(narrow(["products", "products-baby"], toys), toys); assert.equal(narrow(["products", toys, `${toys}-blocks`], toys), `${toys}-blocks`); assert.equal(narrow([`${toys}2`], toys), toys); assert.equal(narrow(undefined, toys), toys); assert.equal(narrow([toys]), toys);
  const [home] = await src.keys(), asked = [], wide = { fieldName: (k) => src.fieldName(k), entity: (id) => src.entity(id), questions: (k) => src.questions(k), ranked: async (k) => { asked.push(k); return k === home ? src.ranked(k) : (await src.ranked(home)).slice(0, 2); }, results: async (l) => (await src.results(l)).map((r) => ({ ...r, question: { ...r.question, categories: ["sample", `${home}-small`] } })) };
  const plain = (await run({ keys: [home] })).got.map((g) => g.puzzle.choices), got = (await run({ keys: [home], src: wide })).got.map((g) => g.puzzle.choices);
  assert.ok(plain.length); assert.deepEqual(got.map((c) => c.length), plain.map((c) => c.length)); assert.ok(asked.includes(`${home}-small`) && asked.includes(home));
});
test("이름을 말하지 않은 AI 는 맨 끝 장", async () => {
  const p = (await run()).got.find((g) => g.puzzle.answer.name === "은비늘숲길").puzzle;
  assert.deepEqual(p.cards.map((c) => c.named), [true, true, true, true, true, false]); assert.equal(p.answer.count, 5);
});
test("이미 낸 정답은 다시 내지 않는다", async () => assert.ok(!(await run({ used: [{ slug: "x", answer: "고래등 짬뽕" }] })).got.some((g) => g.puzzle.answer.name === "고래등짬뽕")));
test("빼기로 한 분야와 사람은 내지 않는다", async () => {
  const r = structuredClone((await src.load()).results[0]);
  r.question.categories = ["services-health-dental"]; assert.match(judge(r, fields).why, /health|dental/);
  const s = { ...src, load: src.load, data: structuredClone(await src.load()) }; Object.setPrototypeOf(s, SampleSource.prototype);
  s.data.entities["noodle-1"].type = "Person"; assert.ok(!(await run({ src: s })).got.some((g) => g.puzzle.answer.name === "고래등짬뽕"));
});
test("고를 이름에 정답과 헷갈리는 이름을 넣지 않는다", () => assert.deepEqual(choiceList({ name: "가나" }, [{ name: "가나 플러스" }, { name: "다라" }], [{ name: "GN" }], ["GN"]), ["가나", "다라"]));
test("표시 글자를 지우고 문장으로 나눈다", () => {
  const s = toSentences("## 추천\n1. **가나면**: 맵다. 그래서 좋다. [1]\n| 이름 | 값 |\n|---|---|\n\n**다라면**\n국물이 맑은 편입니다.");
  assert.equal(s[0].text, "가나면: 맵다."); assert.equal(s.at(-1).label, "다라면");
  assert.equal(pickClue("아무 말도 없습니다.", ["가나면"], []), null);
});

const res = (status, body, h = {}) => ({ ok: status === 200, status, json: async () => body, headers: { get: (k) => h[k] ?? null } });
test("API : 기다리라고 하면 기다렸다 다시, 받은 것은 저장해 다시 묻지 않는다", async () => {
  const cacheDir = await tempDir(), slept = [], calls = [];
  const replies = [res(429, { code: "RATE_LIMITED" }, { "retry-after": "7" }), res(200, { rankings: [{ name: "가" }] })];
  const a = new ApiSource({ key: "test-key", week: "w", cacheDir, log() {}, sleep: async (ms) => slept.push(ms), fetchFn: async (u, o) => { calls.push([u.href, o.headers.Authorization]); return replies.shift(); } });
  assert.equal((await a.ranked("k")).length, 1); assert.equal((await a.ranked("k")).length, 1);
  assert.equal(calls.length, 2); assert.ok(slept.includes(8000)); assert.match(calls[0][0], /language=ko/); assert.equal(a.spent, 1);
});
test("API : 한도를 넘기 전에 멈추고, 오류 글에 열쇠가 없다", async () => {
  const cacheDir = await tempDir();
  const mk = (r, budget = 5) => new ApiSource({ key: "secret-key-value", week: "w", budget, cacheDir, log() {}, sleep: async () => {}, fetchFn: async () => r });
  await assert.rejects(mk(res(200, {}), 5).results(["a", "b", "c", "d", "e", "f"]), /한도 5건/);
  await assert.rejects(mk(res(401, { code: "UNAUTHORIZED" })).entity("x"), (e) => /401/.test(e.message) && !e.message.includes("secret-key-value"));
  await assert.rejects(mk(res(429, { code: "QUOTA_EXCEEDED" })).entity("y"), /한도를 다 썼/);
  assert.throws(() => new ApiSource({}), /GENRANK_API_KEY/);
});
test("명령줄 : 열쇠가 없으면 까닭을 알리고 멈춘다 / 새는 문제는 승인하지 못한다", async () => {
  const { spawnSync } = await import("node:child_process");
  const { mkdir, writeFile, access } = await import("node:fs/promises");
  const a = spawnSync(process.execPath, [path.resolve("src/make-week.mjs"), "--source=api", "--sunday"], { env: { PATH: process.env.PATH }, encoding: "utf8" });
  assert.equal(a.status, 1); assert.match(a.stderr, /GENRANK_API_KEY/);
  const d = await tempDir(); await mkdir(path.join(d, "data/work"), { recursive: true });
  await writeFile(path.join(d, "data/work/t.json"), JSON.stringify({ week: "2026-12-27", puzzles: [{ slug: "a", blocked: true }, { slug: "b", blocked: false, names: ["비밀"] }] }));
  const go = (n) => spawnSync(process.execPath, [path.resolve("src/approve.mjs"), "t", n], { cwd: d, encoding: "utf8" });
  assert.notEqual(go("1").status, 0); await assert.rejects(access(path.join(d, "data/approved/t.json")));
  assert.equal(go("2").status, 0); assert.deepEqual(JSON.parse(await readFile(path.join(d, "data/approved/t.json"), "utf8")).puzzles[0].names, ["비밀"]); // 친구의 귀띔을 막으려면 별명이 있어야 한다
});

test("이미 연 문제는 같은 주를 다시 승인해도 못 바꾸고, 안 연 것은 바꿀 수 있다", async () => {
  const { approve } = await import("../src/approve.mjs"), conf = { playFrom: 2, perWeek: 7, today: "2026-12-30" }, w = { week: "2026-12-27", sample: false, puzzles: ["가", "나", "다", "라"].map((slug) => ({ slug })) };
  const a = approve(w, [1, 2, 3], [], conf); assert.throws(() => approve(w, [3, 1, 2], [a], conf), /1호는 2026-12-29 에 이미 열려/); assert.throws(() => approve(w, [1], [a], conf), /2호/);
  assert.deepEqual(approve(w, [1, 2, 4], [a], conf).puzzles.map((p) => p.slug), ["가", "나", "라"]);
});
test("여럿이 쓰는 곳의 주소는 공식 사이트로 치지 않고, 포트나 대문자가 있어도 공식 사이트를 알아본다", async () => {
  const { buildPuzzle } = await import("../src/make-week.mjs"), sample = JSON.parse(await readFile("data/sample/sample.json", "utf8")), r = structuredClone(sample.results[0]), extra = {}, fields = JSON.parse(await readFile("config/fields.json", "utf8"));
  const run = async (website, url) => { r.responses[0].citations = [{ url, title: "글" }]; return (await buildPuzzle(r, { entity: async () => ({ website, aliases: ["고래짬뽕", "Goraedeung"] }), ranked: async () => sample.ranked["sample-noodle"] }, fields, extra)).puzzle.sources.own; };
  for (const h of ["band.us", "litt.ly", "t.me", "fb.com", "a.wixsite.com", "store.steampowered.com", "smartstore.naver.com", "brunch.co.kr"]) assert.equal(await run(`https://${h}/me`, `https://${h}/other`), 0, h);
  assert.equal(await run("HTTPS://Goraedeung.example:443/", "https://www.goraedeung.example/menu"), 1);
});

// 둘째 독립 검수가 되살려 확인한 것들
const answered = (slug) => ({ question: { slug }, week_start: "2026-12-27", responses: [] });
// 하루 한도가 day 건인 가짜 서버. 물은 질문을 asked 에 적는다
const server = (day, asked, cacheDir) => { let left = day; return new ApiSource({ key: "k", week: "2026-12-27", cacheDir, log() {}, sleep: async () => {}, fetchFn: async (u) => { const slugs = u.searchParams.get("slugs").split(","), h = () => ({ "x-quota-remaining": String(left) }); if (slugs.length > left) return res(429, { code: "QUOTA_EXCEEDED" }, h()); left -= slugs.length; asked.push(...slugs); return res(200, { results: slugs.filter((x) => x !== "없는-질문").map(answered), missing: [] }, h()); } }); };
test("API : 한도에 걸려 묶음의 크기가 달라져도 이미 받은 질문은 다시 묻지 않는다", async () => {
  const cacheDir = await tempDir(), asked = [], ten = Array.from({ length: 10 }, (_, i) => `q${i}`), first = server(12, asked, cacheDir);
  assert.equal((await first.results(["a", "b", "없는-질문"])).length, 2); await assert.rejects(first.results(ten), /한도를 다 썼/); assert.equal(asked.length, 12); // 셋을 받고 남은 아홉으로 아홉을 받은 뒤 멈춘다
  const again = server(100, asked, cacheDir); assert.deepEqual((await again.results(ten)).map((r) => r.question.slug), ten); assert.equal((await again.results(["a", "b", "없는-질문"])).length, 2);
  assert.equal(asked.length, 13); assert.equal(new Set(asked).size, 13); assert.equal(again.spent, 1); // 새로 물은 것은 열째 하나뿐이고, 결과가 없던 질문도 다시 묻지 않는다
});
test("API : 묶음째 저장하던 예전 파일도 읽어 쓰고, 쓰다 만 파일이 있어도 멈추지 않는다. 다른 주의 답변은 남기지 않는다", async () => {
  const cacheDir = await tempDir(), dir = path.join(cacheDir, "2026-12-27"), asked = []; await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "0a1b.json"), JSON.stringify({ meta: {}, results: [answered("a"), answered("b")] })); await writeFile(path.join(dir, "2c3d.json"), '{"results":[{"ques'); await writeFile(path.join(dir, "4e5f.json"), JSON.stringify({ entity: { name: "가" } }));
  assert.equal((await server(9, asked, cacheDir).results(["a", "c", "b"])).length, 3); assert.deepEqual(asked, ["c"]);
  const late = new ApiSource({ key: "k", week: "2027-01-03", cacheDir, log() {}, sleep: async () => {}, fetchFn: async () => res(200, { results: [answered("a")] }) }); assert.equal((await late.results(["a"])).length, 1); assert.deepEqual(await readdir(path.join(cacheDir, "2027-01-03")).catch(() => []), []);
});
test("폴더 읽기 : 없는 폴더만 비었다고 하고, 읽지 못한 것은 오류 그대로 넘긴다. 답변이 없던 질문은 이름을 알린다", async () => {
  const dir = await tempDir(); await writeFile(path.join(dir, "글"), "폴더가 아님");
  assert.deepEqual(await listDir(path.join(dir, "없음")), []); assert.deepEqual(await listDir(dir), ["글"]); await assert.rejects(listDir(path.join(dir, "글")), { code: "ENOTDIR" });
  const said = [], api = new ApiSource({ key: "x", week: "2026-12-20", cacheDir: path.join(dir, "raw"), sleep: async () => {}, log: (t) => said.push(t), fetchFn: async () => new Response("{}", { status: 404 }) });
  assert.deepEqual(await api.results(["q1", "q2"]), []); assert.match(said.join(), /답변이 없는 질문 2개 : q1, q2/);
});
test("한도에 걸려 멈춘 것이면 분야를 늘리라고 하지 않는다", () => {
  const cut = notice({ label: "api", safe: 10, stopped: "하루 한도를 다 썼습니다." }); assert.match(cut, /도중에 멈췄습니다.*다시 돌려 이어/); assert.doesNotMatch(cut, /분야를 늘리/);
  assert.match(notice({ label: "api", safe: 10, stopped: "" }), /21개에 11개 모자랍니다.*분야를 늘리/); assert.equal(notice({ label: "api", safe: 21, stopped: "" }), ""); assert.equal(notice({ label: "sample", safe: 4, stopped: "" }), "");
});

const card = (ai, t) => ({ ai, named: true, parts: [{ ink: "answer" }, { t: ` ${t}` }], inks: ["가온면"], full: `가온면 ${t}`, basis: { total: 0 } }), made = (slug, more = {}) => ({ slug, question: `${slug} 물음`, answer: { name: "가온면" }, names: ["가온면"], choices: ["가온면", "나래면"], cards: [card("AI 하나", "국물이 붉다"), card("AI 둘", "면이 굵다")], words: [], tried: { "나래면": { slug: "n" } }, sources: { list: [] }, blocked: false, ...more });
test("이미 연 문제는 다시 승인해도 앞서 승인한 내용 그대로다. --fix 로 적은 호만 장의 차례를 지켜 바뀌고 무엇이 바뀌었는지 알린다", async () => {
  const { approve, openedNotes } = await import("../src/approve.mjs"), conf = { playFrom: 2, perWeek: 7, today: "2026-12-30" }, base = { week: "2026-12-27", sample: false };
  const old = approve({ ...base, puzzles: [made("a"), made("b"), made("c")] }, [1, 2, 3], [], conf); // 1호 12-29, 2호 12-30, 3호 12-31
  const redo = { ...base, puzzles: ["a", "b", "c"].map((s) => made(s, { names: ["가온면", "매운맛"], cards: [card("AI 둘", "면이 아주 굵다"), card("AI 하나", "국물이 붉다")], tried: {} })) };
  const keep = approve(redo, [1, 2, 3], [old], conf); assert.deepEqual(keep.puzzles.slice(0, 2), old.puzzles.slice(0, 2)); assert.deepEqual(keep.puzzles[2].cards.map((c) => c.ai), ["AI 둘", "AI 하나"]); // 안 연 3호는 새 내용이다
  assert.match(openedNotes(redo, [old], keep, conf.today).join("\n"), /1호는 이미 열려.*둘째 장\(AI 둘\) 「■ 면이 굵다」 → 「■ 면이 아주 굵다」.*가린 말 \+매운맛.*--fix=1\n.*2호는/);
  const fix = approve(redo, [1, 2, 3], [old], { ...conf, fix: [1] }), one = fix.puzzles[0]; assert.deepEqual(one.cards.map((c) => c.full), ["가온면 국물이 붉다", "가온면 면이 아주 굵다"]); assert.deepEqual([one.n, one.date, one.names, one.tried], [1, "2026-12-29", ["가온면", "매운맛"], { "나래면": { slug: "n" } }]); assert.deepEqual(fix.puzzles[1], old.puzzles[1]);
  assert.match(openedNotes(redo, [old], fix, conf.today)[0], /1호를 고쳤습니다\(장의 차례는 그대로\).*면이 아주 굵다/); assert.ok(!("blocked" in one));
  assert.throws(() => approve(redo, [1, 2, 3], [old], { ...conf, fix: [3] }), /3호는 이 주에 이미 연 문제가 아닙니다/); assert.throws(() => approve({ ...base, puzzles: [made("a", { answer: { name: "나래면" } }), made("b"), made("c")] }, [1, 2, 3], [old], { ...conf, fix: [1] }), /정답이 달라져/);
  assert.throws(() => approve({ ...base, puzzles: [made("a", { cards: [card("AI 하나", "국물이 붉다"), card("AI 셋", "면이 굵다")] }), made("b"), made("c")] }, [1, 2, 3], [old], { ...conf, fix: [1] }), /AI 가 달라져/);
});
test("다시 만들며 이미 연 문제가 막히거나 목록에서 빠져도 나머지를 승인할 수 있고, 새는 문제로는 고치지 못한다", async () => {
  const { approve } = await import("../src/approve.mjs"), conf = { playFrom: 2, perWeek: 7, today: "2026-12-29" }, base = { week: "2026-12-27", sample: false }, old = approve({ ...base, puzzles: [made("a"), made("b")] }, [1, 2], [], conf);
  const shut = { ...base, puzzles: [made("a", { blocked: true }), made("b"), made("c")] }; assert.deepEqual(approve(shut, [1, 2, 3], [old], conf).puzzles.map((p) => p.slug), ["a", "b", "c"]); assert.throws(() => approve(shut, [1, 2, 3], [old], { ...conf, fix: [1] }), /1번은 자동 검사에서 새는 이름/);
  const gone = approve({ ...base, puzzles: [made("b"), made("c")] }, [1, 2], [old], conf); assert.deepEqual(gone.puzzles.map((p) => [p.n, p.slug]), [[1, "a"], [2, "b"], [3, "c"]]);
});
test("명령줄 : --fix 의 호수를 읽고 바뀐 것을 화면에 적는다. 모르는 옵션이면 멈춘다", async () => {
  const { spawnSync } = await import("node:child_process"), d = await tempDir(), put = async (f, v) => { await mkdir(path.dirname(path.join(d, f)), { recursive: true }); await writeFile(path.join(d, f), JSON.stringify(v)); }, go = (...a) => spawnSync(process.execPath, [path.resolve("src/approve.mjs"), "2026-01-04", ...a], { cwd: d, encoding: "utf8" });
  await put("data/work/2026-01-04.json", { week: "2026-01-04", sample: false, puzzles: [made("a")] }); assert.equal(go("1").status, 0); await put("data/work/2026-01-04.json", { week: "2026-01-04", sample: false, puzzles: [made("a", { names: ["가온면", "매운맛"] })] });
  assert.match(go("1").stdout, /1호는 이미 열려.*--fix=1/); assert.match(go("1", "--fix=1").stdout, /1호를 고쳤습니다.*\+매운맛/); assert.deepEqual(JSON.parse(await readFile(path.join(d, "data/approved/2026-01-04.json"), "utf8")).puzzles[0].names, ["가온면", "매운맛"]); assert.match(go("1", "--force").stderr, /모르는 옵션/);
});
