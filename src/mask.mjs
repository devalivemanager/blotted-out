// 가림 엔진 : 답변 문장에서 이름을 먹으로 가리고, 새어 나간 글자가 없는지 다시 센다.
// 결과는 글자열이 아니라 조각 배열이다. 가린 자리는 { ink } 만 남아 원래 글자와 길이가 어디에도 없다.

const HANGUL = /[가-힣]/;
const LATIN = /[A-Za-z0-9]/;
const PARTICLES = "(?:이?(?:라는|라고|라서|라면|라도|란|랑|나|든|며|고|다|지만|에요|예요|야|죠|지요|네요|네|군요)|인데|인지|인가|한테|하고|께서|입니다|였[가-힣]*|이었[가-힣]*|에서|에게|에|으로부터|으로|로|께|부터|까지|보다|처럼|마다|조차|밖에|만큼|대로|뿐|은|는|이|가|을|를|과|와|의|도|만)(?:은|는|도|만|의|이)?";

// 글자를 고른 꼴로 편다. 상표 기호(® ™)는 이름과 조사 사이를 벌려 놓으므로 먼저 뗀다(그냥 펴면 ™ 이 글자 TM 으로 남는다)
export const even = (s) => s.replace(/[®™©℠ℹ]/g, "").replace(/[\u318D\u30FB\uFF65\u2027]/g, "·").normalize("NFKC"); // 가운뎃점은 여러 글자로 적힌다. 그냥 펴면 옛글자로 바뀐다
export const norm = (s) => even(s).toLowerCase().replace(/[^0-9a-z가-힣ぁ-んァ-ヶ一-龥]/g, "");
const esc = (c) => c.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&");

// 「마그네타일 (Magna-Tiles)」 「봇리 2.0」 「○○: 부제」처럼 적힌 이름을 글에서는 여러 가지로 부른다. 부를 수 있는 꼴을 모두 돌려준다(첫째가 원래 꼴)
const KIND = /(?:영화|드라마|게임|시리즈|브랜드|앱|어플|음료|라면|과자|학교|도시|축제|행사|공원|회사|기업|제품|견종|품종)$|\d{4}년/;
export function variants(name) {
  const out = [name], add = (x) => { const t = x?.replace(/\s+/g, " ").trim(); if (t && norm(t).length >= 2 && !out.some((y) => norm(y) === norm(t))) out.push(t); };
  const m = /^([^()]*?)\s*\(([^()]*)\)\s*([^()]*)$/.exec(name);
  if (m) {
    add(`${m[1]} ${m[3]}`);
    for (const x of m[2].split(/[,/]/)) { const t = x.replace(/^\s*구\s+/, "").trim(); if (/^[A-Za-z][A-Za-z0-9 .&'’:+-]*$/.test(t) || (!/[가-힣]/.test(m[1]) && /[가-힣]/.test(t) && !KIND.test(t))) add(t); }
  }
  for (const x of [...out]) add(x.replace(/\s+(?:v?\d+(?:\.\d+)*|[IVX]{1,4})$/i, "")); // 판 번호를 뗀 꼴
  for (const x of [...out]) { const two = x.split(/\s*[:：]\s*|\s+[–—-]\s+/); if (two.length > 1 && two.every((t) => norm(t).length >= 4)) two.forEach(add); }
  return out;
}

// 같은 이름을 달리 적은 것인가 : 「마그네타일 · 마그나타일」 「맥포머스 · Magformers」. 헷갈리면 같은 이름으로 본다. 같은 물건을 다른 이름이라고 하는 것보다 낫다
const jamo = (c) => { const k = c.charCodeAt(0) - 0xac00, v = Math.floor((k % 588) / 28); return [Math.floor(k / 588), { 1: 5, 3: 7, 10: 15, 11: 15 }[v] ?? v, k % 28]; }; // 소리가 같은 ㅐ · ㅔ 따위는 한 글자로 본다
// 닿소리만 남긴 뼈대. 외래어를 옮길 때 넘나드는 소리는 한데 모으고, 있다 없다 하는 ㄹ · l · r 은 뺀다
const once = (s) => s.replace(/-/g, "").replace(/(.)\1+/g, "$1"), HEAD = "kkntt-mppss-sssktph", TAIL_SOUND = "-kkknnnt-kmp----mppttnttktpt";
const bonesKo = (s) => once([...s].map((c) => { const [l, , t] = jamo(c); return HEAD[l] + TAIL_SOUND[t]; }).join(""));
const bonesEn = (s) => once(s.replace(/^the(?=.{3})/, "").replace(/gh(?=t|$)/g, "").replace(/t?ch|sc?h|th|[jz]|c(?=[eiy])|g(?=[eiy])/g, "s").replace(/ph|[bfv]/g, "p").replace(/ng(?![aeiou])/g, "n").replace(/ck|[cgq]/g, "k").replace(/x/g, "ks").replace(/d/g, "t").replace(/(?<=.)h|[aeiouylrw]/g, ""));
export function sameName(a, b) {
  const digits = (s) => norm(s.replace(/\([^)]*\)/g, "")).replace(/\D/g, "");
  if (digits(a) && digits(b) && digits(a) !== digits(b)) return false; // 「꼬마봇 2」와 「꼬마봇 3」은 다른 물건이다
  return variants(a).some((x) => variants(b).some((y) => {
    const [p, q] = [x, y].map((t) => norm(t).replace(/\d/g, "")), ko = (t) => /^[가-힣]+$/.test(t), en = (t) => /^[a-z]+$/.test(t);
    if (norm(x) === norm(y)) return true;
    if (ko(p) && ko(q)) { // 길이가 같고 한두 글자만, 그것도 첫소리 · 홀소리 · 받침 가운데 하나만 다른 것. 첫소리가 다르면 넘나드는 소리(ㅅ · ㅈ)일 때만
      if (p.length !== q.length) return false;
      const gap = [...p].map((c, i) => [jamo(c), jamo(q[i])]).filter(([c, d]) => String(c) !== String(d));
      return gap.length <= (p.length > 5 ? 2 : p.length > 3 ? 1 : 0) && gap.every(([c, d]) => c.filter((x, i) => x !== d[i]).length === 1 && HEAD[c[0]] === HEAD[d[0]]);
    }
    const [k, e] = ko(p) && en(q) ? [p, q] : en(p) && ko(q) ? [q, p] : []; if (!k) return false;
    const s = bonesKo(k), t = bonesEn(e);
    return (s === t || `${s}s` === t) && (s.length > 2 || k.length === (e.match(/[aeiouy]+/g) ?? e).length);
  }));
}

// 글에서 그 이름을 달리 적은 낱말을 찾는다. 네 글자 넘는 우리말 이름만
export function misspelt(text, names) {
  const words = new Set(even(text).match(/[가-힣]{4,}/g) ?? []), out = new Set();
  for (const n of names.map(norm)) if (/^[가-힣]{4,}$/.test(n)) for (const w of words) { const bit = w.slice(0, n.length); if (bit.length === n.length && !names.some((x) => norm(x) === bit) && sameName(bit, n)) out.add(bit); }
  return [...out];
}

// 이름 하나를 찾는 정규식. 띄어쓰기 · 붙임표가 달라도 찾는다.
export function termPattern(term) {
  const t = even(term).trim();
  const chars = [...t].filter((c) => !/[\s\-·:_'’"“”!?.,]/.test(c));
  if (!chars.length) return null;
  const gap = "[\\s\\-·:_'’\"“”!?.,]*";
  let src = "";
  let k = 0;
  const all = [...t];
  // 네 글자 이상이면 어디서 띄어도 찾고, 짧은 이름은 원래 띄운 자리에서만 띄어도 찾는다(「사과」가 「조사 과정」에 걸리지 않게)
  const loose = chars.length >= 4;
  for (const c of all) {
    if (/[\s\-·:_'’"“”!?.,]/.test(c)) { if (k) src += (loose && /\s/.test(c) ? "의?" : "") + gap; continue; } // 「인제 자작나무숲」은 「인제의 자작나무숲」으로도 부른다
    if (k && loose) src += gap;
    src += esc(c);
    k++;
  }
  const first = chars[0], last = chars[chars.length - 1];
  // 로마자 이름은 낱말 경계에서만. 한 글자 한글 이름은 앞이 한글이 아니고 뒤가 조사이거나 끝일 때만
  let head = LATIN.test(first) ? "(?<![A-Za-z0-9])" : "";
  let tail = LATIN.test(last) ? "(?![A-Za-z0-9])" : "";
  if (chars.length <= 3 && chars.every((c) => HANGUL.test(c))) head = "(?<![가-힣])"; // 「언젠가」 속의 「젠가」
  if (chars.length === 1 && HANGUL.test(first)) { head = "(?<![가-힣])"; tail = `(?=$|[^가-힣]|${PARTICLES}(?![가-힣]))`; }
  return new RegExp(head + src + tail, "giu");
}

// 글에 그 이름이 나오는가. 주소에 든 글자는 치지 않는다
export const mentions = (text, terms) => { const t = even(text).replace(/https?:\/\/\S+/g, " "); return terms.some((x) => termPattern(x)?.test(t)); };

// 받침에 따라 모양이 바뀌는 조사(은/는, 이/가 …)는 이름 끝 글자를 알려 주므로 이름과 함께 먹으로 덮는다
const JOSA = /^(?:은|는|이|가|을|를|(?:과|와)(?:의|는|도)?|아|야|(?:이라|라)(?:고|는|서|면|도|며|야|든지|기(?:보다는?|엔|에는?|에도|도))?|(?:으로|로)(?:도|는|만|서|써|부터|의|서는|서도)?|(?:이나|나)|(?:이랑|랑)|(?:이란|란)|(?:이든|든)지?|(?:이며|며)|(?:이고|고)|(?:이자|자)|(?:이면|면)|(?:이다|다)|(?:이니까|니까)|(?:이지만|지만)|(?:이야말로|야말로)|(?:이에요|예요)|(?:이네요|네요)|(?:이죠|죠)|(?:이어서|여서)|(?:이었|였)(?:습니다|다|고|으며|지만|는데|어요|던|음)?)(?=[\s,.!?…:;)\]”"’'」』~]|$)/u;
// 이름 바로 뒤에 붙어도 이름의 일부가 아닌 말. 이 밖의 한글이 붙어 있으면(「신라면세점」 「북한산성」) 딴 낱말이므로 낱말 끝까지 덮는다
const TAIL = /^(?:에서|에게|한테|께서|께|까지|부터|보다|처럼|마다|조차|밖에|만큼|대로|뿐|뿐만|하고|같이|답게|치고|커녕|인데|인지|인가|인|입니다|이라[가-힣]*|라(?:고|는|서|면|도|며|든지|기보다)|으로서?|로서?|로써|이?야말로|이?니까|이?지만|이?에요|예요|이?네요|이?죠|이?었[가-힣]*|였[가-힣]*|이?어서|여서|이?랑|이?나|이?란|이?든|이?며|이?고|이?다|이?자|이?면|은|는|이|가|을|를|과|와|의|도|만|에|로|야|아)(?:은|는|도|만|의|이|가|을|요)?$/;

// 이름 자체가 아니어도 답을 알려 주는 것 : 주소(URL) · 도메인 · 전화 · 우편 주소 · 메일
const ALWAYS = [
  /https?:\/\/[^\s)\]」”"]+/giu,
  /[\w.+-]+@[\w-]+\.[\w.-]+/giu,
  /(?<![A-Za-z0-9])(?:[a-z0-9-]+\.)+(?:com|net|org|kr|co\.kr|or\.kr|go\.kr|io|ai|app|shop|store|me|tv|jp)(?:\/[^\s)\]」”"]*)?(?![A-Za-z])/giu,
  /(?<!\d)(?:0\d{1,2}|1[568]\d{2})[-.\s)]\d{3,4}(?:[-.\s]\d{4})?(?!\d)/gu, // 1588 · 1644 · 1899 같은 대표 번호. 「1996-1998」은 해다
  /(?<![가-힣])(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충[북남]|전[북남]|경[북남]|제주|충청[북남]|전라[북남]|경상[북남])(?:특별시|광역시|특별자치시|특별자치도|도|시)?(?:\s+(?![가-힣]{0,3}(?:항구|친구|입구|출구|가구|기구|도구|연구|지구|축구|야구|농구|배구|탁구|당구|문구|도시|다시|역시|잠시|택시|접시|장군)(?:$|[^가-힣]|에|의|은|는|이|가|을|를|와|과|도|로))[가-힣]{1,5}(?:시|군|구)(?=$|[^가-힣]|에|의|은|는|이|가|을|를|와|과|도|로|까지|부터|입니다)){1,2}(?:\s+[가-힣0-9]{1,10}(?:읍|면|동|가|로|길|리)(?=$|[^가-힣]|에|의|은|는|이|입니다))?(?:\s*산?\d+(?:-\d+)?(?:번지|번길|호)?)?/gu,
];

// 시 · 군 이름. 이름이 이 말로 시작하면(「보령머드축제」) 글에 남은 「충남 보령」 「보령에서」가 답을 알려 준다
const TOWNS = new Set("수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 양주 포천 여주 연천 가평 양평 춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 고성 양양 청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양 천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안 전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안 목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안 포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉 군위 창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 남해 하동 산청 함양 거창 합천 서귀포 강화 기장 울주 달성".split(" "));
const townOf = (name) => { const n = norm(name); return [3, 2].map((k) => n.slice(0, k)).find((w) => TOWNS.has(w) && n.length > w.length); };
const inTown = (town) => new RegExp(`(?<![가-힣])(?:경기|강원|충[북남]|전[북남]|경[북남]|제주|충청[북남]|전라[북남]|경상[북남])(?:특별자치도|도)?\\s*${town}(?:시|군)?(?=$|[^가-힣]|에|의|은|는|이|가|을|를|와|과|도|로|까지|부터|입니다)`, "gu");

// 글에 보이는 로마자 낱말. 숫자에 붙은 단위와 흔한 줄임말은 뺀다
export const latin = (text) => [...new Set(text.match(/(?<![0-9A-Za-z])[A-Za-z][A-Za-z0-9&+.'-]+/g) ?? [])].filter((m) => /[A-Za-z][^A-Za-z]*[A-Za-z]/.test(m) && !COMMON.has(m.toLowerCase().replace(/[.'-]+$/, "")));
// 이름과 맞붙은 괄호 안의 글이 답을 알려 주는가 : 로마자 이름, 로마자 이름의 우리말 소리(「BBQ (비비큐)」), 옛 이름과 별명, 이름의 앞뒤와 겹치는 말
const CALLED = /(?:^|[\s,·])(?:구|옛|일명|약칭|줄여서|별칭|별명|통칭)\s*[:,]?\s*[‘'“"「]?[가-힣A-Za-z]/;
const shares = (w, x) => { const n = norm(x); for (let k = Math.min(w.length, n.length - 1); k >= 2; k--) { const bit = w.slice(0, k); if ((n.startsWith(bit) || n.endsWith(bit)) && !PLAIN.has(bit)) return true; } return false; };
// 이름의 글자를 차례로 딴 줄임말인가 : 「모여봐요 동물의 숲(모동숲)」
const short = (x, terms) => { const n = norm(x); return /^[가-힣a-z0-9]{2,6}$/.test(n) && terms.some((t) => { const w = norm(t); let i = 0; if (w.length <= n.length + 1 || w[0] !== n[0]) return false; for (const c of w) if (c === n[i]) i++; return i === n.length; }); };
const tells = (inside, terms) => CALLED.test(inside) || short(inside, terms) || /^[A-Za-z]{2,}\d*$/.test(inside.trim()) || latin(inside).length > 0 || (/^[가-힣]{1,10}$/.test(inside.trim()) && terms.some((x) => /^[a-z0-9]+$/.test(norm(x)))) || (inside.match(/[가-힣]{2,}/g) ?? []).some((w) => terms.some((x) => shares(w, x)));

// 여러 답변에서 이름과 괄호로 짝지어 적은 다른 이름을 모은다 : 「마인크래프트(Minecraft)는」의 마인크래프트. 이것을 모르면 뒤에 홀로 나온 「마인크래프트」가 답을 알려 준다.
// 글자가 다른 것(한글과 로마자), 소리가 같은 것, 줄임말만. 「농심(신라면)」의 농심과 「북한산(836m)」의 836m 은 이름이 아니다
export function paired(text, names) {
  const src = even(text).replace(/[*_`]+/g, ""), out = new Set(), kind = (s) => (/[가-힣]/.test(s) ? "ko" : "en"), add = (x, n) => { const t = x?.trim(); if (t && norm(t).length >= 2 && !PLAIN.has(norm(t)) && (kind(t) === "ko" || (/^[A-Za-z]/.test(t) && (latin(t).length || /^[A-Za-z]+\d$/.test(t)))) && !names.some((m) => norm(m) === norm(t)) && (kind(t) !== kind(n) || sameName(t, n) || short(t, [n]))) out.add(t); };
  for (const n of names) { const re = termPattern(n); if (re) for (const m of src.matchAll(re)) {
    const end = m.index + m[0].length, head = src.slice(0, m.index), before = src[end] === ")" && /([가-힣A-Za-z0-9][가-힣A-Za-z0-9:&'’-]*)\s?\($/.exec(head), after = /^\s?\(([^()]{2,30})\)/.exec(src.slice(end));
    if (before) { const line = /(?:^|[\n:]|\d[.)]\s|[-•#]\s)\s*([가-힣A-Za-z0-9][가-힣A-Za-z0-9 :&'’-]{1,28})\s?\($/.exec(head)?.[1]; add(line && line.split(/\s+/).length <= 5 && !/[은는이가을를에](?=\s)/.test(line) ? line : before[1], n); } // 줄 앞에서 시작한 여러 낱말 이름은 통째로
    if (after && kind(after[1]) !== kind(n) && !/[,·/]|\s.*\s/.test(after[1])) add(after[1], n);
  } }
  return [...out];
}

// 조사를 「은/는」처럼 짝으로 적는다. 어느 쪽이 쓰였는지는 남기지 않는다(그것이 이름 끝 글자를 알려 준다). 고른 이름을 먹 자리에 끼워 읽을 때 쓴다
const PAIRS = [["이야말로", "야말로"], ["이니까", "니까"], ["이지만", "지만"], ["이에요", "예요"], ["이네요", "네요"], ["이어서", "여서"], ["이었", "였"], ["이라", "라"], ["으로", "로"], ["이나", "나"], ["이랑", "랑"], ["이란", "란"], ["이든", "든"], ["이며", "며"], ["이고", "고"], ["이자", "자"], ["이면", "면"], ["이다", "다"], ["이죠", "죠"], ["은", "는"], ["을", "를"], ["과", "와"], ["아", "야"], ["이", "가"]];
export function pairOf(j) { for (const [a, b] of PAIRS) for (const x of [a, b]) if (j.startsWith(x)) return `${a}${j.slice(x.length)}/${b}${j.slice(x.length)}`; return ""; }

// text → [{ t: "보이는 글" } | { ink: "answer" | "rel" | "other" | "etc", j?: "은/는", only?: true }]
// answer 맞힐 이름과 별명 · rel 그 이름의 회사, 광고 문구 · other 다른 이름 · etc 주소와 전화. only 는 이름 없이 조사만 덮은 먹
export const maskText = (text, terms) => maskPair(text, terms).parts;
const RANK = { answer: 0, rel: 1, other: 2, etc: 3 };
// parts 와 함께, 먹마다 그 아래 있던 글자를 순서대로 돌려준다. inks 는 답을 공개한 뒤에만 쓴다.
export function maskPair(text, { answer = [], rel = [], other = [] }) {
  const src = even(text);
  const hits = [];
  const add = (re, ink, named) => { if (re) for (const m of src.matchAll(re)) if (m[0].length) hits.push({ a: m.index, b: m.index + m[0].length, len: m[0].length, ink, named }); };
  for (const re of ALWAYS) add(re, "etc", false);
  for (const [ink, list] of [["answer", answer], ["rel", rel], ["other", other]]) for (const x of list) add(termPattern(x), ink, true);
  for (const town of new Set(answer.map(townOf).filter(Boolean))) add(inTown(town), "etc", false);
  // 「고래등짬뽕은」 속의 별명 「고래등」처럼 더 긴 이름에 든 것은 조사나 붙은 말을 따지지 않는다
  const inner = new Set(hits.filter((h) => h.named && hits.some((o) => o !== h && o.named && o.a <= h.a && o.b >= h.b && o.len > h.len)));
  const glued = [], outer = hits.filter((h) => h.named && !inner.has(h)), starts = outer.map((h) => h.a);
  const lists = { answer, rel, other }, clear = (h, a, b) => !hits.some((o) => o.ink !== h.ink && o.a >= a && o.a < b);
  for (const h of outer) {
    // 「엘든 링 (Elden Ring)」 「Elden Ring(엘든 링)」 「비비큐(BBQ)」 : 이름과 맞붙은 괄호가 답을 알려 주면 괄호째 덮는다. 다른 이름이나 주소가 섞였으면 로마자 이름만 덮는다
    const after = /^[’”"'」』〉》\]]*\s?\(((?:[^()]|\([^()]*\)){1,60})\)/u.exec(src.slice(h.b));
    if (after && tells(after[1], lists[h.ink])) {
      if (clear(h, h.b, h.b + after[0].length)) h.b += after[0].length;
      else for (const m of after[0].matchAll(/[A-Za-z][\w .:&'’-]*/g)) if (latin(m[0]).length) hits.push({ a: h.b + m.index, b: h.b + m.index + m[0].trimEnd().length, len: 0, ink: h.ink });
    }
    const before = src[h.b] === ")" && /(?<![0-9A-Za-z])[A-Za-z][\w .:&'’-]*\($|(?<![가-힣])[가-힣]{1,10}\s?\($/.exec(src.slice(0, h.a)), front = before && before[0].slice(0, -1).trim();
    if (before && (latin(front).length || (/[가-힣]/.test(front) && (short(front, lists[h.ink]) || lists[h.ink].some((x) => sameName(front, x))))) && clear(h, before.index, h.a)) { h.a = before.index; h.b++; }
    // 「엘든 링 Elden Ring은」 : 괄호 없이 나란히 적은 같은 이름
    const twin = /^\s+([A-Za-z][\w .:&'’-]*)/.exec(src.slice(h.b)); if (twin && lists[h.ink].some((x) => sameName(twin[1].trim(), x))) h.b += twin[0].trimEnd().length;
    // 「이름(NAME)은」 「‘이름’은」처럼 괄호 · 따옴표 뒤에 붙은 조사까지
    const rest = src.slice(h.b), run = /^[가-힣]+/.exec(rest)?.[0] ?? "", stop = Math.min(...starts.filter((a) => a >= h.b)) - h.b, close = rest.match(/^(?:[’”"'」』〉》)\]]|\s?\((?:[^()]|\([^()]*\)){1,40}\))+/u)?.[0] ?? "";
    const j = JOSA.exec(rest), k = close ? JOSA.exec(rest.slice(close.length)) : null, at = h.b + close.length;
    if (j) { h.b += j[0].length; h.j = pairOf(j[0]); }
    else if (run && stop > 0 && !TAIL.test(run)) { h.b += Math.min(run.length, stop); if (h.ink !== "etc") glued.push(src.slice(h.a, h.b)); }
    else if (k) hits.push({ a: at, b: at + k[0].length, len: 0, ink: h.ink, j: pairOf(k[0]), only: true });
  }
  hits.sort((x, y) => x.a - y.a || y.b - x.b);
  const merged = [];
  for (const h of hits) {
    // 「구슬비 블랙」 안의 「구슬비」처럼 더 긴 이름에 든 것은 긴 이름을 따른다
    const p = merged[merged.length - 1];
    if (!p || h.a >= p.b) { merged.push({ ...h }); continue; }
    const inside = h.a >= p.a && h.a + h.len <= p.a + p.len && h.len < p.len;
    if (h.b > p.b) { p.b = h.b; p.j = h.j; }
    if (!inside && RANK[h.ink] < RANK[p.ink]) p.ink = h.ink;
  }
  const out = [];
  let at = 0;
  for (const h of merged) {
    if (h.a > at) out.push({ t: src.slice(at, h.a) });
    const prev = out[out.length - 1], back = out[out.length - 2], was = src.slice(h.a, h.b);
    const lone = prev?.t?.includes(")") && !back?.was?.includes("("); // 「(이름)이」의 닫는 괄호는 글에 남긴다
    const open = prev?.t?.includes("(") && !/^\s*\)/.test(src.slice(h.b)); // 「이름 (NAME, 회사)」처럼 괄호가 더 이어지면 여는 괄호를 글에 남겨 짝을 맞춘다
    const into = prev?.ink === h.ink ? prev : !lone && !open && prev?.t !== undefined && /^[\s()]*$/.test(prev.t) && back?.ink === h.ink ? back : null;
    if (into) { // 「이름 (NAME)은」은 먹 자국 하나로 잇는다
      if (into === back) { out.pop(); into.was += prev.t; }
      into.was += was; into.j = h.j; into.only = into.only && h.only;
    } else out.push({ ink: h.ink, was, j: h.j, only: h.only });
    at = h.b;
  }
  if (at < src.length) out.push({ t: src.slice(at) });
  const done = tidy(out), keep = (p) => ({ ink: p.ink, ...(p.ink === "answer" && p.j ? { j: p.j } : {}), ...(p.only ? { only: true } : {}) });
  return { parts: done.map((p) => (p.ink ? keep(p) : p)), inks: done.filter((p) => p.ink).map((p) => p.was), glued };
}

function tidy(parts) {
  const out = [];
  for (const p of parts) {
    if (p.t === "") continue;
    const q = out[out.length - 1];
    if (p.t !== undefined && q?.t !== undefined) q.t += p.t; else out.push({ ...p });
  }
  // 여는 괄호가 먹 아래로 들어갔을 때만 남은 닫는 괄호를 먹에 넣는다. 여는 괄호가 글에 보이면 그대로 둔다
  for (let i = 0; i < out.length; i++) if (out[i].t !== undefined && out[i - 1]?.ink) {
    const s = out[i].t, c = s.indexOf(")"), o = s.indexOf("(");
    const w = out[i - 1].was, open = w.split("(").length > w.split(")").length;
    if (open && c >= 0 && !s.slice(0, c).trim() && (o < 0 || o > c)) { out[i].t = s.slice(c + 1); out[i - 1].was += s.slice(0, c + 1); }
  }
  return out.filter((p) => p.t !== "");
}

export const visible = (parts) => parts.map((p) => p.t ?? "■").join("");

// 이름 앞머리로 쳐도 답을 알려 주지 않는 흔한 말
const PLAIN = new Set("축제 놀이 타일 블록 라면 게임 보드게임 카페 공원 박물관 미술관 시장 마을 숲길 둘레길 해변 피자 버거 치킨 커피 국수 짬뽕 만두 콘솔 강아지 고양이 우리 한국 국립 전국 세계 서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주 봄 여름 가을 겨울 the of an new super mini real big top best my play game games live tv app".split(" "));
// 가린 뒤 글에 남은 이름 조각. hard : 여러 낱말로 된 이름의 첫 낱말과 세 글자 넘는 낱말, 긴 이름의 앞 세 글자(「젤다의 전설」의 젤다, 「지리산둘레길」의 지리산). soft : 그 밖의 겹치는 두 글자 넘는 조각
export function crumbs(parts, names, given = "") {
  const shown = parts.filter((p) => p.t !== undefined).map((p) => p.t), flat = shown.map(norm), ask = norm(given), hard = new Set(), soft = new Set();
  const seen = (w) => (/^[a-z0-9]/.test(w) ? shown.some((s) => new RegExp(`(?<![A-Za-z0-9])${w}(?![A-Za-z0-9])`, "i").test(s)) : flat.some((f) => f.includes(w))) && !ask.includes(w) && !PLAIN.has(w);
  for (const x of names) {
    const words = x.replace(/\([^)]*\)/g, " ").split(/[\s:·–—-]+/).map((w) => norm(w.replace(/(?<=[가-힣]{2})의$/, ""))).filter((w) => w.length >= 2), n = norm(x), core = /[가-힣]{3,}/.exec(n)?.[0] ?? "";
    if (words.length > 1) words.forEach((w, i) => { if (seen(w)) { if (i === 0 || w.length > 2) hard.add(w); else soft.add(`${w} (${x})`); } }); // 첫 낱말이 아니어도 「슈퍼 마리오 오디세이」의 마리오는 답이다
    else if (/^[가-힣]{4,}/.test(n) && seen(n.slice(0, 3))) hard.add(n.slice(0, 3));
    if (core && core !== n && !words.includes(core) && seen(core)) hard.add(core); // 「N서울타워」의 서울타워
    const town = townOf(x); if (town && !ask.includes(town) && shown.some((s) => new RegExp(`(?<![가-힣])${town}`).test(s))) hard.add(town); // 「보령머드축제」의 보령
    if (!HANGUL.test(n[0] ?? "") || n.length < 3) continue;
    for (let len = n.length - 1; len >= 2; len--) { const bit = [n.slice(0, len), n.slice(-len)].find((p) => flat.some((f) => f.includes(p)) && !ask.includes(p)); if (bit) { if (![...hard].some((w) => bit.includes(w))) soft.add(`${bit} (${x})`); break; } }
  }
  // 한 낱말로 된 긴 이름의 가운데 조각 : 「화천산천어축제」의 산천어
  for (const x of names) { const n = norm(x); if (/^[가-힣]{5,}$/.test(n)) for (let len = Math.min(4, n.length - 2); len >= 2; len--) { let hit = ""; for (let i = 1; i + len < n.length; i++) { const b = n.slice(i, i + len); if (!PLAIN.has(b) && !ask.includes(b) && shown.some((s) => new RegExp(`(?<![가-힣])${b}`).test(s))) { hit = b; break; } } if (hit) { if (![...hard].some((w) => hit.includes(w))) soft.add(`${hit} (${x})`); break; } } }
  return { hard: [...hard], soft: [...soft] };
}

// 가린 뒤에도 남은 것을 센다. leaks = 반드시 고칠 것(문제를 내지 못함), doubts = 사람이 볼 것. self 는 answer 가운데 그 이름을 부르는 말(회사나 문구를 뺀 것)
export function inspect(parts, { answer = [], other = [], self = [], given = "" }) {
  const leaks = [], doubts = [], shown = parts.filter((p) => p.t !== undefined).map((p) => p.t), flat = shown.map(norm);
  for (const x of answer) {
    const n = norm(x), short = (LATIN.test(n[0]) && n.length < 5) || /^[가-힣]{1,3}$/.test(n); // 짧은 이름은 낱말로 있을 때만 샌 것이다(「언젠가」의 젠가)
    if (n.length < 2) continue;
    if (short ? shown.some((s) => termPattern(x)?.test(s)) : flat.some((f) => f.includes(n))) leaks.push(`정답 이름이 남음 : ${x}`);
    else if (short && HANGUL.test(n[0]) && flat.some((f) => f.includes(n))) doubts.push(`이름과 같은 글자가 다른 낱말 속에 있음 : ${x}`);
  }
  const bits = crumbs(parts, self, given), rest = crumbs(parts, answer.filter((x) => !self.includes(x)), given);
  leaks.push(...bits.hard.map((w) => `이름의 앞머리가 남음 : ${w}`)); doubts.push(...[...bits.soft, ...rest.soft, ...rest.hard].map((w) => `이름 일부와 같은 글자 : ${w}`));
  for (const x of other) { const n = norm(x); if (n.length >= 3 && flat.some((f) => f.includes(n)) && shown.some((s) => termPattern(x)?.test(s))) doubts.push(`다른 이름이 남음 : ${x}`); }
  const text = shown.join(" ");
  for (const x of answer) { const n = norm(x); if (/^[a-z0-9]{2,}$/.test(n) && (text.match(/[A-Za-z0-9.&+-]+/g) ?? []).some((w) => norm(w).includes(n))) doubts.push(`정답이 붙은 로마자 말 : ${x}`); if (n.length === 1 && new RegExp(`(?<![가-힣])${n}`).test(text)) doubts.push(`한 글자 별명과 같은 글자 : ${x}`); }
  for (const m of latin(text)) doubts.push(`로마자 낱말 : ${m}`);
  for (const m of text.matchAll(/[‘“"「『'〈《](.{2,30}?)[’”"」』'〉》]/gu)) doubts.push(`따옴표 안 문구(광고 문구나 작품 이름인지) : ${m[1]}`);
  for (const m of new Set(text.match(/(?:주식회사|\(주\)|㈜)\s*[가-힣A-Za-z0-9]+|[가-힣A-Za-z0-9]{2,}(?:그룹|컴퍼니|코퍼레이션|스튜디오|엔터테인먼트|식품|제과|전자)/gu) ?? [])) doubts.push(`회사 이름 같은 말 : ${m}`);
  return { leaks: [...new Set(leaks)], doubts: [...new Set(doubts)] };
}
const COMMON = new Set(["ai", "tv", "pc", "app", "ott", "top", "best", "vs", "ok", "sns", "qr", "cm", "km", "kg", "ml", "kcal", "mbti", "3d", "2d", "4k", "hd", "wifi", "wi-fi", "usb", "led", "kc", "shu", "pcs", "mm", "ps4", "ps5", "rpg", "fps", "dlc", "vr", "diy", "abs", "msg"]);
