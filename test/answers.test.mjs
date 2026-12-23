// 진짜 AI 답변의 꼴(굵은 글, 번호 목록, 짧은 글머리표, 표, 각주, 물결표)로 독립 검수가 찾은 것들. 글은 모두 지어낸 것이다
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pickClue, pickClues, toSentences, quoteOf } from "../src/clue.mjs";
import { maskPair, maskText, visible, inspect, variants, pairOf } from "../src/mask.mjs";
import { judge } from "../src/select.mjs";
import { buildPuzzle } from "../src/make-week.mjs";
const see = (t, names, others = [], more) => { const c = pickClue(t, names, others, more); return c ? visible(c.parts) : null; };
const shown = (t, answer, other = []) => visible(maskText(t, { answer, other }));

test("물결표는 숫자의 사이를 뜻하므로 지우지 않는다. 취소선만 지운다", () => {
  assert.equal(see("구슬담은 3~5세 아이에게 알맞고 가격은 3~5만 원대라 선물로 부담이 덜합니다.", ["구슬담"]), "■ 3~5세 아이에게 알맞고 가격은 3~5만 원대라 선물로 부담이 덜합니다.");
  assert.match(see("솔뫼산은 왕복 4～5시간이 걸리고 매표소는 09:00~18:00에 엽니다.", ["솔뫼산"]), /4~5시간.*09:00~18:00/);
  assert.match(see("구슬담은 ~~예전 값보다~~ 부담이 덜하고 조각이 커서 어린아이도 집기 쉽습니다.", ["구슬담"]), /예전 값보다 부담이/);
});

test("다른 이름의 설명, 이웃한 글머리표, 맺음말은 앞 이름의 말로 붙지 않는다", () => {
  assert.equal(see("1. 관모산\n2. 솔뫼산\n\n이 밖에 관모산은 대학 쪽 길이 짧고 정상의 바위가 유명해 주말마다 붐빕니다.", ["솔뫼산"], ["관모산"]), null);
  assert.equal(see("- 구름개 – 털 빠짐 적음\n- 달빛개 – 애교가 많고 사람을 잘 따라서 처음 키우는 분에게도 알맞은 견종입니다.", ["구름개"], ["달빛개"]), null);
  assert.equal(see("### 1. 달빛개\n작고 얌전한 개라 아파트에서도 잘 지냅니다.\n\n### 2. 구름개\n\n처음 키우신다면 분양보다 보호소 입양을 먼저 알아보시는 것이 좋습니다.\n", ["구름개"], ["달빛개"])?.includes("보호소") ?? false, true); // 머리말 바로 아래 첫 글은 그 이름의 글이다
  assert.ok(!(see("### 2. 구름개\n털이 곱슬거리고 거의 빠지지 않아 집 안에서 키우기 좋습니다.\n\n처음 키우신다면 분양보다 보호소 입양을 먼저 알아보시는 것이 여러모로 좋습니다.", ["구름개"]) ?? "").includes("보호소"));
  assert.ok(!(see("### 구름개\n- **팁:** 산책은 하루 두 번 나누어 하는 편이 관절에 좋다고 알려져 있습니다.\n- 털이 곱슬거리고 거의 빠지지 않는 편입니다.", ["구름개"]) ?? "").includes("산책"));
});

test("괄호나 쌍점이 든 이름은 앞뒤 어느 쪽으로 불러도 가린다", () => {
  assert.deepEqual(variants("자석담 (Jaseok-Dam)"), ["자석담 (Jaseok-Dam)", "자석담", "Jaseok-Dam"]);
  assert.deepEqual(variants("겨울편지 (1995년 영화)"), ["겨울편지 (1995년 영화)", "겨울편지"]); assert.deepEqual(variants("꼬마봇 2.0"), ["꼬마봇 2.0", "꼬마봇"]);
  assert.ok(variants("바람의 섬: 돌아온 여우").includes("바람의 섬") && variants("바람의 섬: 돌아온 여우").includes("돌아온 여우"));
  assert.equal(shown("Jaseok-Dam (자석담)은 투명한 자석 조각이라 튼튼합니다.", variants("자석담 (Jaseok-Dam)")), "■ 투명한 자석 조각이라 튼튼합니다.");
});

test("짧은 글머리표만 있는 답변에서도 단서를 만든다", () => {
  assert.equal(see("### 1. 구슬담\n- **특징:** 처음 접해도 쉬움\n- **장점:** 부담 없이 즐김", ["구슬담"]), "■ : 특징: 처음 접해도 쉬움 · 장점: 부담 없이 즐김");
  assert.equal(see("### 1. 구슬담\n- 처음 접해도 부담 없음\n- 오래 사랑받는 제품\n\n### 2. 달빛판\n- 조각이 매우 많음", ["구슬담"], ["달빛판"]), "■ : 처음 접해도 부담 없음 · 오래 사랑받는 제품");
  assert.equal(see("* 구슬담: 창의력과 집중력을 키워줍니다.", ["구슬담"]), "■: 창의력과 집중력을 키워줍니다.");
  assert.match(see("| 이름 | 특징 | 나이 |\n|---|---|---|\n| 달빛판 | 조각이 많음 | 5세 |\n| 구슬담 | 조각이 크고 색이 고움 | 3~5세 |", ["구슬담"], ["달빛판"]), /^■ · 조각이 크고 색이 고움 · 3~5세$/);
  assert.match(see("1. **바람의 섬: 돌아온 여우**\n   * **특징:** 넓은 들판을 자유롭게 돌아다니는 놀이로 많은 상을 받았습니다.", variants("바람의 섬: 돌아온 여우")), /^■ : 특징: 넓은 들판을/);
});

test("이름 조각이 남은 문장은 쓰지 않고 깨끗한 문장을 고른다", () => {
  assert.match(see("바람의 섬은 넓은 들판을 마음대로 돌아다니며 수수께끼를 푸는 놀이입니다.\n\n바람의 섬을 처음 한다면 바람 야영부터 하고 바람 왕관으로 넘어가는 차례를 가장 많이 권합니다.", ["바람의 섬"]), /^■ 넓은 들판을/);
  for (const [t, n] of [["구름비 왕만두라는 말을 널리 알린 구름비 상표의 대표 만두로 속이 꽉 차 있습니다.", "구름비 왕만두"], ["달무리산둘레길은 달무리산을 한 바퀴 도는 길이라 며칠에 나누어 걷습니다.", "달무리산둘레길"]]) assert.equal(see(t, [n]), null, t);
  assert.ok(inspect([{ t: "역시 달무리산 자락을 걷는다" }], { answer: ["달무리산둘레길"], self: ["달무리산둘레길"] }).leaks.length); assert.equal(inspect([{ t: "여름 축제 가운데 하나다" }], { answer: ["노을빛 축제"], self: ["노을빛 축제"] }).leaks.length, 0);
});

test("짧은 이름이 다른 낱말을 뚫지 않고, 이름에 붙은 말은 낱말 끝까지 덮는다", () => {
  assert.equal(shown("언젠담 해 본 젠담, 새라면세점의 새라면", ["젠담", "새라면"]), "언젠담 해 본 ■, ■"); // 나란한 두 자국은 하나로 잇는다
  assert.equal(shown("솔뫼산우이역에서 솔뫼산성 입구까지, 솔뫼산에서는 쉰다", ["솔뫼산"]), "■ 입구까지, ■에서는 쉰다");
  assert.equal(inspect([{ t: "언젠담 해 본 " }, { ink: "answer" }], { answer: ["젠담"] }).leaks.length, 0);
});

test("받침을 알려 주는 조사 : 겹조사까지 덮고, 끼워 읽을 짝을 남긴다", () => {
  for (const t of ["와의 약속", "라기보다 놀이", "야말로 으뜸", "니까 좋다", "랑 놀자"]) assert.ok(!shown(`구슬${t}`, ["구슬"]).includes(t.split(" ")[0]), t);
  assert.equal(pairOf("은"), "은/는"); assert.equal(pairOf("와의"), "과의/와의"); assert.equal(pairOf("라고"), "이라고/라고"); assert.equal(pairOf("였습니다"), "이었습니다/였습니다"); assert.equal(pairOf("가"), "이/가"); assert.equal(pairOf("로"), "으로/로");
});

test("보통 문장을 주소로 잘못 덮지 않고, 진짜 주소는 덮는다", () => {
  assert.equal(shown("혼자서도 누구나 즐기고 아이도 친구와 함께 다시 도구를 쓴다", []), "혼자서도 누구나 즐기고 아이도 친구와 함께 다시 도구를 쓴다");
  for (const t of ["강원특별자치도 속초시 설악동 산1", "서울 종로구 세종대로 172", "충남 보령시 신흑동"]) assert.ok(!/속초|종로|보령/.test(shown(`주소는 ${t} 입니다`, [])), t);
});

test("몇 번째로 권했는지, 이모지, 각주는 단서에 남지 않는다", () => {
  for (const t of ["### 2. 솔뫼산\n둘레길은 오르막이 심하지 않아 처음 걷는 분께 알맞습니다.", "**2. 솔뫼산**\n둘레길은 오르막이 심하지 않아 처음 걷는 분께 알맞습니다.", "### 🥈 2위. 솔뫼산 ⭐\n둘레길은 오르막이 심하지 않아 처음 걷는 분께 알맞습니다."]) assert.equal(see(t, ["솔뫼산"]), "■ : 둘레길은 오르막이 심하지 않아 처음 걷는 분께 알맞습니다.", t);
  assert.equal(see("구슬담은 창의력을 키우는 대표적인 조립 완구입니다 [1, 2]. 나이별로 나뉘어 고르기 쉽습니다 [cite: 3].【4†출처】", ["구슬담"]), "■ 창의력을 키우는 대표적인 조립 완구입니다. 나이별로 나뉘어 고르기 쉽습니다.");
  assert.equal(see("구슬담은 조각이 크고 색이 고와서 오래 가지고 놉니다. ([toy.example](https://toy.example/1))", ["구슬담"]), "■ 조각이 크고 색이 고와서 오래 가지고 놉니다.");
});

const fields = JSON.parse(await readFile("config/fields.json", "utf8"));
const ask = (text, key = "animals-pets") => judge({ question: { text, categories: [key], status: "active" }, responses: Array.from({ length: 6 }, (_, i) => ({ model_id: `m${i}`, status: "ok", response_text: "글", entities: [{ id: "a", slug: "a", name: "가나다라" }] })) }, fields);
test("약과 실존 인물을 묻는 질문은 빼고, 글자만 겹치는 멀쩡한 질문은 남긴다", () => {
  for (const t of ["강아지 심장사상충 약 추천", "고양이 구충제 추천", "강아지 슬개골에 좋은 관절약은", "인기 스트리머 추천해 줘", "재미있는 BJ는 누구야", "요즘 뜨는 버튜버 추천", "개그맨이 운영하는 식당"]) assert.equal(ask(t).ok, false, t);
  for (const t of ["아이가 배우기 쉬운 보드게임 추천", "강아지가 좋아하는 습식 주식캔 추천", "은행나무가 예쁜 산 추천", "코인노래방 가기 좋은 곳", "참가수가 많은 축제"]) assert.equal(ask(t).ok, true, t);
});

// 여섯 답변을 넣어 문제 하나를 끝까지 만들어 본다
const six = (texts, name = "자석담 (Jaseok-Dam)", says) => ({ question: { slug: "x", text: "아이에게 줄 장난감 추천해 줘", categories: ["products-baby-toys"], status: "active" }, week_start: "2026-12-27", models: texts.map((_, i) => ({ model_id: `m${i}`, name: `AI${i}` })), responses: texts.map((t, i) => ({ model_id: `m${i}`, status: "ok", response_text: t, citations: [], entities: says?.[i] ?? [{ id: "a", slug: "a", name }] })) });
const src = { entity: async () => ({ aliases: [] }), ranked: async () => Array.from({ length: 12 }, (_, i) => ({ name: `다른이름${"가나다라마바사아자차카타"[i]}` })) };
const five = ["자석담은 투명한 자석 조각이라 햇빛에 비추어 보며 놀기 좋습니다.", "처음이라면 자석담을 권합니다. 조각이 커서 삼킬 걱정이 적습니다.", "자석담은 붙였다 떼는 소리가 또각거려 아이가 오래 붙잡고 있습니다.", "선물로는 자석담이 무난하고 상자가 튼튼해 치우기도 쉽습니다.", "자석담은 바닥에 펴 놓고 그림처럼 맞추다가 세워 올리게 됩니다."];
test("글에 이름이 있는데 이름 목록에서 빠진 AI 를 두고 「나오지 않습니다」라고 하지 않는다", async () => {
  const says = [...Array(5)].map(() => [{ id: "a", slug: "a", name: "자석담 (Jaseok-Dam)" }]); says.push([{ id: "b", slug: "b", name: "맥담" }]);
  assert.match((await buildPuzzle(six([...five, "맥담이 무난합니다. 자석담은 자력이 강하지만 값이 비싸서 두 번째로 권합니다."], undefined, says), src, fields, {})).drop, /이름 목록에는 빠져/);
});
test("여섯 장이 같은 말을 되풀이하면 다른 문장을 고르고, 그래도 비슷하면 사람에게 알린다", async () => {
  const same = (i) => `자석담은 해발 천구백 미터로 남쪽에서 가장 높은 산${["입니다", "이에요", "이라 합니다", "이죠", "이랍니다", "이라고 해요"][i]}.`;
  const g = await buildPuzzle(six([0, 1, 2, 3, 4, 5].map(same)), src, fields, {}); assert.ok(g.doubts.some((d) => /비슷/.test(d)), JSON.stringify(g.doubts ?? g));
  const h = await buildPuzzle(six([0, 1, 2, 3, 4, 5].map((i) => `${same(i)}\n${[...five, "자석담은 겨울 아침에 맑은 날이면 멀리 바다까지 내다보입니다."][i]}`)), src, fields, {});
  assert.ok(new Set(h.puzzle.cards.map((c) => visible(c.parts).slice(0, 12))).size >= 5 && !h.doubts.some((d) => /비슷/.test(d)), h.puzzle.cards.map((c) => visible(c.parts)).join("\n"));
});
test("고를 수 있는 단서를 여럿 돌려준다", () => assert.ok(pickClues(five.join("\n"), ["자석담"], []).length >= 4 && toSentences(five.join("\n")).length >= 5));

// 둘째 독립 검수가 되살려 확인한 것들
const two = [["구슬담"], ["달빛판"]];
test("다른 이름의 머리말, 줄머리, 표의 줄에 딸린 글은 정답의 단서로 쓰지 않는다", () => {
  assert.equal(see("### 1. 구슬담\n자석이 돌아가 어느 쪽으로도 잘 붙습니다.\n\n### 2. 달빛판\n구슬담과 달리 면이 막혀 있어 집이나 주차장을 만들기 좋고, 투명한 색이 창가에서 예쁘게 비칩니다.", ...two), "■ : 자석이 돌아가 어느 쪽으로도 잘 붙습니다.");
  for (const t of ["**달빛판**\n구슬담보다 면이 넓어 집을 짓기 좋고 색이 비치는 점이 예쁩니다.", "| 이름 | 특징 | 나이 |\n|---|---|---|\n| 달빛판 | 구슬담보다 넓은 면으로 집을 짓기 좋음 | 3세 |", "- 달빛판: 투명한 판입니다. 구슬담이 부담스러운 집에서 고르기에 알맞습니다.", "달빛판은 구슬담과 달리 면이 막혀 있어 지붕까지 덮을 수 있습니다.", "구슬담의 후속작으로 나온 판은 조각이 두 배로 늘어 오래 가지고 놉니다."]) assert.equal(see(t, ...two), null, t);
  assert.equal(see("구슬담은 달빛판보다 조각이 커서 어린아이도 집기 쉽습니다.", ...two), "■ ■보다 조각이 커서 어린아이도 집기 쉽습니다."); // 견주는 글이라도 제 이야기면 쓴다
  assert.equal(quoteOf("### 달빛판\n구슬담보다 두 배쯤 넓고 속이 비치는 판입니다.", ...two), null); assert.equal(quoteOf("### 달빛판\n구슬담보다 두 배쯤 넓고 속이 비치는 판입니다.\n속이 훤히 비치는 판입니다.", ["달빛판"], ["구슬담"]).line, "달빛판 : 속이 훤히 비치는 판입니다.");
});
test("다른 이름이 끼어든 뒤의 글은 앞 이름의 말로 붙이지 않고, 다른 이름 이야기로 넘어간 다음 문장도 잇지 않는다", () => {
  assert.equal(see("### 구슬담\n자석이 돕니다. 달빛판은 판 모양이라 면이 막혀 있습니다. 지붕까지 덮을 수 있어 집을 짓기에 좋습니다.", ...two), null);
  assert.equal(see("구슬담은 붙는 소리가 또각거려 재미있습니다. 달빛판은 판 모양이라 면이 막혀 있습니다.", ...two), "■ 붙는 소리가 또각거려 재미있습니다.");
  assert.equal(see("### 구슬담\n- 달빛판과 섞어 쓸 수 없음\n- 조각이 크고 모서리가 둥글어 안심하고 맡길 수 있음", ...two), "■ : 조각이 크고 모서리가 둥글어 안심하고 맡길 수 있음"); // 글머리표는 줄마다 따로다
});
test("누구 이야기인지 모르는 앞 문장, 누구에게나 하는 당부, 전화뿐인 글은 단서에 잇지 않는다", () => {
  assert.equal(see("달빛판은 속이 비치는 판입니다. 햇빛을 받으면 벽에 빛깔이 번집니다. 구슬담은 틀 모양이라 손에 쥐기 쉬운 장난감입니다.", ...two), "■ 틀 모양이라 손에 쥐기 쉬운 장난감입니다."); // 가운데 문장은 달빛판의 이야기다
  assert.equal(see("자석이 약한 장난감은 피하세요. 구슬담은 흔들어도 안 떨어집니다.", ...two), "자석이 약한 장난감은 피하세요. ■ 흔들어도 안 떨어집니다.");
  for (const t of ["인증 여부를 꼭 확인하세요.", "문의 02-123-4567."]) assert.equal(see(`구슬담은 틀 모양이라 손에 쥐기 쉬운 장난감입니다. ${t}`, ...two), "■ 틀 모양이라 손에 쥐기 쉬운 장난감입니다.", t);
});
test("이름 아래의 작은 제목과 그림글자 줄, 이름 뒤에 붙은 한마디가 있어도 그 이름의 글로 읽고, 딴 것을 권하는 머리말은 가른다", () => {
  assert.equal(see("### 🥇 1. 구슬담 – 처음이라면 이것\n**✅ 장점**\n- 자석이 돌아 어느 쪽으로도 붙음\n\n**❌ 단점**\n- 면이 뚫려 지붕을 못 덮음\n\n### 2. 달빛판\n**장점**\n- 속이 비침", ...two), "■ : 자석이 돌아 어느 쪽으로도 붙음 · 면이 뚫려 지붕을 못 덮음");
  assert.equal(see("**🚃 구슬담**\n📍 부산 해운대구 청사포로 116\n💡 바다를 따라 달리는 옛 기찻길이라 창밖이 볼 만함", ["구슬담"]), "■ : 바다를 따라 달리는 옛 기찻길이라 창밖이 볼 만함");
  assert.equal(see("## 구슬담\n\n> \"소리가 또각거려요!\"\n\n| 항목 | 내용 |\n|---|---|\n| 🧩 조각 | 크고 모서리가 둥글어 쥐기 쉬움 |\n| 💰 값 | 삼만 원 안팎 |\n\n**이런 분께 추천!**\n- 물려줄 장난감을 찾는 분", ["구슬담"]), "■ : 조각 · 크고 모서리가 둥글어 쥐기 쉬움 · 값 · 삼만 원 안팎 · 물려줄 장난감을 찾는 분");
  assert.equal(see("### 구슬담\n- 붙는 소리가 남\n\n| 이름 | 특징 |\n|---|---|\n| 토이비 | 판이 넓어 지붕을 덮기 좋은 장난감 |", ["구슬담"]), null); // 이름을 견준 표의 모르는 이름은 앞 이름의 설명이 아니다
  assert.equal(see("값을 넓게 보면 구슬담을 빼기 어렵습니다. 조각이 커서 어린아이도 집기 쉽습니다.", ["구슬담"]), "값을 넓게 보면 ■ 빼기 어렵습니다. 조각이 커서 어린아이도 집기 쉽습니다.");
  assert.equal(see("### 1. 구슬담 – 소리 나는 장난감을 원한다면\n- 조각이 맞붙을 때마다 또각거려 재미있음", ["구슬담"]), "■ : 조각이 맞붙을 때마다 또각거려 재미있음");
  for (const h of ["### 구슬담 대신 고를 만한 것", "### 구슬담을 재미있게 했다면", "### 구슬담이 아닌 다른 길", "### 구슬담 vs 달빛판"]) assert.equal(see(`${h}\n- 넓은 판으로 집을 짓는 놀이도 잘 맞습니다`, ...two), null, h);
  assert.equal(see("### 구슬담\n- 세 제품 모두 안전 인증을 받은 튼튼한 재질", ["구슬담"]), null); assert.equal(see("구슬담은 틀 모양이라\n작은 손으로도 쥐기 쉽습니다.", ["구슬담"]), null); // 끊긴 줄 사이에 쌍점을 끼워 잇지 않는다
});
test("아니라는 표시(❌, 표의 X)가 든 줄은 단서로 쓰지 않는다. 지우면 뜻이 뒤집힌다", () => {
  for (const t of ["### 구슬담\n- 밀가루 ❌ 쌀가루라 아이가 입에 넣어도 속이 편안함", "- 구슬담: 쉬움 난이도 선택 ❌ 상대를 돕는 협동 놀이 ✅", "| 이름 | 방수 | 특징 |\n|---|---|---|\n| 구슬담 | X | 조각이 크고 색이 고와 오래 가지고 놂 |", "### 구슬담 🚫\n- 조각이 작아 어린아이가 삼킬 수 있음"]) assert.equal(see(t, ["구슬담"]), null, t);
  assert.equal(see("### 구슬담\n❌ 물에 넣고 놀 수는 없는 장난감\n✅ 조각이 크고 모서리가 둥글어 안심", ["구슬담"]), "■ : 조각이 크고 모서리가 둥글어 안심"); assert.equal(see("| 이름 | 방수 | 특징 |\n|---|---|---|\n| 구슬담 | O | 조각이 크고 색이 고와 오래 가지고 놂 |", ["구슬담"]), "■ · 조각이 크고 색이 고와 오래 가지고 놂");
});
test("이름과 맞붙은 괄호의 로마자 이름, 옛 이름, 지명은 먹으로 덮고 나머지 괄호는 남긴다", () => {
  assert.equal(shown("별빛 고리 (Starlight Ring)은 들판이 넓고, Moonlit Tower(달빛 탑)은 좁다", ["별빛 고리"], ["달빛 탑"]), "■ 들판이 넓고, ■ 좁다");
  assert.equal(see("1. **별빛 고리 (Starlight Ring)**\n   넓은 들판을 돌아다니며 강한 상대에게 도전하는 놀이입니다.", ["별빛 고리"]), "■ : 넓은 들판을 돌아다니며 강한 상대에게 도전하는 놀이입니다.");
  assert.equal(see("**보령갯벌잔치** (충남 보령, 7월 말~8월 초)\n- 갯벌 미끄럼틀을 타고 맨손으로 조개를 캠", ["보령갯벌잔치"]), "■ (■, 7월 말~8월 초) : 갯벌 미끄럼틀을 타고 맨손으로 조개를 캠");
  assert.equal(see("보령갯벌잔치는 여름마다 보령에서 열리는 큰 잔치로 외국인도 많이 찾습니다.", ["보령갯벌잔치"]), null); assert.ok(inspect([{ t: "해마다 보령 앞바다에서 열린다" }], { answer: ["보령갯벌잔치"], self: ["보령갯벌잔치"] }).leaks.length);
  for (const [t, a, want] of [["BBQ (비비큐): 올리브유로 튀긴다", "BBQ", "■: 올리브유로 튀긴다"], ["비비큐(BBQ)는 올리브유로 튀긴다", "BBQ", "■ 올리브유로 튀긴다"], ["엘든 링 Elden Ring은 넓다", "엘든 링", "■ 넓다"], ["새라면 Red는 맵다", "새라면", "■ Red는 맵다"], ["치킨 브랜드(BBQ)는 많다", "BBQ", "치킨 브랜드(■)■ 많다"]]) assert.equal(shown(t, [a]), want, t);
  assert.equal(shown("맥포머스 (Magformers, 들녘)는 크다", ["맥포머스"], ["들녘"]), "■ (■, ■)■ 크다"); // 괄호의 짝이 맞는다
  assert.equal(shown("별똥 마당(구 은하 놀이터)은 넓다", ["별똥 마당"]), "■ 넓다"); assert.equal(shown("구슬담 (3세 이상)은 KC 인증을 받았다", ["구슬담"]), "■ (3세 이상)■ KC 인증을 받았다");
});
test("꺾쇠에 든 작품 이름, 화살표, 「10위 안에」는 글이라 남기고, 꾸미는 표시와 순위 표시만 지운다", () => {
  const same = (t, want) => assert.equal(see(t, ["구슬담"]), want, t);
  same("구슬담은 앞서 나온 <달빛 탑 3>보다 문턱이 낮지만, <새벽>만큼 빠른 손놀림이 필요한 판도 나옵니다.", "■ 앞서 나온 〈달빛 탑 3〉보다 문턱이 낮지만, 〈새벽〉만큼 빠른 손놀림이 필요한 판도 나옵니다.");
  same("구슬담은 할인할 때 값이 64,800원 → 38,800원으로 내려가 그때 사는 분이 많습니다.", "■ 할인할 때 값이 64,800원 → 38,800원으로 내려가 그때 사는 분이 많습니다."); same("구슬담은 평면 $\\rightarrow$ 입체로 이어지는 놀이라 도형 감각을 익히기 좋습니다.", "■ 평면 → 입체로 이어지는 놀이라 도형 감각을 익히기 좋습니다.");
  same("### 구슬담\n10위 안에 해마다 드는 장난감이라 물려받아 쓰는 집이 많습니다.", "■ : 10위 안에 해마다 드는 장난감이라 물려받아 쓰는 집이 많습니다."); same("**2위 구슬담**\n<b>조각이 크고</b><br>색이 고와서 오래 가지고 놉니다.", "■ : 조각이 크고 색이 고와서 오래 가지고 놉니다."); same("**1️⃣ 구슬담**\n조각이 크고 색이 고와서 오래 가지고 놉니다.", "■ : 조각이 크고 색이 고와서 오래 가지고 놉니다.");
  same("구슬담은 값이 30,000원\\~50,000원 선이고 3\\~5세 아이에게 알맞습니다.", "■ 값이 30,000원~50,000원 선이고 3~5세 아이에게 알맞습니다."); same("구슬담은 조지 R. R. 마틴이 이름을 붙였고 색이 고운 장난감입니다.", "■ 조지 R. R. 마틴이 이름을 붙였고 색이 고운 장난감입니다.");
});
test("「이름: 짧은 말, 짧은 말」 한 줄과 ✔ 줄에서도 단서를 만들고, 읽을 것이 없는 줄은 쓰지 않는다", () => {
  assert.equal(see("* 구름개: 털 빠짐 적음, 영리함\n* 달빛개: 작은 체구", ["구름개"], ["달빛개"]), "■: 털 빠짐 적음, 영리함"); assert.equal(see("- 구름개 – 털 빠짐 적음, 영리함", ["구름개"]), "■ – 털 빠짐 적음, 영리함");
  assert.equal(see("### 🥇 1. 구슬담\n✔ 자석이 돌아가서 어느 쪽으로도 척척 붙음\n✔ 안전 인증 완료\n✔ 세 살부터 사용 가능\n\n### 🥈 2. 달빛판\n✔ 속이 비침", ...two), "■ : 자석이 돌아가서 어느 쪽으로도 척척 붙음 · 안전 인증 완료 · 세 살부터 사용 가능");
  const o = { stop: ["인기", "제품", "추천", "브랜드", "있습니다"], given: "아이 장난감 추천해 줘" }; assert.equal(see("* 구슬담: 인기 제품, 추천 브랜드", ["구슬담"], [], o), null); assert.equal(see("아이 장난감 브랜드로는 구슬담, 달빛판 등이 있습니다.", ...two, o), null); assert.equal(see("- **구슬담**\n  - 맵기: 🌶️🌶️🌶️", ["구슬담"]), null);
});
test("상표 기호 뒤의 조사도 이름과 함께 덮는다. 받침을 알려 주기 때문이다", () => { assert.equal(shown("구슬담®은 넓고 달빛판™은 좁다", ...two), "■ 넓고 ■ 좁다"); assert.equal(shown("구슬담이라기엔 작다", ["구슬담"]), "■ 작다"); });

test("이름 목록에서 빠졌어도 글에 나온 이름은 나온 이름으로 적고, 다른 이름으로 가린다", async () => {
  const ranked = { ...src, ranked: async () => [...(await src.ranked()), { name: "별밭쫄면", slug: "b" }] }, g = await buildPuzzle(six([...five, "### 별밭쫄면\n자석담과 달리 물에 넣고 놀 수 있어 여름에 많이 찾습니다.\n### 자석담\n상자가 튼튼해 물려주기 좋은 장난감입니다."]), ranked, fields, {});
  assert.deepEqual(Object.keys(g.puzzle.tried), ["별밭쫄면"]); assert.equal(g.puzzle.tried["별밭쫄면"].slug, "b"); assert.equal(visible(g.puzzle.cards.find((c) => c.ai === "AI5").parts), "■ : 상자가 튼튼해 물려주기 좋은 장난감입니다."); assert.ok(g.doubts.some((d) => /글에 나온 이름.*별밭쫄면/.test(d)));
  assert.ok(g.puzzle.choices.includes("다른이름가") && !("다른이름가" in g.puzzle.tried)); // 화면은 tried 에 없는 이름만 「어디에도 없다」고 한다
});
test("답변이 정답을 달리 적었으면 그 표기도 가리고, 이름을 말하지 않았다고 하지 않는다", async () => {
  const name = "구슬네타일", text = five.map((t) => t.replaceAll("자석담은", "구슬네타일은").replaceAll("자석담을", "구슬네타일을").replaceAll("자석담이", "구슬네타일이")), last = "구슬나타일은 상자가 튼튼해 물려주기 좋은 장난감입니다.", g = await buildPuzzle(six([...text, last], name), src, fields, {});
  assert.equal(visible(g.puzzle.cards.find((c) => c.ai === "AI5").parts), "■ 상자가 튼튼해 물려주기 좋은 장난감입니다."); assert.ok(g.doubts.some((d) => /달리 적은.*구슬나타일/.test(d)));
  const says = [...Array(5)].map(() => [{ id: "a", slug: "a", name }]); says.push([{ id: "b", slug: "b", name: "구슬나타일" }]); assert.match((await buildPuzzle(six([...text, last], name, says), src, fields, {})).drop, /이름 목록에는 빠져/);
});
test("질문에 회사 이름이 있어도 문제를 버리지 않는다. 정답의 한 조각이면 버린다", async () => {
  const ask = (text, parent, name) => { const r = six([...five, "자석담은 상자가 튼튼해 물려주기 좋은 장난감입니다."], name); r.question.text = text; return buildPuzzle(r, { ...src, entity: async () => ({ aliases: ["자석담"], parent: { name: parent } }) }, fields, {}); };
  assert.equal((await ask("들녘에서 나온 장난감 추천해 줘", "들녘")).puzzle?.answer.name, "자석담 (Jaseok-Dam)"); assert.match((await ask("자석으로 된 장난감 추천해 줘", "자석")).drop, /질문 글에 답/);
});
test("견주는 말이 든 단서는 사람이 보게 적는다", async () => { const g = await buildPuzzle(six([...five, "자석담은 달빛판보다 조각이 커서 어린아이도 집기 쉽습니다."]), src, fields, {}); assert.ok(g.doubts.some((d) => /AI5 : 견주는 말이 있음.*보다/.test(d)), g.doubts?.join("\n")); });

// 진짜 답변의 꼴을 흉내 낸 글에서 나온 모든 이름의 모든 단서를 한꺼번에 본다
const SHEETS = [["## 🎡 추천\n\n**1️⃣ 구슬담 (Guseuldam)**\n📍 충남 보령시 신흑동 12\n💡 틀 안의 자석이 돌아 어느 쪽으로도 붙음 ✅\n\n**2️⃣ 달빛판 (Moonlit Plate)**\n💡 속이 비치는 판이라 빛 놀이가 됨\n\n| 순위 | 이름 | 방수 | 특징 |\n|:-:|---|---|---|\n| 1 | 구슬담 | ⭕ | 조각이 크고 모서리가 둥근 장난감 |\n| 2 | 달빛판 | ❌ | 판이 넓어 집을 짓기 좋은 장난감 |\n\n👉 **한 줄 정리:** 처음이라면 구슬담, 집 짓기를 좋아하면 달빛판!", ["구슬담", "달빛판"]], ["1. **구슬담**: 앞서 나온 <달빛 탑>보다 조각이 크고[1], 값이 3\\~5만 원 → 2만 원대로 내려갔습니다[2][3].\n2. **달빛판**: 구슬담과 달리 면이 막혀 있습니다. 구슬담이 부담스러운 집에서 찾습니다.\n   * **장점:** 빛이 비칩니다. ([도움말](https://a.example/1))", ["구슬담", "달빛판"]], ["처음 사는 것이라면 구슬담을 권합니다. 붙는 소리가 또각거려 아이가 오래 붙잡고 있습니다. 달빛판은 판이 넓어 지붕을 덮기 좋습니다. 햇빛을 받으면 벽에 빛깔이 번집니다. 구슬담(3세 이상)은 상자도 튼튼합니다.", ["구슬담", "달빛판"]]];
test("모든 단서 : 먹을 걷으면 고른 글 그대로이고, 글은 답변에 있던 것이며, 괄호의 짝이 맞고 뜻 없는 기호와 남의 설명이 없다", () => {
  let n = 0; const strip = (s) => s.replace(/\[\d+\]/g, "").replace(/[^0-9A-Za-z가-힣]/g, "");
  for (const [md, all] of SHEETS) for (const name of all) for (const c of pickClues(md, [name], all.filter((x) => x !== name))) { n++;
    let k = 0; assert.equal(c.parts.map((p) => p.t ?? c.inks[k++]).join(""), c.text); const v = visible(c.parts); for (const x of [name, "Guseuldam", "Moonlit", "보령"]) assert.ok(!v.includes(x), v);
    assert.equal(v.split("(").length, v.split(")").length, v); assert.doesNotMatch(v, /[\u2600-\u27BF\u{1F000}-\u{1FAFF}\u2B00-\u2BFF]|\*\*|\[\d|\\|·\s*·|:\s*[·:]|:\s*$|^\s*[·:\d]/u, v); for (const t of c.text.split(/ · | : /)) assert.ok(strip(md).includes(strip(t)), t);
    for (const [mine, x] of [["구슬담", /면이 막혀|부담스러운|벽에 빛깔|판이 넓어 집|속이 비치는/], ["달빛판", /또각거려|자석이 돌아|상자도 튼튼/]]) if (mine === name) assert.doesNotMatch(v, x, `${name} 의 단서에 남의 설명 : ${v}`); }
  assert.ok(n >= 12, `단서 ${n}개`);
});
test("구글 답변에 섞인 꼬리표를 지우고, 문장 한가운데서 잘려 온 줄은 쓰지 않는다", () => {
  const t = (md) => toSentences(md).filter((u) => !u.off).map((u) => u.text).join("|");
  assert.equal(t("축제를 고른다면 [강조 표시 시작] 규모 면에서 가나축제가 가장 압도적 [강조 표시 끝] 입니다."), "축제를 고른다면 규모 면에서 가나축제가 가장 압도적입니다.");
  assert.equal(t("접근성을 중시한다면 [강조 표시 시작] 가나산\n\n가나산은 길이 완만합니다."), "가나산은 길이 완만합니다.");
  assert.equal(t("가볍게 즐기고 싶다면 가나톡 _Magma7rMBubs5NoPxKaYiA4_32 을 먼저 보세요."), "가볍게 즐기고 싶다면 가나톡 을 먼저 보세요.");
  assert.equal(t("snake_case_name_12 은 그대로 둡니다."), "snake_case_name_12 은 그대로 둡니다.");
});
test("괄호가 이름과 함께 덮이면 짝이 되는 여는 괄호도 덮고, 머리말의 괄호 안 쌍점에서 자르지 않는다", () => {
  const see = (md, names) => { const c = pickClue(md, names, []); let k = 0; assert.equal(c.parts.map((p) => (p.ink ? c.inks[k++] : p.t)).join(""), c.text); return c.parts.map((p) => (p.ink ? "■" : p.t)).join(""); };
  assert.ok(!/[《》]/.test(see("- **《가나맨》(Ganaman)** — 영웅이 실제 사회에 있다면 어떨지 묵직하게 파고드는 작품입니다.", ["가나맨", "Ganaman", "가나맨 (Ganaman)"])));
  assert.match(see("- **《가나맨》** — 영웅이 실제 사회에 있다면 어떨지 묵직하게 파고드는 작품입니다.", ["가나맨"]), /《■》/);
  assert.match(see("### 5. 가나괴담 (작가: 아무개)\n* **소름 포인트:** 단편 위주라 가볍게 시작했다가 며칠 동안 머릿속을 맴도는 작품입니다.", ["가나괴담"]), /^■ \(작가: 아무개\) : /);
});
