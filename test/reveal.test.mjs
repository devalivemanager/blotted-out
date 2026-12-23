// 진짜 답변에서 틀린 이름이 나오거나 만들기가 멈췄던 세 꼴을 처음(원문)부터 끝(공개한 화면)까지 지나가 본다
import test from "node:test";
import assert from "node:assert/strict";
import { maskPair } from "../src/mask.mjs";
import { pickClue } from "../src/clue.mjs";
import { toPlay } from "../src/build-site.mjs";
import { unseal } from "../site/seal.js";
import { sheetHTML } from "../site/view.js";

function through(text, answer, other = []) {
  const m = maskPair(text, { answer, other });
  const p = toPlay({ n: 3, date: "2026-12-29", slug: "s", week: "2026-12-27", question: "물음", link: "https://www.genrank.com/ko-kr/q/s", choices: ["가"], answer: { name: answer[0], count: 6 }, names: answer, sources: { list: [], total: 0 }, cards: [{ ai: "가", parts: m.parts, inks: m.inks, basis: { total: 0 } }] }, false);
  const hidden = sheetHTML(p.cards[0], 0), a = unseal(p.sealed, 3), shown = sheetHTML(p.cards[0], 0, a.inks[0]);
  const names = [...shown.matchAll(/class="ink (\w+)[^"]*"><(?:mark|span)>(.*?)<\/(?:mark|span)>/g)].map((x) => [x[1], x[2]]);
  return { hidden, names, line: shown.match(/<p class="line">(.*)<\/p>/)[1].replace(/<[^>]+>/g, "") };
}
const both = (text, answer, other, want) => {
  const r = through(text, answer, other);
  assert.equal(r.line, text, "먹을 걷으면 원문과 같아야 한다"); assert.deepEqual(r.names, want);
  for (const n of [...answer, ...other]) assert.ok(!r.hidden.includes(n), `가린 화면에 ${n} 이 남음`);
};

test("이름 사이가 빈칸뿐인 문장 : 두 이름의 경계가 섞이지 않는다", () => {
  both("고래등 짬뽕 번개비빔면보다 낫습니다.", ["고래등짬뽕"], ["번개비빔면"], [["answer", "고래등 짬뽕"], ["other", "번개비빔면"]]);
  both("번개비빔면 고래등짬뽕 달무리탕면 순으로 맵습니다.", ["고래등짬뽕"], ["번개비빔면", "달무리탕면"], [["other", "번개비빔면"], ["answer", "고래등짬뽕"], ["other", "달무리탕면"]]);
  both("번개비빔면 달무리탕면 고래등짬뽕을 샀습니다.", ["고래등짬뽕"], ["번개비빔면", "달무리탕면"], [["other", "번개비빔면 달무리탕면"], ["answer", "고래등짬뽕을"]]);
});
test("괄호가 붙은 이름 : 만들기가 멈추지 않고 괄호 짝이 맞는다", () => {
  both("면(일명 ‘고래등짬뽕’)은 붉습니다.", ["고래등짬뽕"], [], [["answer", "고래등짬뽕"], ["answer", "은"]]);
  both("고래등짬뽕(Goraedeung)은 붉습니다.", ["고래등짬뽕", "Goraedeung"], [], [["answer", "고래등짬뽕(Goraedeung)은"]]);
  both("고래등짬뽕 (Goraedeung) 국물이 붉습니다.", ["고래등짬뽕", "Goraedeung"], [], [["answer", "고래등짬뽕 (Goraedeung)"]]);
  both("고래등짬뽕(매운맛)은 붉습니다.", ["고래등짬뽕"], [], [["answer", "고래등짬뽕"], ["answer", "은"]]);
  both("고래등짬뽕(번개비빔면)은 붉습니다.", ["고래등짬뽕"], ["번개비빔면"], [["answer", "고래등짬뽕"], ["other", "번개비빔면"], ["answer", "은"]]);
  both("(고래등짬뽕)이 붉습니다.", ["고래등짬뽕"], [], [["answer", "고래등짬뽕"], ["answer", "이"]]);
});
test("회사 이름과 붙여 쓴 상품명 : 회사가 같은 답이든 다른 이름이든 각자 제 이름으로 돌아온다", () => {
  both("바다부엌고래등짬뽕은 붉습니다.", ["고래등짬뽕"], ["바다부엌"], [["other", "바다부엌"], ["answer", "고래등짬뽕은"]]);
  both("바다부엌고래등짬뽕은 붉습니다.", ["고래등짬뽕", "바다부엌"], [], [["answer", "바다부엌고래등짬뽕은"]]);
  both("바다부엌 고래등짬뽕 컵이 있습니다.", ["고래등짬뽕"], ["바다부엌"], [["other", "바다부엌"], ["answer", "고래등짬뽕"]]);
  both("고래등짬뽕바다부엌판도 있습니다.", ["고래등짬뽕"], ["바다부엌"], [["answer", "고래등짬뽕"], ["other", "바다부엌판도"]]); // 이름에 붙은 말은 낱말 끝까지 덮는다
});
test("세 꼴이 답변 원문에 섞여 있어도 단서를 고르는 데서 멈추지 않는다", () => {
  for (const s of ["고래등 짬뽕 번개비빔면보다 국물이 붉고 오징어가 많이 들어 있습니다.", "국물 있는 면(일명 ‘고래등짬뽕’)은 비 오는 날 창가에서 먹기 좋습니다.", "바다부엌고래등짬뽕은 비 오는 날 창가에서 천천히 먹기 좋습니다."]) {
    const c = pickClue(`첫 줄입니다.\n${s}`, ["고래등짬뽕"], ["번개비빔면", "바다부엌"]); assert.ok(c, s); assert.equal(c.parts.filter((p) => p.ink).length, c.inks.length);
  }
});

test("괄호 안에 또 괄호가 있거나, 정답을 품은 긴 다른 이름이 있어도 제 먹 아래로 돌아온다", () => {
  both("구슬비 (소나기(음료)와 함께) 마십니다.", ["구슬비"], ["소나기(음료)"], [["answer", "구슬비"], ["other", "소나기(음료)와"]]);
  both("구슬비 블랙보다 구슬비가 낫습니다.", ["구슬비"], ["구슬비 블랙"], [["other", "구슬비 블랙"], ["answer", "구슬비가"]]);
  both("고래등짬뽕이 고래등보다 낫습니다.", ["고래등짬뽕"], ["고래등"], [["answer", "고래등짬뽕이"], ["other", "고래등"]]);
});
test("한 글자 이름은 어떤 조사가 붙어도 가려지고, 다른 낱말 속에서는 걸리지 않는다", () => {
  for (const j of ["은", "을", "보다", "에서", "까지", "으로", "처럼", "이라는", "입니다", "에서는", "이었습니다"]) { const m = maskPair(`오늘은 숲${j} 봅니다.`, { answer: ["숲"] }); assert.ok(!m.parts.some((p) => p.t?.includes("숲")), j); }
  assert.ok(maskPair("숲길을 걷습니다.", { answer: ["숲"] }).parts[0].t.includes("숲길"));
});

test("더 긴 다른 이름만 나온 문장은 단서로 뽑지 않는다", () => {
  const c = pickClue("달빛쿠키 초코는 진한 초콜릿 맛이 오래 남아 커피와 잘 어울립니다.\n달빛쿠키는 겉이 바삭하고 속은 부드러워 우유와 잘 어울립니다.", ["달빛쿠키"], ["달빛쿠키 초코"]);
  assert.ok(c.parts.some((p) => p.ink === "answer")); assert.ok(c.text.startsWith("달빛쿠키는")); assert.equal(pickClue("달빛쿠키 초코는 진한 초콜릿 맛이 오래 남아 커피와 잘 어울립니다.", ["달빛쿠키"], ["달빛쿠키 초코"]), null);
});
