// 이름만 다르고 말은 같은 두 문장. 글은 모두 지어낸 것이다
import test from "node:test";
import assert from "node:assert/strict";
import { sentences, findTwins, clash } from "../src/twins.mjs";
import { visible } from "../src/mask.mjs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tempDir } from "./tmp.mjs";
import { build } from "../src/build-site.mjs";
const R = (slug, ...answers) => ({ question: { slug, text: `${slug} 추천해 줘` }, week_start: "2026-12-20", models: answers.map((_, i) => ({ model_id: `m${i}`, name: `AI${i}`, weight: 1 })), responses: answers.map(([text, ...names], i) => ({ model_id: `m${i}`, status: "ok", response_text: text, entities: names.map((name) => ({ id: name, slug: name, name })) })) });

test("이름을 지우면 거의 같은 두 문장을 찾고, 서로 다른 이름일 때만 센다", () => {
  const list = sentences([R("a", ["달빛면은 국물이 진하고 면발이 쫄깃해 비 오는 날 많은 사람이 찾습니다.", "달빛면"], ["구름탕은 국물이 진하고 면발이 쫄깃해서 비 오는 날 많은 사람이 찾습니다.", "구름탕"]), R("b", ["달빛면은 국물이 진하고 면발이 쫄깃해 비 오는 날 많은 사람이 찾는 편입니다.", "달빛면"], ["솔바위산은 바위 능선이 길어 장갑과 등산화를 꼭 챙겨 가야 합니다.", "솔바위산"])]);
  const t = findTwins(list); assert.equal(t.total, 4); assert.equal(t.twins, 3); assert.equal(t.pairs.length, 1); assert.deepEqual([t.pairs[0].a.name, t.pairs[0].b.name].sort(), ["구름탕", "달빛면"]);
  for (const s of list) for (const n of ["달빛면", "구름탕", "솔바위산"]) assert.ok(!visible(s.parts).includes(n));
});
test("다른 이름이 섞인 문장, 짧은 문장, 한 이름이 다른 이름에 든 짝은 세지 않는다", () => {
  assert.equal(sentences([R("a", ["달빛면은 구름탕보다 국물이 진하고 면발이 쫄깃해 많은 사람이 찾습니다.", "달빛면", "구름탕"], ["달빛면은 맛있습니다.", "달빛면"])]).length, 0);
  const list = sentences([R("a", ["달빛면은 국물이 진하고 면발이 쫄깃해 비 오는 날 많은 사람이 찾습니다.", "달빛면"]), R("b", ["달빛면 큰컵은 국물이 진하고 면발이 쫄깃해 비 오는 날 많은 사람이 찾습니다.", "달빛면 큰컵"])]); assert.equal(findTwins(list).twins, 0);
});
test("고른 짝이 있으면 쪽이 생기고, 먹을 걷기 전에는 이름이 없으며, 아직 답이 안 드러난 이름의 짝은 빠진다", async () => {
  const d = await tempDir(), S = (name, q) => ({ name, slug: name, ai: "AI", q, question: `${q} 물음`, parts: [{ ink: "answer", j: "은/는" }, { t: " 국물이 진합니다." }], inks: [`${name}은`] });
  await mkdir(join(d, "in")); await mkdir(join(d, "tw"));
  const P = (n, date, name) => ({ n, date, slug: `s${n}`, question: `물음 ${n}`, week: "2026-12-20", link: "https://www.genrank.com/ko-kr/q/s", answer: { name, slug: name, count: 6 }, names: [name], choices: ["가"], cards: Array.from({ length: 6 }, () => ({ ai: "AI", parts: [{ ink: "answer" }, { t: " 글" }], inks: [name], basis: { total: 0 } })), sources: { list: [], total: 0 } });
  await writeFile(join(d, "in/a.json"), JSON.stringify({ week: "2026-12-20", puzzles: [P(1, "2026-12-29", "달빛면"), P(2, "2026-12-30", "비밀면")] }));
  await writeFile(join(d, "tw/2026-12-20.json"), JSON.stringify({ week: "2026-12-20", sample: false, total: 2431, twins: 318, pairs: [{ a: S("달빛면", "a"), b: S("구름탕", "b") }, { a: S("비밀면", "a"), b: S("솔잎면", "b") }] }));
  await build({ out: join(d, "out"), approved: join(d, "in"), pairs: join(d, "tw"), pictures: join(d, "og"), base: "https://blotted-out.example/", today: "2026-12-30", log() {} });
  const h = await readFile(join(d, "out/twins/index.html"), "utf8"), shut = h.match(/<div class="strips shut">([\s\S]*?)<\/div><details>/)[1];
  assert.ok(h.includes("2,431개") && h.includes("318개") && h.includes("달빛면") && !h.includes("비밀면") && !shut.includes("달빛면") && h.includes("https://www.genrank.com/ko-kr/q/a")); assert.ok((await readFile(join(d, "out/index.html"), "utf8")).includes('href="./twins/"')); assert.ok((await readFile(join(d, "out/sitemap.xml"), "utf8")).includes("/twins/"));
});

// 둘째 독립 검수가 되살려 확인한 것들. 이 숫자는 사람을 거치지 않고 첫 화면에 나가므로, 뜻이 뒤집힌 짝을 세면 거짓이 된다
const pair = (a, na, b, nb, alias) => findTwins(sentences([R("a", [a, na]), R("b", [b, nb])], alias));
test("부정 · 반대말 · 숫자가 다르면 글자가 겹쳐도 짝으로 세지 않는다", () => {
  for (const [a, b] of [["털 빠짐이 적은 편이라 아파트에서 키우기 좋은 견종으로 꼽힙니다", "털 빠짐이 많은 편이라 아파트에서 키우기 힘든 견종으로 꼽힙니다"], ["길이 완만해서 등산을 처음 하는 초보자에게 적합합니다", "길이 완만하지 않아 등산을 처음 하는 초보자에게 적합하지 않습니다"], ["경사가 완만하여 초보자가 오르기에 적합한 산입니다", "경사가 가팔라서 초보자가 오르기에 부적합한 산입니다"], ["세 살부터 쓸 수 있고 안전 인증을 받은 자석 장난감 제품입니다", "세 살부터 쓸 수 없고 안전 인증을 받은 자석 장난감 제품입니다"], ["스코빌 지수가 3,400으로 매운맛을 즐기는 분께 알맞습니다", "스코빌 지수가 9,413으로 매운맛을 즐기는 분께 알맞습니다"], ["정상까지 한 시간이면 넉넉히 올라 아침 산책으로 알맞습니다", "정상까지 네 시간이면 넉넉히 올라 아침 산책으로 알맞습니다"], ["조각이 커서 어린아이가 집기 쉬운 장난감이라고 소개됩니다", "조각이 작아 어린아이가 집기 어려운 장난감이라고 소개됩니다"]]) {
    const t = pair(`달빛산은 ${a}.`, "달빛산", `구름봉은 ${b}.`, "구름봉"); assert.equal(t.total, 2, a); assert.equal(t.twins, 0, `${a} / ${b}`); assert.ok(clash(a, b) && clash(b, a), a);
  }
  assert.equal(pair("달빛산은 부담 없이 오를 수 있어 가족과 함께 찾기 좋은 산입니다.", "달빛산", "구름봉은 부담 없이 오를 수 있어 가족과 함께 찾기에 좋은 산입니다.", "구름봉").twins, 2); // 같은 것을 아니라고 한 짝은 그대로 센다
});
test("같은 이름의 다른 표기, 영문 이름, 알고 있는 별명은 다른 이름으로 세지 않는다", () => {
  const say = (n) => `${n}는 투명한 판 조각이라 창가에 두면 빛이 예쁘게 비치는 장난감입니다.`;
  for (const [a, b, alias] of [["마그네타이", "마그나타이"], ["맥포머스", "Magformers"], ["구슬나라", "비이드랜드", { "구슬나라": ["비이드랜드"] }]]) assert.equal(pair(say(a), a, say(b), b, alias).twins, 0, `${a} / ${b}`);
  assert.equal(pair(say("구슬나라"), "구슬나라", say("비이드랜드"), "비이드랜드").twins, 2);
});
test("다른 이름의 머리말 아래 글, 견줌의 잣대로만 나온 이름, ❌ 가 든 줄은 그 이름의 문장으로 세지 않는다", () => {
  assert.equal(sentences([R("a", ["### 달빛판\n구슬담과 달리 면이 막혀 있어 집이나 주차장을 만들기에 좋은 장난감입니다.\n\n구슬담보다 면이 넓어 집을 짓기에 좋다는 말이 많은 장난감입니다.\n\n- 구슬담 물에 넣고 놀기 ❌ 햇빛 아래에 오래 두기 ❌ 창가에 붙여 놓기", "구슬담", "달빛판"])]).length, 0);
});
test("겹침이 열에 여섯을 넘을 때만 센다", () => { const s = (name, ...g) => ({ name, aka: [name], left: "", grams: new Set(g) }); assert.equal(findTwins([s("가나다라", 1, 2, 3, 4, 5), s("마바사아", 1, 2, 3, 6, 7)]).twins, 0); assert.equal(findTwins([s("가나다라", 1, 2, 3, 4, 5), s("마바사아", 1, 2, 3, 4, 7)]).twins, 2); });
test("확인 목록과 싣는 자료의 꼴은 그대로다", async () => {
  const { spawnSync } = await import("node:child_process"), d = await tempDir(); await mkdir(join(d, "data/raw/2026-12-20"), { recursive: true });
  const a = "달빛면은 국물이 진하고 면발이 쫄깃해 비 오는 날 많은 사람이 찾습니다.", b = "구름탕은 국물이 진하고 면발이 쫄깃해서 비 오는 날 많은 사람이 찾습니다.";
  await writeFile(join(d, "data/raw/2026-12-20/1.json"), JSON.stringify({ results: [R("a", [a, "달빛면"], [b, "구름탕"])] })); await writeFile(join(d, "data/raw/2026-12-20/2.json"), "{쓰다 만 파일");
  const r = spawnSync(process.execPath, [join(process.cwd(), "src/twins.mjs")], { cwd: d, encoding: "utf8" }); assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /2\.json 은 읽지 못해 빼고 셉니다/);
  const w = JSON.parse(await readFile(join(d, "data/work/2026-12-20-twins.json"), "utf8")); assert.deepEqual([w.total, w.twins, w.pairs.length], [2, 2, 1]); assert.deepEqual(Object.keys(w.pairs[0].a), ["name", "slug", "ai", "q", "question", "parts", "inks"]);
});
