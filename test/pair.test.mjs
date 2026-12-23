// 둘 포개기 : 되풀이한 말 모으기, 둘 다에게 한 말 찾기, 화면
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { roots } from "../src/root.mjs";
import { fetchAll, sort, field, gather, overlay, gone, tally, reviewText, RULE } from "../src/pair.mjs";
import { HARM, clauses, differ } from "../src/speech.mjs";
import { twoHTML, twoPath, bestPair, label } from "../src/two.mjs";
import { turned } from "../src/twins.mjs";
import { QuotaError } from "../src/genrank.mjs";

// 답변 하나 : [질문 번호, AI 번호, 글, 이름들]
const make = (list) => { const qs = [...new Set(list.map(([q]) => q))]; return qs.map((q) => ({ question: { slug: `q${q}`, text: `질문 ${q}`, categories: ["k"] }, week_start: "2026-12-20", models: [1, 2, 3].map((m) => ({ model_id: `m${m}`, name: `AI ${m}` })), responses: list.filter((x) => x[0] === q).map(([, m, text, names]) => ({ model_id: `m${m}`, status: "ok", response_text: text, entities: names.map((n) => ({ name: n, slug: n === "푸른산" ? "blue" : n === "붉은산" ? "red" : "etc" })) })) })); };
const DATA = make([
  [1, 1, "- 푸른산: 왕복 1시간 40분, 작은 폭포가 있습니다.\n- 붉은산: 흙길이 완만합니다. 정상에 정자가 있습니다.", ["푸른산", "붉은산"]],
  [1, 2, "- 푸른산: 왕복 1시간 40분이고 폭포가 작게 흐릅니다.\n- 붉은산: 완만한 흙길입니다.", ["푸른산", "붉은산"]],
  [2, 2, "- 푸른산: 완만한 숲길이 이어집니다. 샘물이 한 번 나옵니다.\n- 붉은산: 정상 정자에서 쉬기 좋습니다.", ["푸른산", "붉은산"]],
  [2, 3, "- 푸른산: 숲길이 완만합니다. 작은 폭포를 지납니다.\n- 붉은산: 약수터가 두 곳 있습니다. 화재 위험이 있습니다.", ["푸른산", "붉은산"]],
  [3, 2, "- 붉은산: 약수터가 두 곳이라 물을 채우기 좋습니다. 화재 위험이 큽니다.", ["붉은산"]],
]);
const says = (f, n) => f.names.find((x) => x.name === n).says.map((s) => s.t);
// 두 이름에 한 마디씩 : AI 두 곳이 그 말을 한 번씩 한다. 덮은 자리를 [ ] 로 묶어 돌려준다
const two = (a, b, reasons) => { const f = field(make([1, 2].map((m) => [m, m, `- 푸른산: ${a}\n- 붉은산: ${b}`, ["푸른산", "붉은산"]])), { rule: { ...RULE, least: 1, answers: 2 }, reasons }), at = f.names.findIndex((n) => n.name === "푸른산"); return overlay(f, at, 1 - at).map((l) => l.map((s) => (gone(s) ? `[${s.t}]` : (s.cut ?? []).reduceRight((t, [p, q]) => `${t.slice(0, p)}[${t.slice(p, q)}]${t.slice(q)}`, s.t))).join(" / ")); };

test("뿌리 : 말끝이 달라도 한 말로 만난다", () => {
  for (const [a, b] of [["뛰어난", "뛰어납니다"], ["완만한", "완만합니다"], ["완만해서", "완만하고"], ["비움", "비워"], ["느껴져요", "느껴지는"], ["폭포가", "폭포를"], ["맛있어서", "맛있는"]]) assert.ok(roots(a).some((r) => roots(b).includes(r)), `${a} · ${b}`);
  assert.ok(!roots("와이파이").includes("와이파이가")); assert.deepEqual(roots("123"), []); assert.deepEqual(roots("Wi-Fi"), ["wi-fi"]);
});
test("마디 : 이름과 앞에 붙은 이음말만 떼고 원문 글자를 고치지 않는다", () => {
  const s = "역시 푸른산은 왕복 1시간 40분이고 작은 폭포가 있어 아이도 좋아합니다.";
  const c = clauses(s, ["푸른산"]); assert.deepEqual(clauses("푸른산에는 인공 색소, 방부제, 설탕을 넣지 않습니다.", ["푸른산"]), ["인공 색소, 방부제, 설탕을 넣지 않습니다."]); // 끝에서 아니라고 한 나열은 나누지 않는다
  assert.deepEqual(clauses("가볍기로는 푸른산만 한 곳이 없습니다.", ["푸른산"]), []); // 이름을 떼면 뜻이 바뀌는 말은 쓰지 않는다
  assert.deepEqual(clauses("푸른산 · 2~4명 · 20분 · 협력 놀이", ["푸른산"]), ["2~4명", "20분", "협력 놀이"]); assert.deepEqual(clauses("방수 등급 · IPX4", ["푸른산"]), ["방수 등급 · IPX4"]); assert.deepEqual(clauses("물세탁이 됩니다(단, 뚜껑은 따로)", ["푸른산"]), ["물세탁이 됩니다(단, 뚜껑은 따로)"]);
  // 풀이말 하나에 걸린 나열, 한 동작을 이루는 말, 때나 조건으로 연 문장은 나누지 않는다. 자르면 말리는 말이 권하는 말이 된다
  for (const s of ["무릎이 약한 분, 어린아이는 피하는 것이 좋습니다.", "등받이 조절, 목 베개는 별도 구매입니다.", "라이다 센서, 카메라가 빠졌습니다.", "가볍고 들고 다니기 좋습니다.", "계곡을 끼고 걷는 길입니다.", "국내 업계 최고 수준의 흡입력입니다.", "겨울에는 눈이 쌓이고 길이 얼어붙습니다.", "초보자도 할 수 있지만 규칙을 익히려면 오래 걸립니다.", "비추 대상: 초보자, 무릎이 약한 분", "PS5, Xbox, PC로 나왔습니다."]) assert.deepEqual(clauses(`푸른산: ${s}`, ["푸른산"]), [s]);
  assert.deepEqual(clauses("푸른산: 3~8명, 15분이면 한 판!", ["푸른산"]), ["3~8명", "15분이면 한 판!"]); assert.deepEqual(clauses("푸른산은 가격이 저렴하고 GX 수업이 무료입니다.", ["푸른산"]), ["가격이 저렴하고", "GX 수업이 무료입니다."]); assert.deepEqual(clauses("푸른산: 원목 블록 균형 게임, 5세 이상, 15분", ["푸른산"]), ["원목 블록 균형 게임", "5세 이상", "15분"]);
  assert.ok(c.length >= 2); for (const x of c) assert.ok(s.includes(x), x); assert.ok(!c.join(" ").includes("푸른산")); assert.ok(!/^역시/.test(c[0]));
});
test("되풀이한 말만 한 마디로 모은다. 한 편에만 나온 말과 해가 될 말은 싣지 않는다", () => {
  const f = field(DATA), blue = says(f, "푸른산"), red = says(f, "붉은산");
  assert.equal(blue.filter((t) => /1시간 40분/.test(t)).length, 1); assert.equal(blue.filter((t) => /폭포/.test(t)).length, 1); assert.equal(blue.filter((t) => /완만/.test(t)).length, 1);
  assert.ok(!blue.join().includes("샘물")); // 한 편에만
  assert.ok(red.some((t) => /약수터/.test(t))); assert.ok(red.some((t) => /정자/.test(t))); assert.ok(!red.join().includes("화재"));
  for (const n of f.names) for (const s of n.says) { assert.ok(s.by >= RULE.by && s.ais >= RULE.ais); assert.ok(s.from.s.includes(s.t) || s.from.s.replace(n.name, "").includes(s.t.split(" ").at(-1))); }
});
test("까닭으로 묶은 말은 낱말이 달라도 양쪽에서 지우고, 방향이 다르면 지우지 않는다", () => {
  const f = field(DATA, { reasons: { "길이 완만하다": ["완만"] } }), i = f.names.findIndex((n) => n.name === "푸른산"), [a, b] = overlay(f, i, 1 - i);
  assert.deepEqual(a.filter((s) => s.twin).map((s) => s.both), ["길이 완만하다"]); assert.deepEqual(a.filter((s) => s.twin).map((s) => s.t.slice(...s.cut[0])), ["완만합니다."]); assert.deepEqual(b.filter((s) => s.twin).map((s) => s.both), ["길이 완만하다"]); assert.match(a.find((s) => s.twin).twin.t, /완만/);
  assert.deepEqual(overlay(f, 1 - i, i).map((s) => s.map((x) => x.t)), [b, a].map((s) => s.map((x) => x.t))); // 차례를 바꿔도 같은 결과
  assert.ok(turned("단풍이 곱게 듭니다", "단풍은 적은 편입니다")); assert.ok(turned("완만합니다", "완만하지 않습니다")); assert.ok(!turned("완만합니다", "완만한 길입니다")); assert.ok(!turned("왕복 두 시간 걸립니다", "왕복 두 시간입니다")); assert.ok(turned("문턱에 자주 걸립니다", "문턱을 넘습니다"));
  const t = tally(f); assert.equal(t.pairs, 1); assert.equal(t.none, 0);
});
test("숫자가 다르면 같은 까닭이라도 지우지 않는다. 까닭에 숫자를 적어 둔 것만 지운다", () => {
  assert.ok(differ("3cm 문턱을 넘습니다", "1.5cm까지만 넘습니다")); assert.ok(!differ("3cm 문턱", "문턱을 잘 넘습니다")); assert.ok(!differ("15분", "8명")); assert.ok(differ("왕복 1시간 40분", "1시간 30분"));
  const D = (b) => make([1, 2].flatMap((q) => [[q, q, `- 푸른산: 3cm 문턱을 넘습니다\n- 붉은산: ${b}`, ["푸른산", "붉은산"]], [q + 2, q, "- 푸른산: 카드 놀이 규칙\n- 붉은산: 나무 블록 쌓기", ["푸른산", "붉은산"]]])), inked = (b, why) => overlay(field(D(b), { rule: { ...RULE, least: 1, answers: 2 }, reasons: { "문턱을 넘는다": why } }), 0, 1).flat().filter((s) => s.twin).length;
  assert.equal(inked("문턱을 거뜬히 넘습니다", ["문턱"]), 2); assert.equal(inked("1.5cm 문턱까지 넘습니다", ["문턱"]), 0); assert.equal(inked("1.5cm 문턱까지 넘습니다", ["\\dcm 문턱"]), 2);
});
test("한쪽에만 한 말이 섞인 마디는 겹치는 자리만 덮는다", () => {
  assert.deepEqual(two("카드로 15분이면 끝나는 협력 놀이", "15분이면 끝납니다.", { "15분이면 끝난다": ["15분이면 끝"] }), ["카드로 [15분이면 끝나는] 협력 놀이", "[15분이면 끝납니다.]"]);
  assert.deepEqual(two("바다가 보이는 산책길과 등대가 있어요.", "바다가 보이는 산책길이 있어요."), ["[바다가 보이는 산책길과] 등대가 있어요.", "[바다가 보이는 산책길이 있어요.]"]);
  assert.deepEqual(two("조작이 간단합니다.", "조작이 간단해요."), ["[조작이 간단합니다.]", "[조작이 간단해요.]"]);
});
test("글자가 비슷해도 뜻이 다르면 지우지 않는다", () => {
  for (const [a, b, why] of [["국물이 맵지 않습니다.", "국물이 매워요."], ["쑥 향이 은은하게 납니다.", "귤 향이 은은하게 납니다."], ["아이가 어른을 이기기도 합니다.", "어른이 아이를 이기기도 합니다."], ["무릎이 약한 분께 추천합니다.", "무릎이 약한 분께 비추천합니다."], ["세 명까지 함께합니다.", "다섯 명까지 함께합니다."], ["소음이 조금 있습니다.", "소음이 상당히 있습니다."], ["PC로 즐길 수 있습니다.", "PS5로 즐길 수 있습니다."], ["OLED가 들어가 선명합니다.", "LCD가 들어가 선명합니다."], ["난이도가 높은 편입니다.", "난이도가 보통입니다."], ["물통 관리가 쉽습니다.", "물통 설치가 쉽습니다."], ["왕복 2시간 걸립니다.", "편도 2시간 걸립니다."], ["최소 4명부터 합니다.", "최대 4명까지 합니다."], ["30~60분이면 끝납니다.", "60분이면 끝납니다."],
    ["문턱을 잘 넘습니다.", "문턱에서 자주 걸립니다.", { "문턱을 넘는다": ["문턱"] }], ["실내가 넓습니다.", "실내가 좁습니다.", { "실내 이야기": ["실내"] }]]) assert.deepEqual(two(a, b, why), [a, b]);
});
test("한 이름 안에서 같은 말은 한 번만 싣고, 그 말을 한 답변만 센다", () => {
  const D = make([[1, 1, "- 푸른산: 난이도를 3단계로 고를 수 있어요. 해발 365m입니다.", ["푸른산"]], [1, 2, "- 푸른산: 난이도를 세 단계로 고릅니다. 해발 365m입니다.", ["푸른산"]], [2, 3, "- 푸른산: 난이도도 세 단계로 조절됩니다. 정상에 정자가 있습니다. 텔코 미니는 통화 녹음이 됩니다.", ["푸른산"]], [3, 1, "- 푸른산: 텔코 미니는 통화 녹음이 됩니다. 리콜된 적이 있습니다.", ["푸른산"]], [3, 2, "- 푸른산: 리콜된 적이 있습니다.", ["푸른산"]]]);
  const [n] = field(D, { rule: { ...RULE, least: 1 } }).names, of = (re) => n.says.filter((s) => re.test(s.t));
  assert.equal(of(/난이도/).length, 1); assert.deepEqual([of(/난이도/)[0].by, of(/난이도/)[0].ais], [3, 3]); assert.deepEqual([of(/365m/)[0].by, of(/365m/)[0].ais], [2, 2]);
  assert.deepEqual([of(/정자/).length, of(/통화 녹음/).length, of(/리콜/).length], [0, 0, 0]); // 한 편만 한 말, 다른 이름 이야기, 평판을 깎는 말
  assert.doesNotThrow(() => gather([{ question: { slug: "q", text: "?" }, models: [], responses: [{ model_id: "m", status: "ok", response_text: null, entities: null }] }]));
});
test("답변 수 : 낱말 하나만 겹친 말은 같은 말로 세지 않고, 사람이 같은 까닭으로 적은 말은 낱말이 달라도 함께 센다", () => {
  const says = (list, reasons) => field(make(list.map((s, i) => [i + 1, i + 1, `- 푸른산: ${s}`, ["푸른산"]])), { rule: { ...RULE, least: 1 }, reasons }).names.flatMap((n) => n.says.map((s) => [s.t, s.by]));
  for (const l of [["쇠고기 육수 국물이 진합니다.", "사골 육수 국물이 진합니다.", "멸치 육수 국물이 진합니다."], ["주차가 됩니다.", "주차가 혼잡합니다.", "주차가 까다롭습니다."], ["흡입력이 우수합니다.", "흡입력이 보통입니다.", "흡입력이 무난합니다."]]) assert.deepEqual(says(l), [], l[0]);
  assert.deepEqual(says(["흡입력 8000Pa로 강력합니다.", "흡입력이 강력합니다.", "흡입력이 강력한 편입니다."]), [["흡입력이 강력합니다.", 3]]);
  const [one, ...rest] = says(["가격이 합리적입니다.", "가성비가 좋습니다.", "중저가 모델입니다."], { "값이 부담스럽지 않다": ["가격이 합리적", "가성비가 좋", "중저가 모델"] }); assert.equal(one[1], 3); assert.deepEqual(rest, []);
  assert.deepEqual(says(["라이다 매핑이 정확합니다.", "라이다 매핑이 됩니다.", "라이다로 매핑합니다."], { "지도를 그린다": ["라이다", "매핑"] }).map(([, by]) => by), [3]); // 「정확」까지 세 편이 말한 것이 되지 않게 까닭만 말한 마디가 대표가 된다
});
test("거름 : 고장과 안전, 평판을 깎는 말은 빼고, 글자만 같은 말은 둔다", () => {
  for (const s of ["리콜된 적이 있습니다.", "과징금을 물었습니다.", "먹튀 우려가 있습니다.", "낙석이 잦습니다.", "의자 다리가 휘어집니다.", "쉽게 망가집니다.", "피해가 컸습니다.", "신고가 들어왔습니다.", "버그가 많습니다."]) assert.ok(HARM.test(s), s);
  for (const s of ["장애물을 잘 피해 다닙니다.", "인파를 피해 걷습니다.", "등산화를 신고 오릅니다.", "카드를 사고파는 놀이입니다.", "중독성 있는 맛입니다.", "식욕을 돋웁니다.", "이물질을 걸러 줍니다.", "사고력을 길러 줍니다.", "위생적입니다.", "입안에서 톡톡 터지는 날치알"]) assert.ok(!HARM.test(s), s);
});
test("표와 소제목 : 칸만으로 뜻이 서지 않으면 머리글을 붙이고, 단점 아래 이름씨는 단점이라고 적는다", () => {
  const table = "| 제품 | 흡입력 | 온수 세척 | 문턱 | 단점 |\n|---|---|---|---|---|\n| 푸른산 | 6000Pa | 미지원 | 2cm | 큰 소음 |\n| 붉은산 | 12000Pa | 지원 | 4cm | 비싼 값 |", list = "### 푸른산\n**단점**\n- 카펫 청소 성능\n\n### 붉은산\n**장점**\n- 넓은 물통";
  const f = field(make([[1, 1, table, ["푸른산", "붉은산"]], [2, 2, table, ["푸른산", "붉은산"]], [3, 1, list, ["푸른산", "붉은산"]], [4, 3, list, ["푸른산", "붉은산"]]]), { rule: { ...RULE, least: 1 } });
  assert.deepEqual(says(f, "푸른산").sort(), ["6000Pa", "단점: 카펫 청소 성능", "문턱: 2cm", "온수 세척: 미지원"].sort()); assert.ok(says(f, "붉은산").includes("온수 세척: 지원")); assert.ok(says(f, "붉은산").includes("넓은 물통"));
  assert.equal(f.names.find((n) => n.name === "푸른산").says.find((s) => /문턱/.test(s.t)).from.s, "푸른산 · 6000Pa · 미지원 · 2cm"); assert.ok(!overlay(f, 0, 1).flat().some((s) => s.twin));
});
test("사람이 뺀 말은 어느 쪽에서도 보이지 않고, 상대의 말을 지우는 데도 쓰이지 않는다", () => {
  const f = field(DATA, { reasons: { "길이 완만하다": ["완만"] } }), i = f.names.findIndex((n) => n.name === "푸른산"); f.names[i].says.find((s) => /완만/.test(s.t)).off = true;
  const [a, b] = overlay(f, i, 1 - i); assert.ok(!a.some((s) => /완만/.test(s.t))); assert.ok(b.some((s) => /완만/.test(s.t) && !s.twin));
});
test("받아 오기 : 살아 있는 질문만 분야마다 받고, 한도에 걸리면 받은 데까지 쓰고 알린다", async () => {
  const asked = [], said = [], src = { spent: 0, latestWeek: async () => "2026-12-27", questions: async (k) => [{ slug: `${k}1`, status: "active" }, { slug: `${k}2`, status: "retired" }, { slug: `${k}3`, status: "active", gate: { published: true } }, { slug: `${k}4`, status: "active", gate: { published: false } }], results: async (l) => { if (asked.length === 2) throw new QuotaError("하루 한도를 다 썼습니다."); asked.push(l); src.spent += l.length; return l.map((slug) => ({ slug })); } };
  assert.equal(await fetchAll(src, { a: "가", b: "나", c: "다" }, ["a", "b", "c"], (t) => said.push(t)), "2026-12-27"); assert.deepEqual(asked, [["a1", "a3"], ["b1", "b3"]]);
  assert.equal(said.length, 3); assert.match(said[0], /가 : 질문 2개, 지금까지 쓴 요청 2건/); assert.match(said[2], /도중에 멈췄습니다/);
  await assert.rejects(fetchAll({ latestWeek: async () => null }, {}, [], () => {}), /끝난 측정이 없습니다/);
});
test("받아 오기 : 답변을 못 받은 질문이 있거나 분야에 질문이 없으면 숨기지 않고 몇 개인지 알린다", async () => {
  const run = async (questions, got) => { const said = []; await fetchAll({ spent: 0, week: "2026-12-27", questions: async () => questions.map((slug) => ({ slug, status: "active" })), results: async () => got }, { a: "가" }, ["a"], (t) => said.push(t)); return said.join(" "); };
  assert.match(await run(["1", "2", "3"], []), /질문 3개 가운데 3개는 답변을 받지 못했습니다/); assert.match(await run(["1", "2", "3"], [{}]), /3개 가운데 2개는/); assert.ok(!/못했습니다/.test(await run(["1"], [{}]))); assert.match(await run([], []), /읽은 질문이 없습니다/);
});
test("분야 나누기 : 아래 분야로 적힌 질문도 목록을 보고 제 분야에 넣고, 다른 주와 고르지 않은 분야는 뺀다", () => {
  const r = (slug, categories, week_start = "2026-12-20") => ({ question: { slug, categories }, week_start, responses: [] }), want = { b: "나", a: "가" };
  const { sets, alias } = sort([{ category: { key: "a" }, questions: [{ slug: "q1" }] }, { category: { key: "z" }, questions: [{ slug: "q4" }] }, { results: [r("q1", ["a-아래"]), r("q2", ["x", "b"]), r("q3", ["a"], "2026-12-13"), r("q4", ["z"])] }, { entity: { name: "푸른산", aliases: ["청산"] } }, { results: [] }, {}], want, "2026-12-20");
  assert.deepEqual([...sets].map(([k, s]) => [k, s.name, s.results.map((x) => x.question.slug)]), [["b", "나", ["q2"]], ["a", "가", ["q1"]]]); assert.deepEqual(alias, { 푸른산: ["청산"] });
});
test("견본 : 실린 말은 모두 원문에 있고, 한 이름 안에서 같은 까닭이 두 번 나오지 않는다", async () => {
  const w = JSON.parse(await readFile("data/pair/sample-2026-12-20.json", "utf8")); assert.ok(w.sample && w.fields.length >= 2);
  const raw = Object.fromEntries(await Promise.all(["board", "mount", "robot"].map(async (k) => { const d = JSON.parse(await readFile(`data/sample/pair-${k}.json`, "utf8")); return [d.field.key, d.results.flatMap((r) => r.responses.map((x) => x.response_text)).join("\n").replace(/[*#|`]/g, "").replace(/\s+/g, " ")]; })));
  for (const f of w.fields) for (const n of f.names) { assert.ok(n.says.length >= w.rule.least && n.says.length <= w.rule.says); for (const s of n.says) for (const p of s.from.s.split(/[·,:]|\s-\s/).map((x) => x.trim()).filter((x) => x.length > 5)) assert.ok(raw[f.key].includes(p.replace(/[*#|`]/g, "").replace(/\s+/g, " ").slice(0, 24)), `${n.name} : ${p}`); }
  assert.match(reviewText(w), /## 보드게임/);
});
test("화면 : 첫 HTML 에 지운 말과 남은 말이 다 있고, 사실이 아니라 AI 의 말이라고 밝힌다", async () => {
  const w = JSON.parse(await readFile("data/pair/sample-2026-12-20.json", "utf8")), f = w.fields[0], [i, j] = bestPair(f), [a, b] = overlay(f, i, j), h = twoHTML(w, f, i, j, "../");
  const all = [...a, ...b]; assert.equal((h.match(/<li class="both">/g) ?? []).length, all.filter(gone).length); assert.equal((h.match(/class="pick"/g) ?? []).length, all.filter((s) => !gone(s)).length); assert.ok(all.some(gone) && all.some((s) => !gone(s)));
  assert.match(h, /맞는지는 확인하지 않았습니다/); assert.match(h, /다른 쪽에 없다는 뜻은 아닙니다/); assert.ok(!/순위|점수|1위|추천합니다<\/h|낫다| vs /i.test(h.replace(/<script[\s\S]*?<\/script>/g, "").replace(/「[^」]*」/g, "")));
  assert.equal(twoPath(f, i, j), `two/${f.key}/${[f.names[i].slug, f.names[j].slug].sort().join("~")}/`); assert.equal(twoPath(f, i, j), twoPath(f, j, i)); assert.match(h, /"week":"20261220"/);
  // 이름과 분야를 바꾸는 길은 스크립트가 없어도 되는 링크다. 지금 보는 둘은 고를 것에 넣지 않는다
  const swap = [...h.matchAll(/<a href="([^"]+)" data-stay="([ab])">/g)]; assert.equal(swap.length, (f.names.length - 2) * 2); for (const [, u] of swap) assert.ok(f.names.some((_, x) => f.names.some((__, y) => x < y && u === `../${twoPath(f, x, y)}`)), u); assert.ok(!swap.some(([, u]) => u === `../${twoPath(f, i, j)}`)); assert.equal((h.match(/<nav class="kinds"[\s\S]*?<\/nav>/)[0].match(/<a /g) ?? []).length, w.fields.length - 1);
  // 일부만 덮은 말 : 덮은 자리만 <s> 이고, 물어볼 글에는 원문 그대로 들어간다
  const part = w.fields.flatMap((g) => g.names.flatMap((_, x) => g.names.map((__, y) => [g, x, y]))).find(([g, x, y]) => x < y && overlay(g, x, y).flat().some((s) => s.cut)), t = twoHTML(w, ...part, "../"), cut = overlay(...part).flat().find((s) => s.cut), at = cut.cut[0];
  assert.ok(t.includes(`${cut.t.slice(0, at[0])}<s>${cut.t.slice(...at)}<span class="sr">`)); assert.ok(JSON.parse(t.match(/id="pair">(.*?)<\/script>/)[1]).says.flat().includes(cut.t)); assert.match(t, /먹으로 덮은 곳은 둘 다 .+는 말입니다/);
  const same = { ...f, names: f.names.map((n, x) => ({ ...n, name: ["푸른산 (서울)", "푸른산 (부산)"][x] ?? n.name })) }; assert.deepEqual([label(same, same.names[0]), label(f, { name: "흰산 (서울)" })], ["푸른산 (서울)", "흰산"]);
  const real = twoHTML({ ...w, sample: false }, f, i, j, "../"); assert.match(real, /2026년 12월 20일 주에 잰 답변/); assert.ok(real.includes(`https://www.genrank.com/ko-kr/e/${f.names[i].slug}`)); assert.ok(real.includes("GenRank.com 원문")); assert.ok(!real.includes("지어낸"));
  // 다 지워진 쪽은 같은 물건이라고 읽히지 않게 말한다
  const g = structuredClone(f); g.same = { [`${i}-${j}`]: g.names[i].says.map((_, x) => [0, x, 0, "까닭"]) }; assert.match(twoHTML(w, g, i, j, "../"), /가를 말이 없습니다\. 둘이 같다는 뜻은 아닙니다/);
  // 글 속의 꺾쇠는 태그가 되지 않는다
  const x = structuredClone(f); for (const n of x.names) for (const s of n.says) s.t = "<b>굵게</b>"; x.same = { [`${i}-${j}`]: [[0, 0, 0, "<u>", [[0, 5]]], [1, 0, 0, "<u>"]] }; x.names[i].name = "가<i>나"; const y = twoHTML(w, x, i, j, "../"); for (const bad of ["<b>굵", "가<i>나", "<u>"]) assert.ok(!y.includes(bad), bad);
});
