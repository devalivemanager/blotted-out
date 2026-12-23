// 한 곳에만 물으면 : 세는 법과 되묻는 말. 이름은 모두 지어낸 것이다
import { test } from "node:test";
import assert from "node:assert/strict";
import { gather, heardOf, weekFacts } from "../src/alone.mjs";
import { missedBy, backText, backHTML, askBackHTML, missHTML, aloneText, aloneHTML, soloText } from "../site/view.js";

const AI = ["가AI", "나AI", "다AI", "라AI", "마AI", "바AI"], model = Object.fromEntries(AI.map((n, i) => [`m${i}`, n]));
const say = (i, names, text = "", cites = []) => ({ model_id: `m${i}`, status: "ok", response_text: text || names.join(", "), entities: names.map((name, k) => ({ id: name.replace(/ /g, ""), slug: name, name, rank: k + 1 })), citations: cites.map((url) => ({ url })) });
const six = [say(0, ["가나산", "다라산"]), say(1, ["가나산", "다라산"]), say(2, ["가나산", "다라산", "혼자산"]), say(3, ["가나산"], "가나산이 좋고 다라산도 좋습니다."), say(4, ["마바산"]), say(5, ["가나산"])];

test("이름 목록에서 빠졌어도 답변 글에 있으면 말한 것으로 친다. 안 그러면 「빠뜨렸다」가 거짓이 된다", () => {
  const g = gather(six), of = (n) => [...g.find((x) => x.name === n).ais].sort().join(" ");
  assert.equal(of("다라산"), "m0 m1 m2 m3"); assert.equal(of("혼자산"), "m2"); assert.equal(g.length, 4);
});
test("같은 이름을 달리 적은 것은 하나로 모은다", () => assert.equal(gather([say(0, ["가나산 (Gana)"]), say(1, ["가나산"])]).length, 1));
test("세 곳 이상이 말한 이름만 빠뜨린 이름으로 보이고, 되묻는 말에 그 이름과 질문이 들어간다", () => {
  const heard = heardOf(six, model), a = { heard }, p = { question: "좋은 산은?", cards: AI.map((ai) => ({ ai })) };
  assert.deepEqual([heard.total, heard.solo, heard.many.map((x) => x.name)], [4, 2, ["가나산", "다라산"]]);
  assert.deepEqual(missedBy(a, "마AI").map((x) => x.name), ["가나산", "다라산"]); assert.deepEqual(missedBy(a, "가AI"), []);
  assert.match(backText(p, a, "마AI"), /「좋은 산은\?」라고 물었을 때 다른 AI 여러 곳은 가나산, 다라산도 말했어\./); assert.match(backHTML(p, a, "가AI"), /빠뜨린 것이 보이지 않습니다/);
  assert.equal((askBackHTML(p, a, "마AI").match(/type="radio"/g) ?? []).length, 6); assert.match(missHTML(p, a), /<b>바AI<\/b> : 다라산\(네 곳\)/); assert.match(soloText(a), /이름은 4개이고, 그 가운데 2개는 한 곳만/);
});
test("줄여 부른 듯한 말이 있으면 빠뜨렸다고 하지 않는다", () => { const l = [say(0, ["베타피쉬"]), say(1, ["베타피쉬"]), say(2, ["베타피쉬"]), say(3, ["구피"], "구피와 베타를 권합니다."), say(4, ["구피"])], a = { heard: heardOf(l, model) }; assert.deepEqual([missedBy(a, "라AI").length, missedBy(a, "마AI").map((x) => x.name)], [0, ["베타피쉬"]]); });
test("옛 문제에는 센 것이 없으므로 칸을 내지 않는다. 없는 것을 0이라고 적지 않는다", () => { const a = { heard: null }, p = { question: "물음", cards: [{ ai: "가AI" }] }; assert.equal(askBackHTML(p, a, "가AI") + missHTML(p, a) + soloText(a), ""); });

const ask = (slug, responses, week_start = "2026-12-20") => ({ question: { slug, text: `물음 ${slug}` }, week_start, models: AI.map((name, i) => ({ model_id: `m${i}`, name: i === 1 ? "Naver AI Tab" : i === 2 ? "Naver AI Briefing" : name })), responses });
test("한 주를 셀 때 여섯 곳이 다 답하지 않은 질문과 다른 주의 답변은 빼고, GenRank 를 근거로 단 답을 가린다", () => {
  const self = six.map((r, i) => (i === 2 ? { ...r, citations: [{ url: "https://www.genrank.com/ko-kr/q/a" }, { url: "https://notgenrank.com/q/a" }] } : r));
  const f = weekFacts([ask("a", self), ask("b", six), ask("c", six.slice(1)), ask("d", six, "2026-12-13")], "2026-12-20");
  assert.deepEqual([f.questions, f.names, f.solo, f.loop.ai, f.loop.questions, f.loop.same, f.agree.length], [2, 8, 4, "Naver AI Briefing", 1, 1, 0]); assert.equal(f.pairs.length, 15);
  assert.equal(f.pairs.find((p) => /Tab/.test(p.a + p.b) && /Briefing/.test(p.a + p.b)).share, 67); // 가나산, 다라산이 겹치고 혼자산이 남는다
  const t = aloneText(f); assert.match(t[0], /이름 8개에서 4개, 열 가운데 다섯/); assert.match(t.at(-1), /질문 2개 가운데 1개에서 GenRank\.com을 근거로/);
  const h = aloneHTML({ ...f, agreed: 0 }, "../"); assert.ok(h.includes("센 방법") && h.includes("출처: ") && !/undefined|NaN/.test(h));
});
test("여섯 곳이 맨 먼저 댄 이름이 같으면 같은 질문으로 센다", () => { const f = weekFacts([ask("a", AI.map((_, i) => say(i, ["가나산"])))], "2026-12-20"); assert.deepEqual(f.agree, [{ q: "a", question: "물음 a", name: "가나산" }]); assert.equal(f.loop, null); });
