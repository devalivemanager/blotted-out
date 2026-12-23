import test from "node:test";
import assert from "node:assert/strict";
import { maskText, visible, inspect, norm, sameName, mentions } from "../src/mask.mjs";
import { choiceList } from "../src/select.mjs";
import { josa } from "../site/josa.js";
const see = (s, answer, other = []) => visible(maskText(s, { answer, other }));

test("띄어쓰기와 붙임표가 달라도 가린다", () => {
  for (const s of ["고래등짬뽕", "고래등 짬뽕", "고래 등 짬뽕", "고래등-짬뽕"]) assert.equal(see(`${s} 추천`, ["고래등짬뽕"]), "■ 추천");
});
test("받침을 알려 주는 조사까지 가린다", () => {
  assert.equal(see("구름면은 맵다", ["구름면"]), "■ 맵다");
  assert.equal(see("구름차는 맵다", ["구름차"]), "■ 맵다");
  assert.equal(see("구름면으로도 만든다", ["구름면"]), "■ 만든다");
  assert.equal(see("구름차라서 좋다", ["구름차"]), "■ 좋다");
  assert.equal(see("‘구름면’은 맵다", ["구름면"]), "‘■’■ 맵다");
  assert.equal(see("구름면(Gureum)은 맵다", ["구름면", "Gureum"]), "■ 맵다");
});
test("조사처럼 보이는 낱말 첫 글자는 남긴다", () => {
  assert.equal(see("구름면 이틀 만에", ["구름면"]), "■ 이틀 만에");
  assert.equal(see("구름면의 가격", ["구름면"]), "■의 가격");
});
test("영문 이름은 대소문자와 상관없이, 낱말 경계에서만", () => {
  assert.equal(see("MAX는 maximum 이 아니다", ["Max"]), "■ maximum 이 아니다");
  assert.equal(see("SOOP에서 soup 를", ["SOOP"]), "■에서 soup 를");
});
test("짧은 한글 이름이 다른 낱말 속에서 걸리지 않는다", () => {
  assert.equal(see("조사 과정에서 사과를 먹었다", ["사과"]), "조사 과정에서 ■ 먹었다");
  assert.equal(see("학교에서 학은 날았다", ["학"]), "학교에서 ■ 날았다");
});
test("주소 · 전화 · 메일 · 홈페이지는 늘 가린다", () => {
  const s = see("문의 02-123-4567, help@brand.co.kr, www.brand.com/menu, https://a.example/x 서울특별시 강남구 역삼동 12", []);
  for (const x of ["4567", "brand", "example", "강남", "역삼"]) assert.ok(!s.includes(x), `${x} 남음 : ${s}`);
});
test("다른 이름은 다른 먹으로 가린다", () => {
  assert.deepEqual(maskText("가나면보다 다라면이 낫다", { answer: ["다라면"], other: ["가나면"] }), [{ ink: "other" }, { t: "보다 " }, { ink: "answer", j: "이/가" }, { t: " 낫다" }]);
});
test("가린 결과에는 이름도 길이도 남지 않는다", () => {
  const j = JSON.stringify(maskText("은비늘숲길을 걷는다", { answer: ["은비늘숲길"], other: [] }));
  assert.ok(!j.includes("은비늘")); assert.equal(j, '[{"ink":"answer","j":"을/를"},{"t":" 걷는다"}]');
});
test("전각 · 호환 글자로 써도 가린다", () => assert.equal(see("ＳＯＯＰ 방송", ["SOOP"]), "■ 방송"));
test("검사기 : 새는 이름은 막고(음성 시험), 깨끗하면 0", () => {
  const bad = inspect([{ t: "역시 고래등짬뽕 이 낫다" }], { answer: ["고래등짬뽕"] });
  assert.equal(bad.leaks.length, 1);
  assert.equal(inspect([{ ink: "answer" }, { t: "국물이 붉다" }], { answer: ["고래등짬뽕"] }).leaks.length, 0);
});
test("검사기 : 사람이 볼 것을 적는다", () => {
  const d = inspect([{ t: "고래가 그려진 봉지, ‘바다를 담다’, Umami 맛, (주)바다부엌" }], { answer: ["고래등짬뽕"] }).doubts.join("\n");
  for (const x of ["고래 ", "바다를 담다", "Umami", "바다부엌"]) assert.ok(d.includes(x), x);
});
test("norm 은 글자만 남긴다", () => assert.equal(norm("SK 하이-닉스!"), "sk하이닉스"));

// 둘째 독립 검수가 되살려 확인한 것들
test("소리를 가를 수 없는 영문 이름에는 조사를 둘 다 적는다 : -ne · -me 로 끝나는 말, 로마 숫자", () => {
  for (const w of ["Moon One", "Play Online", "Snow Game", "Star Chrome", "Ring VII", "별빛 고리 XVI", "Ring V"]) assert.equal(josa(w, "은/는"), `${w}은(는)`, w);
  assert.equal(josa("Moonlight", "은/는"), "Moonlight은(는)"); assert.equal(josa("Star Space", "이/가"), "Star Space가"); assert.equal(josa("Apple", "으로/로"), "Apple로"); assert.equal(josa("DVD", "은/는"), "DVD는"); // 전에 맞던 것은 그대로다
});
test("같은 이름의 다른 표기는 알아보고, 비슷할 뿐인 다른 이름은 가른다", () => {
  for (const [a, b] of [["구슬네타일", "구슬나타일"], ["맥포머스", "Magformers"], ["마그네타일 (Magna-Tiles)", "Magna-Tiles"], ["할리갈리", "Halli Galli"], ["젤리켓", "젤리캣"], ["맥포머스", "맥포머즈"], ["비비큐", "BBQ"], ["문라이트 타워", "Moonlight Tower"], ["토이 푸들", "토이푸들"]]) assert.ok(sameName(a, b) && sameName(b, a), `${a} = ${b}`);
  for (const [a, b] of [["서리산", "소리산"], ["진라면", "신라면"], ["꼬마봇 2", "꼬마봇 3"], ["BBQ", "교촌치킨"], ["돌담국수", "첫눈칼국수"], ["관악산", "남한산"], ["북한산둘레길", "북악산둘레길"], ["새라면 블랙", "새라면 블루"]]) assert.ok(!sameName(a, b) && !sameName(b, a), `${a} ≠ ${b}`);
  assert.deepEqual(choiceList({ name: "구슬네타일" }, [{ name: "구슬나타일" }, { name: "달빛판" }], [], []), ["구슬네타일", "달빛판"]); // 고를 이름에 같은 이름이 두 번 나오면 억울하다
});
test("글에 이름이 나오는지는 띄어쓰기와 상표 기호를 넘어 찾고, 주소 속의 글자는 치지 않는다", () => {
  assert.ok(mentions("인제의 자작나무숲이 좋다", ["인제 자작나무숲"])); assert.ok(mentions("구슬담™ 세트", ["구슬담"])); assert.ok(!mentions("https://sool.example/a", ["SOOL"])); assert.ok(!mentions("언젠담 해 보자", ["젠담"]));
});
