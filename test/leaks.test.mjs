// 셋째 독립 검수(2026-12-23)가 되살린 결함 : 모두 자동 검사가 0건이라 하면서 답이 새거나 뜻이 뒤집혔던 것. 글과 이름은 지어냈거나 널리 쓰이는 답변 꼴을 흉내 낸 것이다
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildPuzzle } from "../src/make-week.mjs";
import { inspect, maskPair, paired, variants, visible } from "../src/mask.mjs";
import { pickClues } from "../src/clue.mjs";
import { aboutName, wordsByName } from "../src/words.mjs";
import { findTwins, sentences } from "../src/twins.mjs";
import { onlyText } from "../site/view.js";

const words = JSON.parse(await readFile("config/words.json", "utf8")), fields = JSON.parse(await readFile("config/fields.json", "utf8"));
const AI = ["가", "나", "다", "라", "마", "바"], fill = "가온제품 나래제품 다솜제품 라온제품 마루제품 바름제품 아람제품 자람제품".split(" ");
const make = (q, key, detail, a) => buildPuzzle({ question: { slug: "q", text: q, categories: [key], status: "active" }, week_start: "2026-12-20", models: AI.map((name, i) => ({ model_id: `m${i}`, name, weight: 1 })), responses: a.map(([t, e], i) => ({ model_id: `m${i}`, status: "ok", response_text: t, citations: [], entities: e.map((n) => ({ id: n, slug: n, name: n })) })) }, { entity: async () => detail, ranked: async () => fill.map((n) => ({ name: n, slug: n })) }, fields, {}, words);
const clue = (b, ai = "가") => { const c = b.puzzle.cards.find((x) => x.ai === ai); return c.parts ? visible(c.parts) : ""; }, pick = (t, n = ["신라면"], o = ["진라면"]) => pickClues(t, n, o, { stop: words.stop }).map((c) => visible(c.parts));
const hide = (t, names, other = []) => { const { parts } = maskPair(t, { answer: names, other }); return { text: visible(parts), ...inspect(parts, { answer: names, self: names, other }) }; };

test("번호를 뗀 이름이나 쌍점 앞 시리즈 이름이 딴 물건의 이름이면, 그 물건의 설명을 정답의 단서로 쓰지 않는다", async () => {
  const say = ["거치와 휴대를 오가며 쓸 수 있는 가정용 기기입니다.", "조이콘을 마우스처럼 쓸 수 있는 가정용 기기입니다.", "가족이 함께 즐길 작품이 많은 기기로 꼽힙니다.", "독에 꽂으면 큰 화면에서 선명하게 나오는 기기입니다.", "들고 다니며 즐기기에도 알맞은 크기의 기기입니다."];
  const b = await make("집에서 쓸 콘솔 게임기 추천해 줘", "content-gaming-console", { aliases: ["Nintendo Switch 2"] }, [["### 1. 닌텐도 스위치 2\n- 화면이 커지고 조이콘이 자석으로 붙음\n\n### 2. 닌텐도 스위치\n- 2017년에 나온 구형이라 중고로 싸게 살 수 있음", ["닌텐도 스위치 2", "닌텐도 스위치"]], ...say.map((t) => [`닌텐도 스위치 2는 ${t}`, ["닌텐도 스위치 2"]])]);
  assert.match(clue(b), /자석/); assert.doesNotMatch(clue(b), /구형/);
  const z = "젤다의 전설: 브레스 오브 더 와일드", play = ["절벽이든 산이든 마음대로 오를 수 있는 모험물입니다.", "요리와 탐험의 재미가 큰 작품입니다.", "정해진 길이 없어 가고 싶은 데로 가는 모험물입니다.", "비 오는 절벽에서 미끄러지는 것까지 놀이로 만들었습니다.", "퍼즐 사당을 찾아다니는 재미가 큰 작품입니다."];
  const d = await make("혼자 오래 즐길 만한 콘솔 게임 추천해 줘", "content-gaming-console", { aliases: [] }, [[`1. **${z}**\n   * 넓은 들판을 자유롭게 돌아다니는 모험입니다.\n2. **젤다의 전설: 왕국의 눈물**\n   * 하늘과 땅속을 오가며 물건을 붙여 탈것을 만들 수 있습니다.`, [z, "젤다의 전설: 티어스 오브 더 킹덤"]], ...play.map((t) => [`${z}는 ${t}`, [z]])]);
  assert.match(clue(d), /들판/); assert.doesNotMatch(clue(d), /탈것/);
});
test("줄임말과 괄호로 짝지은 이름은 이름이다", async () => {
  for (const [t, n] of [["모여봐요 동물의 숲(모동숲)은 섬을 꾸미는 게임입니다.", ["모여봐요 동물의 숲"]], ["모동숲(모여봐요 동물의 숲)은 섬을 꾸미는 게임입니다.", ["모여봐요 동물의 숲", "Animal Crossing"]], ["플레이스테이션 5(PS5)는 전용 작품이 많습니다.", ["플레이스테이션 5", "PlayStation 5"]]]) assert.doesNotMatch(hide(t, n).text, /모동숲|PS5/);
  assert.deepEqual(paired("**마인크래프트(Minecraft)** 는 블록 게임입니다.", ["Minecraft"]), ["마인크래프트"]); assert.deepEqual(paired("- 모여봐요 동물의 숲(Animal Crossing)은", ["Animal Crossing"]), ["모여봐요 동물의 숲"]); assert.deepEqual(paired("플레이스테이션 5(PS5)는", ["플레이스테이션 5"]), ["PS5"]);
  assert.deepEqual(paired("농심(신라면)의 신라면. 북한산(836m)은 북한산(국립공원)이고 신라면(농심)", ["신라면", "북한산"]), []); // 회사, 높이, 종류는 이름이 아니다
  const say = ["블록을 쌓는 게임이고, 마인크래프트의 세계는 끝이 없습니다.", "정해진 목표가 없어 마음대로 집을 지을 수 있습니다.", "친구와 함께 굴을 파며 노는 게임입니다.", "밤이 되면 괴물이 나와 집부터 지어야 합니다.", "가축을 기르고 밭을 가꾸는 재미도 있습니다.", "교육용 판이 따로 나올 만큼 널리 쓰입니다."];
  const b = await make("오래 즐길 만한 콘솔 게임 추천해 줘", "content-gaming-console", { aliases: [] }, say.map((t) => [`마인크래프트(Minecraft)는 ${t}`, ["Minecraft"]])); assert.doesNotMatch(clue(b), /마인크래프트/);
});
test("이름의 가운데 낱말이 글에 남으면 막거나 사람에게 보인다", () => {
  assert.equal(hide("슈퍼 마리오 오디세이는 마리오가 모자를 던지는 게임입니다.", ["슈퍼 마리오 오디세이"]).leaks.length, 1); assert.equal(hide("별의 커비 디스커버리는 커비가 자동차를 삼키는 게임입니다.", ["별의 커비 디스커버리"]).doubts.length, 1); assert.equal(hide("화천산천어축제는 얼음 구멍에서 산천어를 낚는 겨울 행사입니다.", ["화천산천어축제"]).doubts.length, 1);
  assert.equal(hide("방망이놀이터는 놀이 규칙이 쉽습니다.", ["방망이놀이터"]).doubts.length, 0); // 흔한 말은 답을 알려 주지 않는다
});
test("「비추천」 「주의할 점」 아래의 말을 제목 없이 쓰지 않는다", () => {
  for (const t of ["| 라면 | 이런 분께 추천 | 이런 분께는 비추천 |\n|---|---|---|\n| 신라면 | 얼큰한 맛을 찾는 분 | 위가 약한 분, 어린아이 |", "### 신라면\n**추천 대상**\n- 얼큰한 맛을 좋아하는 분\n\n**주의할 점**\n- 위가 약한 분\n- 어린아이", "### 신라면 – 이런 분께는 비추천\n- 위가 약한 분\n- 매운맛에 예민한 어린아이"]) assert.ok(!pick(t).some((s) => /위가 약한/.test(s)), t);
  assert.ok(pick("| 라면 | 비추천 대상 |\n|---|---|\n| 신라면 | 위가 약한 분 |\n\n| 라면 | 맛 |\n|---|---|\n| 신라면 | 소고기 국물이 얼큰하고 깊은 맛 |").some((s) => /얼큰하고 깊은/.test(s))); // 다음 표까지 버리지는 않는다
});
test("늘 붙는 말 : 「매운맛이 약해서」는 「맵다」가 아니고, 「아이템」은 「아이」가 아니다", () => {
  const n = "진라면 순한맛", say = ["매운맛이 약해서 초등학생도 부담 없이 먹습니다.", "매운 라면이 부담스러운 아이에게 알맞습니다.", "매운 정도가 낮아 유치원생도 먹습니다.", "매운 음식을 어려워하는 아이도 잘 먹습니다."];
  assert.ok(!wordsByName(say.map((t, i) => ({ ai: AI[i], text: `${n}은 ${t}`, says: [n] })), { names: [n], stop: words.stop, hada: words.hada, question: "아이와 함께 먹기 좋은 라면 추천해 줘" }).some((x) => x.w === "맵다"));
  const s = "닌텐도 스위치 스포츠", k = "마리오 카트 8 디럭스", w = wordsByName([["아이도 팔만 휘두르면 바로 참여합니다.", `${k}는 아이템을 던지며 역전하는 재미가 있습니다.`], ["아이와 할머니가 함께 볼링을 칩니다."], ["볼링을 몸으로 하는 게임이라 아이가 좋아합니다."]].map(([a, o], i) => ({ ai: AI[i], says: o ? [s, k] : [s], text: `${s}는 ${a}${o ? `\n\n${o}` : ""}` })), { names: [s], groups: [{ name: k, terms: [k] }], stop: words.stop, hada: words.hada, question: "온 가족이 할 만한 콘솔 게임 추천해 줘" });
  assert.doesNotMatch(onlyText({ name: s, words: w }).join(" "), /「아이」는 마리오 카트/);
});
test("다른 이름이 이야기를 시작한 줄에서 견줌의 잣대로 나온 이름은 이야기의 주인이 아니다", () => {
  const t = "온 가족이 모이는 자리라면 루미큐브가 가장 무난합니다.\n\n초등 저학년이 많다면 할리갈리 쪽이 낫습니다. 루미큐브와 함께 명절 단골로 꼽히는 게임인데, 종을 치는 단순한 규칙이라 여섯 살도 어른을 이깁니다.";
  assert.ok(!pick(t, ["루미큐브"], ["할리갈리"]).some((s) => /종을 치는/.test(s))); assert.ok(!aboutName(t, ["루미큐브"], ["할리갈리"]).some((s) => /종을 치는/.test(s)));
  assert.ok(pick("할리갈리는 순발력 게임입니다. 루미큐브는 숫자 타일을 이어 내려놓는 차분한 게임입니다.", ["루미큐브"], ["할리갈리"]).some((s) => /숫자 타일/.test(s))); // 「은/는」으로 나서면 주인이다
});
test("이름이 없다고 적을 답변에 줄여 부른 이름이 있으면 사람에게 보인다", async () => {
  const say = ["간장 소스를 붓으로 얇게 발라 간이 고르게 밴 순살로 유명합니다.", "튀김옷이 얇고 짭짤한 마늘 간장 맛이 납니다.", "식어도 맛이 크게 떨어지지 않는 간장 순살입니다.", "간장 소스와 얇은 튀김옷이 특징인 곳입니다.", "국내산 닭다리살을 쓴 순살 메뉴가 대표적입니다."];
  const b = await make("순살 치킨 맛있는 프랜차이즈 추천해 줘", "services-restaurant-brands", { aliases: ["Kyochon"] }, [...say.map((t) => [`교촌치킨은 ${t}`, ["교촌치킨"]]), ["바삭한 튀김은 BBQ가 낫습니다. 간장 순살은 역시 교촌이죠.", ["BBQ"]]]); assert.ok(b.doubts.some((d) => /^바 : 이름이 없다고 적는데/.test(d)));
});
test("두 문장 : 소형견과 대형견, 초급과 상급, 경쟁과 협력은 같은 말이 아니다", () => {
  const twins = (...x) => findTwins(sentences([[x[0], x[1]], [x[2], x[3]]].map(([text, n], i) => ({ question: { slug: `q${i}`, text: "가" }, models: [{ model_id: "m", name: "A", weight: 1 }], responses: [{ model_id: "m", status: "ok", response_text: text, entities: [{ id: n, slug: n, name: n }] }] })))).twins;
  for (const [a, b] of [["소형견", "대형견"], ["장난감 같은 소형견", "장난감 같은 대형견"]]) assert.equal(twins(`말티즈는 애교가 많고 사람을 잘 따르는 ${a}으로 가정에서 많이 키웁니다.`, "말티즈", `리트리버는 애교가 많고 사람을 잘 따르는 ${b}으로 가정에서 많이 키웁니다.`, "리트리버"), 0);
  assert.equal(twins("아차산은 서울 시내가 내려다보이는 산으로 초급자에게 알맞은 등산 코스입니다.", "아차산", "북한산은 서울 시내가 내려다보이는 산으로 상급자에게 알맞은 등산 코스입니다.", "북한산"), 0); assert.equal(twins("할리갈리는 온 가족이 함께 경쟁하며 즐길 수 있는 보드게임입니다.", "할리갈리", "팬데믹은 온 가족이 함께 협력하며 즐길 수 있는 보드게임입니다.", "팬데믹"), 0);
});
test("답변의 꼴 : 이름 아래의 작은 제목, 한 줄에 이어 쓴 번호, 여러 가운뎃점, 띄어 쓴 조사, 느낌표가 든 이름", () => {
  for (const t of ["### 신라면\n#### 장점\n- 소고기 국물이 얼큰하고 깊은 맛이 납니다.", "**신라면**\n**장점**\n- 소고기 국물이 얼큰하고 깊은 맛이 납니다.\n\n**진라면**\n**장점**\n- 순한 맛입니다.", "### 신라면\n**왜 추천하나요?**\n- 소고기 국물이 얼큰하고 깊은 맛이 납니다."]) assert.deepEqual(pick(t).slice(0, 1), ["■ : 소고기 국물이 얼큰하고 깊은 맛이 납니다."]);
  assert.deepEqual(pick("1. 신라면: 얼큰한 소고기 국물과 쫄깃한 면발이 특징 2. 진라면: 순한 국물 맛이 특징"), ["■: 얼큰한 소고기 국물과 쫄깃한 면발이 특징"]);
  assert.match(pick("신라면은 소고기ㆍ표고버섯ㆍ마늘로 우린 얼큰한 국물입니다.")[0], /소고기·표고버섯·마늘/);
  assert.equal(pick("**신라면** 은 소고기 국물이 얼큰하고 깊은 맛이 납니다.")[0], "■ 소고기 국물이 얼큰하고 깊은 맛이 납니다."); assert.match(pick("**신라면** 이 제품은 소고기 국물이 얼큰하고 깊은 맛이 납니다.")[0], /■ 이 제품은/);
  assert.doesNotMatch(hide("협동을 원한다면 오버쿡 2를 추천합니다.", ["마리오 카트"], variants("오버쿡! 2")).text, /오버쿡/);
});
test("주소와 전화가 아닌 것은 덮지 않는다", () => {
  for (const t of ["제주 항구에서 배로 십오 분이면 닿습니다.", "대전 친구들이 꼭 들르라는 빵집입니다.", "1996-1998 사이에 새로 단장했습니다."]) assert.equal(hide(t, ["우도"]).text, t);
  assert.equal(hide("문의는 1588-1234 로 하세요. 서울 종로구 세종대로 1 에 있습니다.", ["우도"]).text, "문의는 ■ 로 하세요. ■ 에 있습니다.");
});
