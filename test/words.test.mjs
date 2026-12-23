import test from "node:test";
import assert from "node:assert/strict";
import { commonWords, stems, aboutName, wordsByName, shapes } from "../src/words.mjs";
const A = (...t) => t.map((text, i) => ({ ai: `AI${i + 1}`, text })), names = ["고래등짬뽕", "바다부엌", "Goraedeung"], others = ["번개비빔면"];
const hada = ["얼큰", "깔끔", "시원"], w = (list, more = {}) => commonWords(A(...list), { hada, names, others, question: "비 오는 밤에 먹을 매운 라면 추천해 줘", ...more });

test("세 곳 이상이 붙인 낱말만, 조사와 끝바꿈이 달라도 한 낱말로 센다", () => {
  const r = w(["고래등짬뽕은 국물이 얼큰합니다.", "고래등짬뽕은 얼큰한 국물에 밥을 만다.", "얼큰하고 국물 색이 진한 고래등짬뽕.", "고래등짬뽕은 미역을 넣는다."]);
  assert.deepEqual(r.map((x) => x.w).sort(), ["국물", "얼큰하다"]); assert.deepEqual(r.find((x) => x.w === "국물").by.map((b) => b.ai), ["AI1", "AI2", "AI3"]);
  assert.deepEqual(w(["고래등짬뽕은 국물이 좋다.", "고래등짬뽕 국물을 마신다."]), []);
});
test("한 곳이 세 번 말한 것은 한 곳으로 센다", () => assert.deepEqual(w(["고래등짬뽕 국물이 국물을 국물에", "고래등짬뽕은 맛있다", "고래등짬뽕은 낫다"]), []));
test("근거 문장은 원문 그대로이고, 표시한 자리에 그 말이 있다", () => {
  const long = "고래등짬뽕은 " + "바람 부는 날 창가에 앉아 천천히 끓여 먹으면 ".repeat(4) + "국물이 붉다.";
  for (const { w: x, by } of w([long, "고래등짬뽕(Goraedeung)은 국물에 밥을 만다.", "고래등짬뽕의 국물을 남긴다."])) for (const { s } of by) { assert.ok(s[1].includes(x)); assert.ok(s.join("").length <= 100, s.join("")); assert.ok((long + "고래등짬뽕(Goraedeung)은 국물에 밥을 만다. 고래등짬뽕의 국물을 남긴다.").includes(s.join("").replace(/…/g, ""))); }
});
test("다른 이름을 두고 한 말은 세지 않는다", () => {
  assert.deepEqual(w(["번개비빔면은 국물이 없다. 고래등짬뽕은 붉다.", "번개비빔면이 고래등짬뽕보다 국물이 진하다.", "- 번개비빔면: 국물이 맑다\n- 고래등짬뽕: 붉다", "번개비빔면 국물을 남긴다."]), []);
  assert.deepEqual(aboutName("고래등짬뽕은 붉다. 향이 세다. 번개비빔면은 맵다. 국물이 없다.\n다른 줄이다.", names, others), ["고래등짬뽕은 붉다.", "향이 세다."]);
  assert.deepEqual(aboutName("### 고래등짬뽕\n- 국물이 붉다\n- 미역이 든다\n\n마무리로 물을 마신다.", names, others), ["국물이 붉다", "미역이 든다"]);
});
test("없다 · 않다로 이어지는 말, 질문에 있는 말, 뻔한 말, 이름의 조각은 뺀다", () => {
  assert.deepEqual(w(Array(3).fill("고래등짬뽕은 국물이 없다.")), []); assert.deepEqual(w(Array(3).fill("고래등짬뽕은 맵지 않다.")), []);
  assert.deepEqual(w(Array(3).fill("고래등짬뽕은 매운 라면으로 밤에 먹는다.")), []); assert.deepEqual(w(Array(3).fill("고래등짬뽕은 인기가 높아 가격이 싸다."), { stop: ["인기", "가격", "높다"] }), []);
  assert.deepEqual(w(Array(3).fill("고래등짬뽕은 짬뽕을 담았다. 바다부엌의 것이다.")), []); assert.deepEqual(w(Array(3).fill("고래등짬뽕은 국물이 붉다."), { drop: ["국물", "붉다"] }), []);
});
test("풀이말 · 한 글자 말을 낱말로 뽑지 않는다", () => {
  assert.deepEqual(w(Array(3).fill("고래등짬뽕은 향이 나고 비와 어울리는 맛이 든 알려진 것이다.")), []);
  assert.deepEqual(stems("부드러운")[0].base, "부드럽다"); assert.deepEqual(stems("깔끔하게", hada)[0].base, "깔끔하다"); assert.ok(stems("국물에서는").some((x) => x.base === "국물"));
});
test("많아도 셋, 겹치는 말은 하나만", () => {
  const r = w(Array(3).fill("고래등짬뽕은 국물맛이 진하고 국물을 살리며 미역을 넣고 오징어를 얹고 고추기름을 두른다.")); assert.equal(r.length, 3); assert.ok(r.filter((x) => x.w.startsWith("국물")).length <= 1);
});

// 독립 검수가 찾은 것들. 하나라도 다시 뽑히면 근거와 반대되는 말을 이름에 붙이게 된다
import { readFile } from "node:fs/promises";
import { norm } from "../src/mask.mjs";
const conf = JSON.parse(await readFile(new URL("../config/words.json", import.meta.url), "utf8")), real = (t, more) => w(Array(3).fill(t), { stop: conf.stop, hada: conf.hada, ...more }).map((x) => x.w);
test("부정하는 마디의 말은 떨어져 있어도 세지 않고, 이어지는 다른 마디는 센다", () => {
  for (const t of ["조미료를 쓰지 않습니다", "국물이 전혀 없습니다", "방수를 지원하지 못합니다", "비린내가 나지 않습니다", "설탕을 뺀 맛입니다", "소금을 덜 넣었습니다"]) assert.deepEqual(real(`고래등짬뽕은 ${t}.`), [], t);
  assert.deepEqual(real("고래등짬뽕은 조미료를 쓰지 않고, 미역을 듬뿍 넣습니다."), ["미역"]);
});
test("어찌씨 · 조각 · 엉뚱한 끝바꿈을 낱말로 뽑지 않는다", () => {
  for (const t of ["매우 좋다", "제대로 끓인다", "그대로 담는다", "무엇보다 낫다고 한다", "틈틈이 저어라", "가까이 둔다", "떡볶이는 닮고 떡볶이도 든다", "어린이도 먹는다", "와이파이는 쓴다", "최대한 끓인다", "지난해 나왔다", "무제한 담는다", "김치하고 먹는다", "사물함 옆이다", "즐기기에 맞다", "사용하기에 맞다"]) assert.deepEqual(real(`고래등짬뽕은 ${t}.`).filter((x) => x !== "떡볶이"), [], t);
  assert.deepEqual(w(["고래등짬뽕은 떡볶이를 닮았다.", "고래등짬뽕은 떡볶이는 아니고, 떡볶이도 넣는다.", "고래등짬뽕은 떡볶이가 든다."]).map((x) => x.w), ["떡볶이"]);
});
test("다른 이름을 두고 한 말은 머리말이 길거나, 목록에 없는 이름이거나, 곁가지 설명이어도 정답에 붙지 않는다", () => {
  const o = { others: ["번개비빔면", "새벽바다"] };
  for (const t of ["1. **고래등짬뽕**\n   - 맛납니다.\n2. **새벽바다**\n   - 식초가 들어갑니다. 식초를 더합니다.", "### 고래등짬뽕\n**번개비빔면**은 식초가 들어 새콤합니다.\n오이를 얹고 오이가 듭니다.", "고래등짬뽕은 맛납니다. 파도소리탕은 식초를 넣고 식초가 셉니다.", "고래등짬뽕은 맛납니다.\n**끓이는 팁:** 식초를 넣습니다. 식초가 듭니다.", "### 고래등짬뽕 대신 고를 만한 제품\n- 식초를 넣고 식초가 듭니다."]) assert.deepEqual(real(t, o), [], t);
  assert.deepEqual(real("### 고래등짬뽕\n- **맛**: 미역을 넣고 미역이 듬뿍입니다.", o), ["미역"]);
});

test("쉼표로 늘어놓은 것을 넣지 않는다고 하면 모두 세지 않는다. 무첨가 · 최소화도 부정이다", () => {
  for (const t of ["설탕과 소금, 향료를 넣지 않았습니다", "방부제와 색소, 설탕을 쓰지 않습니다", "색소를 배제했습니다", "설탕을 최소화했습니다", "향료가 무첨가입니다"]) assert.deepEqual(real(`고래등짬뽕은 ${t}.`), [], t);
});
test("새 이야깃거리를 세우는 문장과 곁가지는 정답에 붙지 않고, 짧은 글머리표가 있어도 뒤 설명을 잃지 않는다", () => {
  for (const t of ["반면 구름콘은 식초를 넣고 식초가 셉니다.", "구름콘도 좋습니다. 식초를 넣고 식초가 셉니다.", "순한 맛이 싫다면 식초를 넣고 식초가 셉니다.", "맛있게 드시려면 식초를 넣고 식초가 셉니다.", "고르는 법: 식초를 넣고 식초가 셉니다.", "Tip: 식초를 넣고 식초가 셉니다."]) assert.deepEqual(real(`고래등짬뽕은 맛납니다. ${t}`), [], t);
  assert.deepEqual(real("### 고래등짬뽕\n- **위치**: 계곡 바로 옆\n- **풍경**: 호수를 끼고 호수가 보이는 자리"), ["호수"]);
});

// 둘째 독립 검수가 되살려 확인한 것들. 「이 이름 이야기에만 나온다」는 여섯 답변의 글 전체에 다른 자리가 하나도 없을 때만 말한다
const other = "번개비빔면", only = (texts, more = {}) => Object.fromEntries(wordsByName(texts.map((text, i) => ({ ai: `AI${i + 1}`, text, says: text.includes(other) ? [names[0], other] : [names[0]] })), { names, groups: [{ name: other, terms: [other] }], stop: conf.stop, hada: conf.hada, question: "밤에 먹을 것 추천해 줘", ...more }).map((x) => [x.w, x.only ? "에만" : x.also.map((o) => o.name).join()]));
test("띄어 쓴 말과 모양이 바뀐 말도 같은 말로 보아 「에만」이라고 하지 않는다", () => {
  assert.deepEqual(only(["### 고래등짬뽕\n- 해물육수가 진함\n- 끓이기가 쉬운 편\n\n### 번개비빔면\n- 해물 육수가 은은함\n- 끓이기가 쉬움", "고래등짬뽕은 해물육수를 살렸고 끓이기가 쉬워 자주 찾습니다.", "고래등짬뽕은 해물육수가 들고 끓이기도 쉽습니다."]), { "해물육수": "", "쉽다": other });
  for (const [w, yes, no] of [["맵다", ["매움", "매콤한", "매운"], ["매우 좋다"]], ["가볍다", ["가벼움", "가벼워서"], ["가방"]], ["빠르다", ["빠름", "빨리"], ["빨간"]], ["느리다", ["느림", "느려"], ["느낌"]], ["편하다", ["편안한", "편함"], ["우편"]], ["초콜릿", ["초콜렛"], ["초록빛"]], ["바다", ["바다가"], ["바닥"]]]) { for (const t of yes) assert.match(norm(t), shapes(w), `${w} ${t}`); for (const t of no) assert.doesNotMatch(norm(t), shapes(w), `${w} ${t}`); }
});
test("같은 글이 두 이름 아래에 있으면 「에만」이 아니라 「에도」다", () => {
  assert.deepEqual(only(["### 1. 고래등짬뽕\n- 통통한 새우살을 넣어 든든\n\n### 2. 번개비빔면\n- 고래등짬뽕과 비슷한 가격대\n- 통통한 새우살을 넣어 든든", "고래등짬뽕은 새우살을 넣고 미역을 얹습니다.", "고래등짬뽕은 새우살이 씹히고 미역이 붙습니다.", "고래등짬뽕은 미역을 듬뿍 넣습니다."]), { "새우살": other, "미역": "에만" });
});
test("❌ 가 든 줄의 말은 함께 붙인 말로 세지 않는다. 그 줄에 든 다른 말이 있어도 「에만」은 그대로다", () => {
  assert.deepEqual(only(["### 고래등짬뽕\n- 밀가루 ❌ 당면이라 속이 편안함", "### 고래등짬뽕\n- 밀가루 ❌\n- 당면으로 만들어 늦은 밤에도 가벼운 편", "### 고래등짬뽕\n- 밀가루가 ❌\n- 녹두 당면을 써서 부드러움", "고래등짬뽕은 녹두로 만든 당면이라 매끈합니다."]), { "당면": "에만" });
  assert.deepEqual(only(Array(3).fill("고래등짬뽕은 털 빠짐 ↓ 향신료가 셉니다.\n고래등짬뽕은 방부제(X)를 씁니다.")), {});
});
test("각주나 제목, 이름 없는 맺음말에만 나와도 「에만」이라고 하지 않는다", () => {
  const base = ["고래등짬뽕은 미역을 넣습니다.", "고래등짬뽕은 미역이 듬뿍입니다.", "고래등짬뽕은 미역을 얹습니다."]; assert.deepEqual(only(base), { "미역": "에만" });
  for (const t of ["\n\n### 미역 고르는 법\n- 물에 불려 씁니다", "\n\n끝으로 미역은 물에 불려 씁니다.", " ([미역 이야기](https://a.example/1))", "\n| 재료 | 양 |\n|---|---|\n| 미역 ❌ | 한 줌 |"]) assert.deepEqual(only([base[0] + t, base[1], base[2]]), { "미역": "" }, t);
});
