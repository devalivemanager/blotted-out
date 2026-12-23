import test from "node:test";
import assert from "node:assert/strict";
import { pack, unpack, hintProblem, cleanHint, hintLength, order } from "../site/gift.js";
const names = ["고래등짬뽕", "고래짬뽕", "Goraedeung", "바다부엌", "학"], cards = [{ parts: [] }, { parts: [] }, { parts: null }], ctx = { cards, names };

test("귀띔과 첫 장이 주소로 갔다가 그대로 돌아온다", () => {
  for (const hint of ["비 오는 날 네가 끓여 준 그거", "", "😀 é ㅋㅋ & # ? <b>", "가".repeat(40)]) { const u = pack({ first: 1, hint }); assert.match(u, /^f[A-Za-z0-9_-]+$/); assert.deepEqual(unpack("#" + u, ctx), { first: 1, hint }); }
});
test("주소에는 정답도 별명도 없다", () => {
  const u = pack({ first: 0, hint: "여름 바다가 떠오르는 맛" }), open = Buffer.from(u.slice(3), "base64url").toString("utf8");
  for (const n of names.slice(0, 4)) assert.ok(!u.includes(n) && !encodeURIComponent(u).includes(encodeURIComponent(n)) && !open.includes(n)); assert.equal(open, "0여름 바다가 떠오르는 맛");
});
test("정답 이름은 띄어 쓰거나 기호 · 전각 · 보이지 않는 글자를 끼워도 막는다", () => {
  for (const h of ["고래등짬뽕이야", "고 래 등 짬 뽕", "고.래.등.짬.뽕", "고래\u200b등짬뽕", "GORAEDEUNG!", "ｇｏｒａｅｄｅｕｎｇ", "바다부엌 거야", "고래등짬뽕".normalize("NFD"), "답은 학", "고래\u202e등짬뽕"]) assert.match(hintProblem(h, names), /이름/, h);
  for (const h of ["비 오는 날", "학교 앞에서 먹던 것", "고래 말고 다른 것", ""]) assert.equal(hintProblem(h, names), "", h);
});
test("40자까지, 줄바꿈과 보이지 않는 글자는 세지 않고 없앤다", () => {
  assert.equal(hintProblem("가".repeat(40), names), ""); assert.match(hintProblem("가".repeat(41), names), /40자/); assert.equal(hintLength("😀".repeat(40)), 40);
  assert.equal(cleanHint(" 하나\n둘\u0000\u200d\u202e  셋 "), "하나 둘 셋");
});
test("손으로 고친 주소 : 이름이 든 귀띔 · 긴 귀띔 · 없는 장 · 이름 없는 장 · 깨진 글은 읽지 않는다", () => {
  const raw = (t) => "#f" + Buffer.from(t, "utf8").toString("base64url");
  for (const x of [raw("0고래등짬뽕"), raw("0" + "가".repeat(41)), raw("7안녕"), raw("2안녕"), raw("안녕"), "#f%%%", "#f" + Buffer.from([48, 255, 254]).toString("base64url"), "#f" + "A".repeat(900), "#f"]) assert.equal(unpack(x, ctx).broken, true, x.slice(0, 30));
  assert.equal(unpack("", ctx), null); assert.equal(unpack("#foot", ctx).broken, true); assert.equal(unpack("#say", ctx), null);
});
test("친구가 고른 장이 맨 앞에 오고 나머지는 차례를 지킨다", () => {
  assert.deepEqual(order(6, 3), [3, 0, 1, 2, 4, 5]); for (const x of [0, undefined, null, -1, 6, "3"]) assert.deepEqual(order(6, x), [0, 1, 2, 3, 4, 5]);
});

test("별명 · 회사 이름은 승인하고 만든 사이트에서도 막힌다", async () => {
  const { readFile } = await import("node:fs/promises"), { toPlay } = await import("../src/build-site.mjs"), { unseal } = await import("../site/seal.js");
  const p = JSON.parse(await readFile(new URL("../data/approved/sample-2026-12-20.json", import.meta.url), "utf8")).puzzles[0], real = unseal(toPlay(p, true).sealed, p.n).names;
  for (const h of ["고래등짬뽕", "바다부엌에서 만든 거", "고래짬뽕", "Goraedeung", "불고래"]) assert.notEqual(hintProblem(h, real), "", h);
  assert.equal(hintProblem("비 오는 날 네가 끓여 준 그거", real), "");
});
test("낱자 · 첫소리 · 닮은 글자 · 덧표시 · 끼운 숫자로도 뚫리지 않고, 멀쩡한 귀띔은 막지 않는다", () => {
  const all = [...names, "고래등", "별"];
  for (const h of ["ㄱㅗㄹㅐㄷㅡㅇㅉㅏㅁㅃㅗㅇ", "고1래2등3짬4뽕", "G\u043eraedeung", "g\u00f3raedeung", "답은 학이야", "ㄱㄹㄷㅉㅃ", "고 래 등", "고래등이지"]) assert.match(hintProblem(h, all), /이름/, h);
  for (const h of ["고래 등에 탄 기분", "별나게 매운 것", "ㅋㅋㅋ 그날 기억나?", "ㅎㅇ 나야", "학교 가던 길"]) assert.equal(hintProblem(h, all), "", h);
});
test("메신저에서 끝이 잘린 주소는 잘렸다고 알린다", () => {
  const u = pack({ first: 1, hint: "너랑 먹던 그날 저녁" }); for (let k = 1; k < 12; k++) assert.equal(unpack("#" + u.slice(0, -k), ctx).broken, true, k);
});

test("세 글자 정답도 끼워 쓰거나 붙여 써서 뚫리지 않고, 웃음소리와 비슷한 낱말은 막지 않는다", () => {
  const all = ["솜사탕", "Moonlit", "은비늘숲길", "나라", "Go", "하하"];
  for (const h of ["솜1사2탕", "솜 사탕", "맛있는솜사탕", "답은솜사탕", "ㅅ1ㅅ2ㅌ", "은ㅋ비ㅋ늘ㅋ숲ㅋ길", "m0onlit", "moonl1t", "나라야", "go!"]) assert.match(hintProblem(h, all), /이름/, h);
  for (const h of ["ㅎㅎ 그날", "우리나라 어디쯤", "goose 처럼", "사탕 말고", "솜이불"]) assert.equal(hintProblem(h, all), "", h);
});

test("독립 검수 : 두 글자 정답, 긴 이름의 앞부분, 괄호가 붙은 이름, 끝말을 붙인 이름을 막고 멀쩡한 글은 남긴다", () => {
  const no = (list, ns) => { for (const h of list) assert.match(hintProblem(h, ns), /이름/, h); }, yes = (list, ns) => { for (const h of list) assert.equal(hintProblem(h, ns), "", h); };
  no(["정답은 담비임", "담비요", "담비인데 모르겠어?", "답담비", "그 담비블록", "담비였어"], ["담비", "DAMBI"]); no(["노주요", "노주임"], ["노래주머니", "노주"]);
  no(["새 라면", "새라 면", "새/라면", "새.라면 먹던 날"], ["새라면 (들녘)", "들녘", "새라면"]);
  no(["달무리산이야", "달무리산 그거", "ㄷㅁㄹㅅ"], ["달무리산국립공원"]); no(["바람 하면 떠오르는 그거", "바람이지"], ["바람의 전설 새벽의 숨결"]); no(["도깨비 그거야", "ㄷㄲㅂ"], ["도깨비시장"]); no(["노래주머 그거야"], ["노래주머니"]);
  yes(["비 오는 날 네가 끓여 준 그거", "고래 등에 탄 기분", "고래 말고 다른 것", "ㅋㅋㅋ 그날 기억나?"], ["고래등짬뽕", "고래등", "바다부엌"]); yes(["우리 집 앞에서 보던 것", "작년 여름에 산 것"], ["달무리산국립공원"]);
  assert.ok(hintProblem("들녘에서 만든 거", ["새라면", "들녘"]).includes("들녘")); // 무엇에 걸렸는지 알려 준다
});
test("보이지 않는 채움 글자만 적은 귀띔은 빈 귀띔이다", () => { for (const c of ["\u3164", "\u115f", "\u2800", "\uffa0"]) assert.equal(cleanHint(c), "", c.codePointAt(0).toString(16)); });
