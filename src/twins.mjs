#!/usr/bin/env node
// 이름만 다르고 말은 거의 같은 두 문장을 찾는다 : npm run twins → 확인 목록, npm run twins -- 1,3,5 → 고른 짝을 사이트에 싣는다.
// 새로 읽지 않고, 그 주 문제를 만들며 받아 둔 답변(data/raw/<주>)만 쓴다. 글자 묶음이 겹치는 비율로 재고, 뜻이 뒤집힌 짝(부정, 반대말, 다른 숫자)은 뺀다.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { toSentences, ours, stands } from "./clue.mjs";
import { maskPair, norm, variants, crumbs, visible, sameName, mentions } from "./mask.mjs";
import { inPanel } from "./select.mjs";
import { listDir } from "./genrank.mjs";

export const RULE = { letters: 16, max: 110, near: 0.6 }; // 가린 뒤 남은 한글 열여섯 자 넘는 문장끼리, 이어진 두 글자 묶음이 열에 여섯 넘게 겹치면 같은 말로 센다
const grams = (s) => { const t = s.replace(/[^가-힣0-9]/g, ""); return new Set([...t].slice(1).map((x, i) => t[i] + x)); };

// 글자는 겹쳐도 뜻이 다른 짝을 가른다. 헷갈리면 다르다고 본다(덜 세는 쪽이 낫다)
// 1. 무엇을 아니라고 했나 : 「완만하지 않아」의 완만, 「쓸 수 없고」의 수
const denied = (t) => [...t.matchAll(/([가-힣]+?)(?:하지|지|이|가|은|는|을|를|도|에|로)?\s?(않|없|못|아니|아닌|말고)|(?<![가-힣])(안)\s([가-힣]{2})/g)].map((m) => (m[1] ?? m[4]).slice(-2) + (m[2] ?? m[3])).sort().join();
// 2. 숫자와 세는 말
const numbers = (t) => [...t.matchAll(/\d+(?:[.,]\d+)*|(?<![가-힣])(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무|첫)(?=\s?(?:번|째|명|살|달|시간|가지|곳|배|판|개|장|줄|주|돌|해|사람))/g)].map((m) => m[0].replace(/,/g, "")).sort().join();
// 3. 한쪽에는 이 말이, 다른 쪽에는 저 말이 있으면 반대말이다
const POLES = [
  ["(?<![가-힣])많", "(?<![가-힣])적[은고다어습]"], ["(?<![가-힣])(?:크[고다며게지]|큰|커(?=[서다요졌지]|\\s|$))", "(?<![가-힣])작[은고다아게지습]"], ["높", "낮[은고다아게습추]"],
  ["(?<![가-힣])(?:길[고다어게]|긴)", "짧"], ["쉽|쉬[운워움웠]|간단|간편|수월", "어렵|어려|까다|복잡|힘[들든듭]"],
  ["좋|훌륭|뛰어|편[하한해]|알맞|어울[리려]|(?<!부)적합", "나쁘|나쁜|나빠|힘[들든듭]|불편|아쉽|아쉬|부적[합절]|곤란|어렵|어려"], ["가볍|가벼", "무겁|무거|묵직"], ["빠르|빠른|빨[라리]|빠릅", "느리|느린|느려|천천"],
  ["두껍|두꺼|도톰", "얇"], ["넓|널찍", "좁"], ["깊", "얕"], ["강[하한해렬]|(?<![가-힣])(?:센|세[고다])", "약[하한해]|순[하한해]"], ["진[하한해]|걸쭉", "연[하한해]|옅|맑|담백"],
  ["맵|매[운워콤]|얼큰|칼칼", "순[하한해]|담백|달콤"], ["뜨겁|뜨거|따뜻|따끈", "차갑|차가|시원"], ["비싸|비싼|비쌉|높은 가격", "저렴|(?<!비)싸[고다서]|(?<!비)싼|부담 없"], ["밝", "어둡|어두"],
  ["완만|평탄|(?<!불)편[하한]", "가파|가팔|험[하한해난]"], ["(?<!불)가능", "불가"], ["충분|넉넉|풍부|푸짐", "부족|모자라|빈약"], ["조용|한적|고요|차분", "시끄|북적|붐[비빕벼]|번잡|활발"],
  ["부드럽|부드러|말랑|폭신", "딱딱|단단|거칠|거친|질기|질긴"], ["(?<![가-힣])늘[어고리려]|증가", "(?<![가-힣])줄[어고이여]|감소"], ["(?<![가-힣])더\\s", "(?<![가-힣])덜\\s"], ["유료", "무료"],
  ["실내", "실외|야외|바깥"], ["어른|성인|어르신", "아이|어린이|유아|아기"], ["여름", "겨울"], ["봄", "가을"], ["아침|오전", "저녁|오후|밤"], ["초보|입문|처음", "고수|숙련|중급|상급"],
  ["추천[하한할드]|권[하합해할]", "비추|말리|피하"], ["혼자|싱글", "여럿|함께|다 같이|멀티"], ["소형", "대형"], ["초급", "상급|고급|중급"], ["경쟁|대결", "협력|협동"], ["이상|부터", "이하|미만|까지"], ["왕복", "편도"], ["장점", "단점"], ["일출|해돋이", "일몰|해넘이|노을"], ["도심", "외곽|교외"], ["튼튼", "약[하한해]"], ["가끔|이따금|드물", "자주|늘 |항상|수시로"], ["조금|약간|살짝|다소", "상당히|꽤|매우|아주|무척|몹시"], ["평일", "주말|휴일"], ["국산|국내산", "수입|외국산"], ["초반|처음", "막판|후반|마지막"], ["하루", "일주일|이틀|사흘|한 달"], ["동쪽", "서쪽"], ["지원[함하]|포함|가능", "미지원|미포함|불포함|불가"],
].map((x) => x.map((r) => new RegExp(r)));
// 까닭은 같은데 방향이 다른 것을 가른다(「단풍이 곱다」와 「단풍은 적은 편」). 한쪽에만 낮추는 말이 있으면 다르다고 본다. 숫자는 보지 않는다
const LOW = [/않|없|못|안 ?[되돼됩됨된]|불가|미지원|미포함|불포함/, /어렵|어려|힘[든들듭]/, /적[은다습어게]|덜(?![가-힣])|부족|아쉬|아쉽|떨어[지집진졌]|버겁|벅[차찹]|멈[추춥췄]|헛[돌돕]/, /느리|느려/, /약[한하해]/, /불편/, /비추|주의|단점|피하는/, /막[혀히]|가려[지집]|비켜|걸[리립려림]/, /따로 (?:사|구매)/, /는지/];
const low = (t) => { const s = t.replace(/((?:\d|[한두세네])\s?(?:분|시간|[일주달년]|개월)[^,.]{0,8}?)걸[리립려림]\S*/g, "$1").replace(/(?:어렵|힘들)지 않\S*/g, "쉽게"); return LOW.map((re) => (re.test(s) ? 1 : 0)).join(""); }; // 「두 시간 남짓 걸립니다」는 막힌 것이 아니고 「어렵지 않게」는 쉽다는 말이다. // 어떤 낮추는 말이 들었는가. 「약한 분께 추천」과 「약한 분께 비추천」처럼 한 가지가 같아도 다른 것이 다르면 다른 말이다
export const turned = (a, b) => denied(a) !== denied(b) || low(a) !== low(b);
export const clash = (a, b) => numbers(a) !== numbers(b) || opposed(a, b);
export const opposed = (a, b) => denied(a) !== denied(b) || POLES.some(([p, q]) => (p.test(a) && !q.test(a) && q.test(b) && !p.test(b)) || (q.test(a) && !p.test(a) && p.test(b) && !q.test(b)));

// 이름 하나만 두고 한 문장 모두. 이름은 가린다. 다른 이름의 머리말 아래 글이나 견줌의 잣대로만 나온 이름은 그 이름의 문장이 아니다. alias 는 이름마다 알고 있는 별명
export function sentences(results, alias = {}) {
  const out = [], seen = new Set();
  for (const r of results) {
    const model = Object.fromEntries((r.models ?? []).map((m) => [m.model_id, m.name])), names = [...new Map(r.responses.flatMap((x) => x.entities ?? []).map((e) => [norm(e.name), e])).values()];
    const terms = new Map(names.map((e) => [e.name, variants(e.name)]));
    for (const x of r.responses) if (x.status === "ok" && inPanel(r, x)) { const units = toSentences(x.response_text, [...terms.values()].flat()); for (const e of names) {
      const mine = terms.get(e.name); if (!mentions(x.response_text, mine)) continue;
      const rest = [...terms].filter(([n]) => n !== e.name).flatMap(([, t]) => t).filter((t) => !mine.some((m) => norm(m) === norm(t)));
      for (const u of ours(units, mine, rest)) {
        const { parts, inks } = maskPair(u.text, { answer: mine, other: rest });
        if (!parts.some((p) => p.ink === "answer") || parts.some((p) => p.ink === "other") || crumbs(parts, mine).hard.length || u.text.length > RULE.max || stands(u.text, mine, rest) < 0) continue;
        const left = visible(parts), id = `${norm(e.name)}|${left}`; if (left.replace(/[^가-힣]/g, "").length < RULE.letters || seen.has(id)) continue;
        seen.add(id); out.push({ name: e.name, slug: e.slug, ai: model[x.model_id] ?? x.model_id, q: r.question.slug, question: r.question.text, parts, inks, grams: grams(left), left, aka: [e.name, ...(alias[e.name] ?? [])] });
      }
    } }
  }
  return out;
}

// 다른 이름을 두고 쓴 문장 가운데 거의 같은 것을 찾는다. total 문장 수, twins 그런 짝이 하나라도 있는 문장 수, pairs 보일 만한 짝
export function findTwins(list, { near = RULE.near, show = 24 } = {}) {
  const at = new Map(), pairs = [], has = new Set(), known = new Map();
  // 한 이름이 다른 이름에 들어 있거나 같은 이름의 다른 표기(별명, 영문)면 다른 이름이 아니다
  const kin = (s, o) => { const k = `${s.name}|${o.name}`; if (!known.has(k)) known.set(k, s.aka.some((x) => o.aka.some((y) => { const a = norm(x), b = norm(y); return a.includes(b) || b.includes(a) || sameName(x, y); }))); return known.get(k); };
  list.forEach((s, i) => {
    const hits = new Map(); for (const g of s.grams) for (const j of at.get(g) ?? []) hits.set(j, (hits.get(j) ?? 0) + 1);
    for (const [j, n] of hits) {
      const o = list[j], same = n / Math.max(s.grams.size, o.grams.size);
      if (same <= near || kin(s, o) || clash(s.left, o.left)) continue;
      has.add(i); has.add(j); pairs.push({ a: o, b: s, same });
    }
    for (const g of s.grams) { if (!at.has(g)) at.set(g, []); at.get(g).push(i); }
  });
  // 길고 많이 겹치는 짝부터, 이름마다 한 번만
  const used = new Set(), best = pairs.sort((x, y) => y.same * Math.min(y.a.grams.size, 40) - x.same * Math.min(x.a.grams.size, 40)).filter((p) => ![p.a.name, p.b.name].some((n) => used.has(n)) && (used.add(p.a.name), used.add(p.b.name))).slice(0, show);
  return { total: list.length, twins: has.size, pairs: best };
}

const slim = ({ grams: _, left: __, aka: ___, ...s }) => s;
async function main() {
  const pick = process.argv.slice(2).find((a) => /^\d+(,\d+)*$/.test(a)), sample = process.argv.includes("--sample");
  const week = sample ? "2026-12-20" : (await listDir("data/raw")).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().at(-1), name = `${sample ? "sample-" : ""}${week}`;
  if (!week) throw new Error("받아 둔 답변이 없습니다. npm run week 를 먼저 돌리세요");
  if (pick) {
    const w = JSON.parse(await readFile(`data/work/${name}-twins.json`, "utf8")), pairs = pick.split(",").map((n) => w.pairs[n - 1]).filter(Boolean);
    await mkdir("data/twins", { recursive: true }); await writeFile(`data/twins/${name}.json`, JSON.stringify({ ...w, pairs }, null, 1)); return console.log(`짝 ${pairs.length}개 → data/twins/${name}.json`);
  }
  const read = async (f) => { try { return JSON.parse(await readFile(f, "utf8")); } catch (e) { console.error(`⚠ ${f} 은 읽지 못해 빼고 셉니다(${e.message})`); return {}; } }; // 쓰다 만 파일에 멈추지는 않되, 화면에 적을 문장 수가 말없이 줄지 않게 알린다
  const files = sample ? [await read("data/sample/sample.json")] : await Promise.all((await readdir(`data/raw/${week}`)).map((f) => read(`data/raw/${week}/${f}`))), results = [...new Map(files.flatMap((x) => x.results ?? []).filter((r) => r.responses && r.week_start === week).map((r) => [r.question.slug, r])).values()];
  const alias = Object.fromEntries(files.flatMap((x) => (x.entity ? [x.entity] : [])).map((e) => [e.name, e.aliases ?? []])); // 정답을 찾으며 받아 둔 별명
  const { total, twins, pairs } = findTwins(sentences(results, alias)), line = (s) => `${s.ai} · **${s.name}** · ${visible(s.parts)} · https://www.genrank.com/ko-kr/q/${s.q}`;
  await mkdir("data/work", { recursive: true });
  await writeFile(`data/work/${name}-twins.json`, JSON.stringify({ week, sample, questions: results.length, total, twins, rule: RULE, pairs: pairs.map((p) => ({ same: Math.round(p.same * 100) / 100, a: slim(p.a), b: slim(p.b) })) }, null, 1));
  await writeFile(`data/work/${name}-쌍둥이문장.md`, `# 이름만 다른 두 문장 — ${week} 주\n\n질문 ${results.length}개의 답변에서 이름 하나를 두고 한 문장 ${total}개. 그 가운데 다른 이름을 두고 쓴 문장과 거의 같은 것 ${twins}개.\n뜻이 정말 같은 짝만 고른다 : \`npm run twins -- 1,3,5\`. 회사나 상품을 깎아내리는 것으로 읽힐 짝은 고르지 않는다.\n\n${pairs.map((p, i) => `## ${i + 1}. 겹침 ${Math.round(p.same * 100)}%\n- ${line(p.a)}\n- ${line(p.b)}\n`).join("\n")}`);
  console.log(`문장 ${total}개 가운데 짝이 있는 것 ${twins}개, 보일 만한 짝 ${pairs.length}개 → data/work/${name}-쌍둥이문장.md`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error("멈춤 : " + e.message); process.exit(1); });
