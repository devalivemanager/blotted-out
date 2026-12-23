// 「AI들이 이 이름에 함께 붙인 말」 : 이름을 이야기하는 문장에서, 세 곳 이상의 답변에 나온 낱말만 고른다.
// 형태소 분석기를 쓰지 않으므로 욕심내지 않는다. 덜 뽑히더라도 틀리게 붙지 않는 쪽을 고르고, 남은 것은 사람이 확인 목록에서 거른다.
import { toSentences, stands, heads, topical } from "./clue.mjs";
import { maskPair, norm } from "./mask.mjs";

export const MIN_AIS = 3, MAX_WORDS = 3, MAX_QUOTE = 90;
// 이름씨 뒤의 조사. 겹조사까지 한 덩이로 한 번만 뗀다(두 번 떼면 「떡볶이는」이 「떡볶」이 된다)
const TAIL = /^(.{2,}?)(에서는|에서도|에서의|에게는|에게도|으로는|으로도|으로만|까지는|까지도|부터는|보다는|보다도|에는|에도|로는|로도|로만|과는|과도|와는|와도|이라는|이라서|이라면|이지만|입니다|이에요|예요|이라고|이라|이며|이고|이나|이다|에서|에게|으로|부터|까지|보다|처럼|마다|은|는|이|가|을|를|과|와|도|만|의|에|로)$/;
const LOOSE = /^(?:은|는|도|만)$/; // 풀이말에도 붙어 이름씨라는 자취가 못 되는 것
const last = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28;
// 받침이 맞아야 조사다 : 「와이파이」의 끝 「이」는 앞에 받침이 없으니 조사가 아니다
const fits = (stem, j) => (/^(?:은|이|을|과|으로|이라|이며|이고|이나|이다|이지|입니|이에)/.test(j) ? last(stem) > 0 && !(j.startsWith("으로") && last(stem) === 8) : /^(?:는|가|를|와|예요)/.test(j) ? last(stem) === 0 : /^로/.test(j) ? last(stem) === 0 || last(stem) === 8 : true);
const HADA = /^(.+?)(?:하다|하고|하며|하면|하지만|하지|하게|하는|하여|하니|합니다|해서|해요|했습니다|하고요|한데|한|해)$/;
// 모양이 바뀌는 그림씨만 손으로 적는다. 「쉬움」처럼 이름씨로 바뀐 꼴도 같은 말이다
const IRREGULAR = [["맵다", /^(?:맵[고지다습게]|매운|매워|매움)/], ["쉽다", /^(?:쉽[고지다습게]|쉬운|쉬워|쉬움)/], ["어렵다", /^(?:어렵[고지다습게]|어려운|어려워|어려움)/], ["가볍다", /^(?:가볍[고지다습게]|가벼운|가벼워|가벼움)/], ["무겁다", /^(?:무겁[고지다습게]|무거운|무거워|무거움)/], ["부드럽다", /^(?:부드럽|부드러[운워움])/], ["귀엽다", /^(?:귀엽|귀여[운워움])/], ["아름답다", /^(?:아름답|아름다[운워움])/], ["즐겁다", /^(?:즐겁|즐거[운워움])/], ["가깝다", /^(?:가깝|가까[운워움])/], ["차갑다", /^(?:차갑|차가[운워움])/], ["뜨겁다", /^(?:뜨겁|뜨거[운워움])/], ["두껍다", /^(?:두껍|두꺼[운워움])/], ["넓다", /^넓[고지다습은어게음]/], ["좁다", /^좁[고지다습은아게음]/], ["높다", /^높[고지다습은아게음]/], ["낮다", /^낮[고지다습은아게음]/], ["붉다", /^붉[고지다습은어게음]/], ["맑다", /^맑[고지다습은아게음]/], ["깊다", /^깊[고지다습은어게음]/], ["얇다", /^얇[고지다습은아게음]/], ["빠르다", /^(?:빠르[고지다게]|빠른|빠름|빠릅|빨라)/], ["느리다", /^(?:느리[고지다게]|느린|느림|느립|느려)/], ["진하다", /^진(?:하[고며지게]|한$|함$|해|합)/], ["편하다", /^편(?:하[고며지게]|한$|함$|해|합)/], ["재미있다", /^재미있/]];
const NO = /약[하한해]|낮[은고아]|부담스|싫|꺼리|어려워하|지친|걱정|기\s?쉬[운워움우]|기\s?쉽|불가|안\s?[되돼됩]|빠[져졌진]|부족|금[지합하]|미지원|제로|힘[들듭든]|없|않|못|아니|아닌|덜|빼|뺀|말고|대신|제외|적[고은다습어]|무첨가|금지|피[한하해]|배제|제거|최소|프리$|줄[인이였여]|삼가|대체|[↓▼]|\([xX×]\)/;
// 쉼표만으로는 끊지 않는다 : 「설탕과 소금, 향료를 넣지 않았습니다」는 셋 다 넣지 않은 것이다
const BREAK = /(?:[.;!?…]|(?:고|며|지만|는데|은데|ㄴ데|으나|면서|니까|아서|어서|해서|려면|으면|라면),?)$/;
const GI = /^(?:고기|물고기|향기|크기|분위기|용기|경기|이야기|줄기|딸기|굵기|밝기|세기|온기|습기|열기|연기)$/;

// 말마디 하나에서 낱말 후보를 뽑는다 : { base 보일 꼴, seen 글 속의 꼴, josa 뗀 조사 }
export function stems(token, hada = []) {
  const w = token.replace(/^[^가-힣]+|[^가-힣]+$/g, "");
  if (!/^[가-힣]{2,}$/.test(w)) return [];
  for (const [base, re] of IRREGULAR) if (re.test(w)) return [{ base, seen: w, josa: "다" }];
  const h = HADA.exec(w); if (h) { if (hada.includes(h[1])) return [{ base: `${h[1]}하다`, seen: w, josa: "다" }]; if (!/(?:한|해)$/.test(w) && h[1].length > 1) return []; }
  const out = [{ base: w, seen: w, josa: "" }], t = TAIL.exec(w);
  if (t && fits(t[1], t[2])) out.push({ base: t[1], seen: t[1], josa: t[2] });
  return out.filter((x) => !/기$/.test(x.base) || GI.test(x.base));
}

const ASIDE = /(?:팁|[Tt]ip|TIP|참고|주의|비교|정리|마무리|총평|결론|[는은] ?법|방법)/;
// 이어지는 문장이 새 이야깃거리를 세우는가 : 「반면 ○○은」 「○○도」 「~하시려면」. 헷갈리면 그렇다고 본다
const turns = (t) => { const w = t.split(/\s+/).slice(0, 3); return /^(?:반면|대신|또|한편|다만|만약|그리고|하지만|그런데|참고|이외|그 외|비슷|(?:두|세|네|다섯|모든|위) (?:제품|브랜드|곳|게임|가지)(?:들|를|은|는|이|가)? ?모두|둘 다|셋 다|모두(?=\s)|어느 (?:쪽|것)이든)/.test(t) || w.some((x) => (/[은는도]$/.test(x) && x.length >= 3) || /면,?$/.test(x)) || (/[이가을를]$/.test(w[0]) && w[0].length >= 5); };
// 그 이름을 이야기하는 문장만 모은다 : 이름이 든 문장, 같은 줄에서 이어지되 새 이야깃거리를 세우지 않는 문장, 이름을 머리말로 단 줄
// 같은 글이 두 이름 아래에 똑같이 적히기도 하므로 글이 아니라 자리(문장 객체)로 돌려준다. ❌ 가 든 줄(off)도 그 이름의 자리이지만 낱말을 뽑는 데는 쓰지 않는다
function aboutUnits(units, names, others, rel = []) {
  const out = [], dead = new Set(); let line = -1, on = false, rival = -1;
  for (const s of units) {
    const ink = (t) => new Set(maskPair(t, { answer: names, rel, other: others }).parts.map((p) => p.ink)), here = ink(s.text), head = ink(s.under), tag = ink(s.label);
    if (s.line !== line) { on = false; line = s.line; }
    if ((tag.has("other") && !tag.has("answer")) || (head.has("other") && !head.has("answer"))) { on = false; continue; } // 다른 이름의 머리말 아래 글은 그 이름의 이야기다
    if (here.has("other") && stands(s.text, others, names) >= 0) rival = s.line; // 이 줄은 다른 이름이 이야기를 시작했다
    if (rival === s.line && !here.has("other") && here.has("answer") && !s.li && !s.row && !topical(s.text, names, others)) { on = false; continue; }
    if (here.has("other")) { on = false; if (stands(s.text, others, names) >= 0) dead.add(s.block); continue; } // 다른 이름이 제 이야기로 나온 뒤로는 그 머리말 아래를 믿지 않는다. 「맥포머스와 비슷한 가격대」는 견준 것뿐이다
    if (/보다|(?<![가-힣])달리(?![가-힣])|반해|반면|의 경우|두 번째|세 번째|시중의?|다른 (?:제품|곳|것|브랜드|게임|앱|과자)/.test(s.text) || (here.has("answer") && stands(s.text, names, others) < 0)) { on = false; continue; } // 견주는 문장은 누구 이야기인지 가르기 어렵다
    if (ASIDE.test(s.text.split(/\s+/).slice(0, 3).join(" ").split(/[:：]/)[0]) && !here.has("answer")) { on = false; dead.add(s.block); continue; }
    const owns = (set, t) => set.has("answer") && !set.has("other") && !NO.test(t) && !/비교|보다|외에|비슷/.test(t) && !ASIDE.test(t) && heads(t, names, others), under = owns(head, s.under) && !dead.has(s.block); // 「○○ 대신 고를 만한 제품」은 그 이름의 머리말이 아니다
    if (here.has("answer") || owns(tag, s.label)) { on = true; out.push(s); }
    else if ((under || on) && !turns(s.text)) out.push(s); else { on = false; if (under && /[은는도]$/.test(s.text.split(/\s/)[0])) dead.add(s.block); }
  }
  return out;
}
const unitsOf = (md, names, others) => toSentences(md, [...names, ...others]);
export const aboutLines = (md, names, others, rel = []) => aboutUnits(unitsOf(md, names, others), names, others, rel).filter((s) => !s.off).map(({ text, con, grid }) => ({ text, con, grid })); // con : 「단점」 아래 줄 · grid : 표의 한 줄이면 칸마다 { text, head 머리글 }
export const aboutName = (md, names, others, rel = []) => aboutUnits(unitsOf(md, names, others), names, others, rel).filter((s) => !s.off).map((s) => s.text);

const cut = (text, at, len) => {
  if (text.length <= MAX_QUOTE) return [text.slice(0, at), text.slice(at, at + len), text.slice(at + len)];
  let a = Math.max(0, at - 40), b = Math.min(text.length, a + MAX_QUOTE);
  if (a) a = text.indexOf(" ", a) + 1 || a; if (a > at) a = at;
  if (b < text.length) b = Math.max(text.lastIndexOf(" ", b), at + len);
  return [(a ? "…" : "") + text.slice(a, at), text.slice(at, at + len), text.slice(at + len, b) + (b < text.length ? "…" : "")];
};

// 문장을 말마디로 나누고, 마디(쉼표 · 이음씨 끝)마다 부정하는 말이 있으면 그 마디를 통째로 뺀다
function tokens(src, names, others, rel) {
  const { parts, inks } = maskPair(src, { answer: names, rel, other: others }), hidden = []; let at = 0, k = 0;
  for (const p of parts) { if (p.ink) { const i = src.indexOf(inks[k], at); hidden.push([i, i + inks[k].length]); at = i + inks[k++].length; } else at += p.t.length; }
  const out = []; let clause = [];
  const close = () => { if (!clause.some((t) => NO.test(t.text) || /^안$/.test(t.text))) out.push(...clause); clause = []; };
  for (const m of src.matchAll(/\S+/g)) { clause.push({ text: m[0], at: m.index }); if (BREAK.test(m[0])) close(); }
  close();
  return out.filter((t) => !hidden.some(([a, b]) => t.at < b && t.at + t.text.length > a));
}

// 이름 하나를 두고 한 말 모두 : 낱말 → 말한 AI 와 그 문장. sure 는 이름씨라는 자취가 있는지
function gather(answers, { names, others = [], rel = [], question = "", stop = [], drop = [], hada = [] }) {
  const no = new Set([...stop, ...drop]), pick = (t) => stems(t, hada), asked = new Set(question.split(/\s+/).flatMap((t) => pick(t).map((x) => x.base))), own = [...names, ...rel].map(norm), flatQ = norm(question);
  const banned = (b) => { const root = b.replace(/(?:하|있)?다$/, ""); return no.has(b) || no.has(root) || asked.has(b) || flatQ.includes(norm(root)) || [...asked].some((q) => q.length >= 2 && b.startsWith(q)) || own.some((n) => n.includes(norm(root))); };
  const found = new Map(), seen = new Map();
  for (const { ai, text } of answers) for (const s of aboutName(text, names, others, rel)) {
    const src = s.normalize("NFKC");
    for (const t of tokens(src, names, others, rel)) {
      const raw = t.text.replace(/^[^가-힣]+|[^가-힣]+$/g, ""); if (no.has(raw)) continue;
      for (const { base, seen: form, josa } of pick(t.text)) {
        seen.set(base, (seen.get(base) ?? new Set()).add(josa));
        if (banned(base)) continue;
        const by = found.get(base) ?? new Map(); found.set(base, by);
        if (!by.has(ai)) by.set(ai, cut(src, t.at + t.text.indexOf(form), form.length));
      }
    }
  }
  // 이름씨라는 자취 : 「은 · 는 · 도 · 만」이 아닌 조사가 한 번은 붙었고, 「이」만 붙었다면 다른 꼴로도 한 번은 나왔어야 한다(「떡볶이」를 「떡볶 + 이」로 읽지 않게)
  const sure = (b) => { const j = [...(seen.get(b) ?? [])], good = j.filter((x) => x && !LOOSE.test(x)); return good.length > 0 && (good.some((x) => x !== "이") || j.length > 1) && ![...(seen.get(`${b}이`) ?? [])].some((x) => x); };
  return { found, sure };
}
const alike = (a, b) => a.includes(b) || b.includes(a); // 「국물」과 「국물맛」을 둘 다 세지 않는다
function top({ found, sure }) {
  const good = [...found].filter(([b, by]) => by.size >= MIN_AIS && sure(b)).sort((a, b) => b[1].size - a[1].size || b[0].length - a[0].length || a[0].localeCompare(b[0], "ko")), out = [];
  for (const [w, by] of good) if (out.length < MAX_WORDS && !out.some((o) => alike(o.w, w))) out.push({ w, by: [...by].map(([ai, s]) => ({ ai, s })) });
  return out;
}
// pick : 조사가 붙은 적이 없어 저절로는 못 고르지만(「레이싱 게임」의 레이싱) 사람이 확인 목록을 읽고 넣기로 한 말
export function commonWords(answers, o) {
  const g = gather(answers, o), picked = (o.pick ?? []).filter((w) => g.found.get(w)?.size >= MIN_AIS).map((w) => ({ w, by: [...g.found.get(w)].map(([ai, s]) => ({ ai, s })) }));
  return [...picked, ...top(g).filter((x) => !picked.some((y) => alike(x.w, y.w)))].slice(0, MAX_WORDS);
}
// 네 곳 이상이 썼지만 이름씨인지 알 수 없어 빼 둔 말. 확인 목록에 올려 사람이 고른다
export function maybeWords(answers, o) { const g = gather(answers, o); return [...g.found].filter(([w, by]) => by.size >= 4 && !g.sure(w)).map(([w, by]) => ({ w, n: by.size })).slice(0, 6); }

// 그 이름 이야기가 아닌 자리의 글 모두(다른 이름 이야기, 머리말, 맺음말). 우리가 덜 뽑는 도구라서, 못 뽑은 것을 「없다」로 읽지 않도록 넉넉히 모은다
function elsewhere(answers, { names, rel, others }) {
  return answers.flatMap(({ text }) => { const all = unitsOf(text, names, others), mine = new Set(aboutUnits(all, names, others, rel)); return all.flatMap((s) => [mine.has(s) ? "" : s.text, s.label, s.under]).filter(Boolean); });
}
const rootOf = (w) => w.replace(/(?:하|있)?다$/, "");
// 그 말로 볼 수 있는 모든 꼴. 빈칸과 기호를 뗀 글에서 찾는다 : 「오픈월드」와 「오픈 월드」, 「쉽다」와 「쉬움 · 쉬운」, 「초콜릿」과 「초콜렛」. 헷갈리면 같은 말로 본다
const drop = (c, k) => String.fromCharCode(c.charCodeAt(0) - k), same = (c) => { const a = 0xac00 + Math.floor((c.charCodeAt(0) - 0xac00) / 588) * 588; return `[${String.fromCharCode(a)}-${String.fromCharCode(a + 587)}]`; };
export function shapes(w) {
  const r = /하다$/.test(w) || IRREGULAR.some(([x]) => x === w) ? rootOf(w) : w, pre = r.slice(0, -1), c = r.slice(-1), out = [r]; // 「바다」는 그림씨가 아니다
  if (w === r) { if (r.length > 2) out.push(...[...r].map((x, i) => r.slice(0, i) + same(x) + r.slice(i + 1))); } // 첫소리가 같고 한 글자만 다른 말은 같은 말의 다른 표기일 수 있다
  else if (last(r) === 17) out.push(`${pre}${drop(c, 17)}(?:[운워웠움]|우[니면므])`, ...(w === "맵다" ? ["매콤"] : []));
  else if (w === "빠르다") out.push("빠[른름릅]", "빨[라랐리]"); else if (w === "느리다") out.push("느[린림립려렸]"); else if (w === "재미있다") out.push("재밌");
  else if (r.length === 1 && /하다$/.test(w)) out.splice(0, 1, `${r}[하한해함합했히]`, ...(r === "편" ? ["편안"] : []));
  return new RegExp(out.join("|"), "g");
}
const count = (text, re) => (norm(text).match(re) ?? []).length;

// 정답에 세 곳 이상이 붙인 말마다, 같은 질문의 답변 여섯 편에서 그 말이 다른 이름 이야기에도 나왔는지 본다.
// answers 는 [{ ai, text, says: [그 답변에 나온 이름] }], names[0] 이 정답, groups 는 다른 이름 [{ name, terms: [부르는 말] }].
// also : 다른 이름과 그 문장. only : 여섯 답변 어디에도 이 이름 이야기 밖에서는 그 글자가 안 나옴. 둘 다 아니면 아무 말도 하지 않는다
export function wordsByName(answers, { names, rel = [], groups = [], ...conf }) {
  const others = groups.flatMap((g) => g.terms), common = commonWords(answers.filter((a) => a.says.includes(names[0])), { names, rel, others, ...conf });
  if (!common.length) return common;
  const rest = groups.map((g) => [g.name, gather(answers.filter((a) => a.says.includes(g.name)), { names: g.terms, others: [...names, ...others.filter((x) => !g.terms.includes(x))], rel, ...conf }).found]);
  const mine = answers.flatMap(({ text }) => aboutUnits(unitsOf(text, names, others), names, others, rel).map((s) => s.text));
  for (const c of common) {
    c.also = rest.flatMap(([name, found]) => { return found.get(c.w)?.size ? [{ name, ai: [...found.get(c.w)][0][0], s: [...found.get(c.w)][0][1] }] : []; }).slice(0, 3);
    // 여섯 답변의 글 전체에서 센 자리와 이 이름 이야기에서 센 자리가 같아야 「에만」이다. 문장으로 나누며 버린 글(각주, 머리말, ❌ 줄)까지 센다
    const re = shapes(c.w), sum = (list) => list.reduce((n, t) => n + count(t, re), 0);
    c.only = !c.also.length && sum(answers.map((a) => a.text)) === sum(mine);
  }
  return common;
}

// 그 문장에만 있고 다른 이름 이야기에는 없는 낱말의 수. 많을수록 답이 빨리 드러나므로 뒤에 편다
export function tellTale(text, answers, { names, rel = [], others = [], stop = [], hada = [] }) {
  const away = elsewhere(answers, { names, rel, others }).join(" "), no = new Set(stop), own = new Set();
  for (const t of text.split(/\s+/)) for (const { base, josa } of stems(t, hada)) if (josa && !no.has(base) && !no.has(rootOf(base)) && !away.includes(rootOf(base))) own.add(base);
  return own.size;
}
