// 답변 원문에서 단서로 쓸 짧은 문장을 고른다. 문제에 필요한 만큼만 쓴다(기본 150자 이내).
import { termPattern, maskPair, crumbs, even, latin, visible } from "./mask.mjs";

export const MAX_CLUE = 150;
// 가린 뒤 남아야 하는 한글 글자 수 : 문장 / 「이름: 짧은 말」 한 줄, 표의 한 줄, 이어 붙인 짧은 글머리표 / 「이름: 짧은 말, 짧은 말」 / 어느 것이든 뻔한 말과 질문에 있는 말을 빼고
const MIN_LEFT = 12, MIN_SHORT = 8, MIN_LIST = 6, MIN_SAID = 4;

// 앞말이 없거나 아니라는 표시. 지우면 「밀가루 ❌」가 「밀가루」로 뒤집히므로 이것이 든 줄은 단서로도 낱말로도 쓰지 않는다. X 는 말끝이나 표의 칸에 홀로 있을 때만
const DENY = /[❌❎✖✕✗✘☒⛔🚫🙅👎╳🚷🔴➖]|(?:^|[\s|:])[xX×](?=\s*(?:$|[|,·)/]))/u;
// 화살표는 「우이동 → 백운대」 「값 ↓」처럼 뜻이 있어 한 꼴로 모아 남긴다. 나머지 그림글자는 꾸밈이라 지운다
const ARROWS = [[/[-=]{1,2}>|[\u21A6\u21D2\u21E8\u2794\u2799\u279B-\u27AF\u27B1-\u27BE\u27F6\u27F9\u2B95]/gu, "→"], [/[\u21E6\u2B05]/gu, "←"], [/[\u21E7\u2B06🔺📈]/gu, "↑"], [/[\u21E9\u2B07🔻📉]/gu, "↓"]];
const PICTURE = /[\u{1F000}-\u{1FAFF}\u{E0020}-\u{E007F}\u219A-\u21FF\u2139\u231A\u231B\u23CF\u23E9-\u23FA\u25A0-\u25B1\u25B4-\u25BB\u25BE-\u25CA\u25CC-\u25EE\u25F0-\u27BF\u2B00-\u2BFF\uFE0E\uFE0F\u20E3\u200B-\u200D\u2060]/gu;
const TEX = { rightarrow: "→", Rightarrow: "→", longrightarrow: "→", to: "→", leftarrow: "←", leftrightarrow: "↔", uparrow: "↑", downarrow: "↓", times: "×", sim: "~", ge: "≥", geq: "≥", le: "≤", leq: "≤", circ: "°" };
const ENTITY = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", middot: "·", rarr: "→" };
// 화면을 꾸미는 표시만 지운다. 「<다크 소울 3>」처럼 꺾쇠에 든 작품 이름은 글이다
const TAG = /<!--.*?-->|<\/?(?:a|abbr|b|big|blockquote|br|center|cite|code|del|details|div|em|font|h[1-6]|hr|i|img|ins|kbd|li|mark|ol|p|pre|q|s|small|span|strike|strong|sub|summary|sup|table|tbody|td|th|thead|tr|u|ul)(?:\s+[a-z-]+(?:=(?:"[^"]*"|'[^']*'|[^\s"'<>]+))?)*\s*\/?>/giu;
// 출처 표시 : [1] [1, 2] [^1] [cite: 3] 【4†출처】 ([사이트](주소))
const CITE = /\(\s*(?:\[[^\]]*\]\([^)]*\)[\s,;]*)+\)|\[(?:\^?\d+(?:\s*[,–~-]\s*\^?\d+)*\^?|cite[^\]]*|source[^\]]*|출처[^\]]*|[^\]]{0,20}†[^\]]*)\]|【[^】]*】/giu;
// 줄 앞의 표시 : 제목 · 글머리표 · 번호 · 「2위.」. 몇 번째로 권했는지도 함께 떨어진다
const MARK = /^(?:#{1,6}\s+|[-+•·▪►◦‣–—]\s+|>\s*|(?:(?:TOP|NO\.?|추천)\s?)?\(?\d{1,2}[.)]\s+|(?:TOP\s?|추천\s?)\d{1,2}\s*:\s*|\d{1,2}\s*(?:위|순위)\s*(?:[.:)]\s*|[–—-]\s+))/iu;
const PLACE = /^\d{1,2}\s*(?:위|순위)\s+/; // 「2위 솔뫼산」처럼 이름이 이어질 때만 뗀다. 「10위 안에 드는 작품」은 글이다
// 그 이름의 설명이 아니라 곁가지로 덧붙인 말
const ASIDE = /^(?:추천 )?(?:팁|tip|참고|주의|비교|정리|마무리|총평|결론|요약|이 밖|이외|그 외|그 밖|마지막으로|한편|반면|다만|고르는|고를|선택|구매|공통|함께 보면|다른 (?:제품|브랜드|곳|게임|이름)|경쟁 제품|타사|시중|일반적인|(?:두|세|네|다섯|모든|위) (?:제품|브랜드|곳|게임|가지)(?:들|를|은|는|이|가)? ?(?:모두|중(?![가-힣]))|둘 다|셋 다|모두(?=\s)|어느 (?:쪽|것)이든)/i;
const VAGUE = /(?:확인|문의|참고|비교|상담|검색)(?:하|해|드)/; // 「KC 인증 여부를 확인하는 것이 좋습니다」는 누구에게나 하는 당부다
// 뒤집는 제목 : 「이런 분께는 비추천」 「주의할 점」. 그 아래 말을 제목 없이 쓰면 「위가 약한 분」이 추천 대상이 된다
const BAD = /비추|추천하지|피하|피해야|피할|주의|맞지 않|안 맞|어울리지/, CON = /단점|아쉬운|약점/;
// 이름 아래에 딸린 작은 제목. 새 항목이 아니므로 그 아래 글도 이름의 것이다
const FACET = /^(?:왜 추천(?:하나요|할까요|하냐면)|이래서 추천(?:해요|합니다)?|한 줄 평|핵심(?: 포인트| 요약)?|(?:주요 |대표 |핵심 )?(?:장점|단점|특징|좋은 점|아쉬운 점|매력|포인트|추천 (?:대상|이유|코스|메뉴|포인트)|이런 (?:분|아이|가족)(?:들)?(?:께|에게)? ?(?:추천|좋아요|좋습니다)?|가격대?|위치|구성|난이도|소요 시간|맛|메뉴|볼거리|즐길 거리|주의할 ?점))$/;

// 구글 답변에 섞여 오는 자료 쪽 꼬리표 : 「[강조 표시 시작] … [강조 표시 끝]」 「_Magma7rMBubs5NoPxKaYiA4_32」. 시작만 있고 끝이 없는 줄은 자료가 문장 한가운데서 잘려 온 것이다
const MARKUP = /\s?\[강조 표시 끝\]\s?(?=(?:입니다|이에요|예요|이며|이고|은|는|이|가|을|를|의|에|에서|으로|로|과|와|도)(?:[\s.,!]|$))|\[강조 표시 (?:시작|끝)\]\s?|(?<![A-Za-z0-9])_[A-Za-z0-9-]{12,}_\d+(?![A-Za-z0-9])\s?/g, CUTOFF = /\[강조 표시 시작\](?!.*\[강조 표시 끝\])/;
const plain = (raw, named = () => false) => {
  let s = raw.replace(MARKUP, "").replace(/&(\w+);/g, (x, n) => ENTITY[n] ?? x).replace(/\\([^\w\s*`$\\])/g, "$1") // 「\~」처럼 빗금을 앞세워 적은 부호
    .replace(/(?<=\d)\s*\\?\*\s*(?=\d)/g, "×").replace(/\$([^$\n]*\\[A-Za-z][^$\n]*)\$/g, (_, m) => m.replace(/\\([A-Za-z]+)/g, (x, n) => TEX[n] ?? x).replace(/[{}^]/g, ""))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(CITE, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(TAG, " ").replace(/<(https?:[^<>\s]+|[^<>\s]+@[^<>\s]+)>/g, "$1").replace(/<{1,2}(?=\S)([^<>\n]*[A-Za-z가-힣][^<>\n]*)(?<=\S)>{1,2}/g, "〈$1〉");
  for (const [re, to] of ARROWS) s = s.replace(re, to);
  s = s.replace(PICTURE, " ").replace(/~~([^~]+)~~/g, "$1").replace(/(\*\*[^*\n]+\*\*)\s+((?:은|는|가|을|를|과|와|의|도|로|으로)(?=\s)|이(?=\s)(?!\s(?:제품|상품|곳|게임|라면|브랜드|산|앱|모델|시리즈|작품|책|음식|집|가게|매장|축제|코스|길|친구|아이|강아지)))/g, "$1$2").replace(/[*`]+/g, "").replace(/(^|[\s(])_+|_+(?=[\s).,:]|$)/g, "$1").replace(/\\(?![A-Za-z])/g, "").replace(/\s*\|\s*/g, " · "); // 물결표 하나는 「3~5세」처럼 숫자 사이라 지우지 않는다
  for (let was; was !== s;) { was = s; s = s.replace(/^[\s·←-↙]+|[\s·←→]+$/g, "").replace(MARK, ""); const m = PLACE.exec(s); if (m && named(s.slice(m[0].length))) s = s.slice(m[0].length); }
  return s.replace(/\(\s*\)|\[\s*\]/g, "").replace(/\s+([.,!?])/g, "$1").replace(/\s+/g, " ").trim();
};
const DONE = /(?:[.!?…]|다|요)["”’'」』)]*$/; // 다 끝난 문장
// 문장 한가운데서 끊긴 줄 : 머리말로 읽으면 한 문장 사이에 쌍점이 끼어든다
const HALF = /\s\S*[가-힣](?:이라|라서|[하되있없좋]고|하며|[으하다니]면|지만|는데|은데|에서|으로|은|는|을|를|의|에|,)$/;

// known : 알고 있는 이름들. 이름만 있는 줄은 길거나 쌍점이 있어도 머리말로 본다
// 돌려주는 것 : text 문장 · label 바로 위 머리말(머리말 다음 첫 문장에만) · under 딸린 머리말 · next 이어지는 문장 · li 글머리표 줄 · row 표의 줄
//   of 줄머리에 적힌 이름(「맥포머스: …」의 앞쪽, 표에서 이름이 든 첫 칸) · off 아니라는 표시가 있어 쓰지 않을 줄
export function toSentences(md, known = []) {
  const lines = even(md.replace(/^([\s>*_#-]*)(?:(\d)\uFE0F?\u20E3|[①-⑳])\s*/gm, (_, a, d) => `${a}${d ? `${d}. ` : "- "}`).replace(/\d\uFE0F?\u20E3\s?|[①-⑳]\s?|(?<=[가-힣.!?)\]])[¹²³⁰⁴-⁹]+/g, "")).replace(/\r/g, "").replace(/```[\s\S]*?```/g, " ").split("\n").flatMap((l) => (/(?:^|\s)1[.)]\s.+?\s2[.)]\s/.test(l) ? l.split(/\s+(?=\d{1,2}[.)]\s)/) : [l])), pats = known.map(termPattern).filter(Boolean);
  const bare = (s, to = "") => pats.reduce((t, p) => t.replace(p, to), s), named = (s) => { const t = s.replace(/^[‘“'"「『〈《(]+/, ""); return pats.some((p) => { p.lastIndex = 0; return p.exec(t)?.index === 0; }); };
  const onlyName = (s) => { const rest = bare(s); return rest !== s && rest.replace(/[^0-9A-Za-z가-힣]/g, "").length <= 6 && !DONE.test(s); };
  const out = [];
  let bads = [], titles = [], own = null, fresh = false, gap = false, facts = false, line = 0, block = 0; // bads : 지금 표에서 뒤집는 제목이 달린 칸 · titles : 지금 표의 머리글 · own : 지금 줄이 딸린 머리말 { bad 뒤집는 제목인가, text, head 제목인가, title # 제목인가, at 들여쓴 칸, mark 글머리표 꼴, used 딸린 글이 나왔나, off 아니라는 표시가 있나 }
  lines.forEach((raw, i) => {
    line++;
    if (!raw.trim()) { gap = true; return; }
    if (/^\s*\|?[\s:|-]+\|?\s*$/.test(raw)) return;
    if (CUTOFF.test(raw)) { own = null; fresh = gap = false; return; }
    // ✔ 로 시작하는 줄도 글머리표다. 새 머리말로 읽으면 그 아래가 통째로 이름을 잃는다
    const s = plain(raw, named), at = /^\s*/.exec(raw)[0].length, li = /^\s*(?:(?:[-*+•·▪►◦‣]|(\d{1,2})[.)])\s+|([✔✅☑✓❌✖✗✘⛔🚫])\uFE0F?\s*)/u.exec(raw), mark = li ? (li[1] ? "1" : li[2] ? "v" : "-") : "", row = (raw.match(/(?<!\\)\|/g) ?? []).length > 1, level = /^\s*(#{1,6})\s/.exec(raw)?.[1].length ?? 0, title = level > 0, bold = /^\s*(?:[-*+•]\s+|\d{1,2}[.)]\s+)?\*\*/.test(raw);
    if (!s) return;
    const off = DENY.test(bare(raw.replace(/[*_`]/g, ""), " ")) || /\\[A-Za-z]{2,}/.test(s); // 풀지 못한 수식 글자가 남은 줄도 쓰지 않는다
    if (row) {
      const cols = raw.split(/(?<!\\)\|/).map((c) => plain(c, named)); if (/^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1] ?? "")) { bads = cols.map((c) => BAD.test(c) || CON.test(c)); titles = cols; } // 바로 아래가 줄 긋는 줄이면 표의 머리글이다
      const grid = cols.map((text, k) => ({ text, head: titles[k] ?? "", bad: bads[k] })).filter((c) => !c.bad && /[0-9A-Za-z가-힣]/.test(c.text)), cells = cols.filter((c, k) => !bads[k] && /[0-9A-Za-z가-힣]/.test(c) && !/^(?:[OoVv]|\d{1,2}(?:위|순위)?)$/.test(c)); // 표의 머리줄이 보이지 않으므로 「-」 「O」 「2」만 든 칸은 읽을 수 없다
      const lead = cells.find((c) => bare(c) !== c) ?? "", ofOwn = !lead && cells.length === 2 && own && bare(own.text) !== own.text; fresh = gap = false;
      if (ofOwn && /^(?:항목|구분|내용|정보)$/.test(cells[0])) { facts = true; return; } // 이름 아래의 「항목 | 내용」 표는 그 이름의 설명이다
      facts &&= Boolean(ofOwn); if (!facts) own = null;
      if (cells.length) out.push({ text: cells.join(" · "), label: "", under: own?.text ?? "", next: "", line, block, li: facts, row, grid, of: lead, off: off || Boolean(own?.off) }); return;
    }
    facts = false; titles = [];
    const boldOnly = /^\s*(?:[-*+•]\s+|\d{1,2}[.)]\s+)?\*\*[^*]+\*\*\s*[:：]?\s*$/.test(raw), trait = bold && /^\s*(?:[-*+•]\s+)?\*\*[^*]{1,14}(?:[:：]\s*\*\*|\*\*\s*[:：])/.test(raw) && !onlyName(s.split(/[:：]/)[0]); // 「**특징:** …」은 새 항목이 아니라 딸린 글이다
    const facet = own && bare(own.text) !== own.text && (at > own.at || (own.title && !title) || level > own.level || (boldOnly && own.boldOnly)) && FACET.test(s.replace(/\s*[:!?.]+$/, "")); if (facet) { gap = false; own.bad = BAD.test(s); own.con = CON.test(s); return; }
    if (own) {
      const sibling = !own.head && li && at <= own.at && mark === own.mark, after = gap && !li && at <= own.at && (own.used || !own.head), late = gap && own.used && at <= own.at;
      if (title || sibling || after || late || (mark === "1" && !(own.mark === "" && !own.used)) || (bold && !trait)) { own = null; fresh = false; }
    }
    const kid = lines.slice(i + 1).find((l) => l.trim()), nest = kid && /^\s*/.exec(kid)[0].length > at; // 바로 아래에 더 들여쓴 줄이 있으면 이 줄은 그 머리말이다
    const short = s.length <= 30 && !DONE.test(s), value = /[:：]\s*\S/.test(s), child = own && li, dash = li && /\s[–—-]\s+\S/.test(s); // 「- 우노 – 카드 버리기, 짧은 판」은 머리말이 아니라 짧은 설명이다
    if (short && !title && !bold && !li && HALF.test(s)) { own = null; fresh = gap = false; return; }
    // 「**해변 기차**」 바로 아래의 「📍 바닷가 옛 철길」이나 짧은 첫 줄은 새 머리말이 아니라 그 이름의 설명이다
    const pictured = /^\s*\p{Extended_Pictographic}/u.test(raw), tail = own && !gap && !boldOnly && bare(own.text) !== own.text && (pictured || !own.used) && !ASIDE.test(s);
    gap = false;
    if (title || onlyName(s) || (short && !value && (nest || (!child && !dash && !tail))) || (boldOnly && s.length <= 60 && !value)) { own = { bad: BAD.test(bare(s)), level, boldOnly, text: s.replace(/\s*[:：]\s*$/, ""), head: title || (boldOnly && !li) || (!li && !bold), title, at, mark, used: false, off }; fresh = true; block++; return; }
    if (/[:：]$/.test(s) && li) return; // 「맵기: 🌶🌶🌶」처럼 값이 그림뿐이던 줄은 읽을 것이 없다
    const tag = /^(.{1,60}?)(?:\s*[:：]\s|\s[–—-]\s)/.exec(s)?.[1] ?? "", of = named(tag) ? tag : "";
    const parts = s.split(/(?<=[.!?…]["”’」)]?)(?<!(?<![A-Za-z])(?:[A-Z]|[Vv]s|No|St|Mr|Dr)\.)\s+(?=\S)/u); // 「조지 R. R. 마틴」에서 끊지 않는다
    parts.forEach((p, k) => out.push({ text: p.trim(), label: k === 0 && fresh && own ? own.text : "", next: parts[k + 1]?.trim() ?? "", line, under: own?.text ?? "", block, li: Boolean(li || (tail && pictured)), row, of, con: Boolean(own?.con), off: off || Boolean(own?.off) || Boolean(own?.bad && !/[:：]/.test(p)) }));
    if (own) own.used = true; fresh = false;
  });
  return out;
}

const test = (names) => { const pats = names.map(termPattern).filter(Boolean); return (s) => pats.some((p) => { p.lastIndex = 0; return p.test(s); }); };
const seen = (parts) => parts.map((p) => p.t ?? " ").join(""), letters = (parts) => seen(parts).replace(/[^가-힣]/g, "").length;
// 뻔한 말과 질문에 이미 있는 말을 뺀 글자 수. 「교촌치킨: 인기 브랜드, 추천 메뉴」나 「치킨 브랜드로는 ○○, ○○ 등이 있습니다」는 길어도 읽을 것이 없다
const near = (a, b) => a.startsWith(b) && a.length - b.length <= 3;
const said = (parts, stop, given) => { const ask = given.match(/[가-힣]{2,}/g) ?? []; return (seen(parts).match(/[가-힣]+/g) ?? []).filter((w) => !stop.some((x) => near(w, x)) && !ask.some((x) => near(w, x) || (w.length > 1 && near(x, w)))).join("").length; };

// 견줌의 잣대로만 쓰인 이름 : 「맥포머스와 달리」 「신라면보다」 「젤다의 후속작」은 그 이름이 아니라 딴 것의 이야기다
const THAN = /^(?:보다|처럼|만큼|급|에(?:게)?\s?(?:비[해하할]|견[주줄]|버금|필적|뒤[지처]|못\s?미|속[하한해]|이어|밀[려리])|(?:의)?\s?(?:후속|속편|전작|확장팩|경쟁|대항마|대안|대체|라이벌|자매|절반|반값|(?:약\s?)?(?:\d[\d.]*|두|세|네|몇)\s?배)|\s?(?:대신|대비|말고|빼고|제외하|못지않|다음으로|이?외(?:에|의|(?![가-힣]))))/;
const WITH = /^\s?(?:달[리라]|다[르른]|비교|견[주줄]|맞먹|비슷|유사|호환|차이|반대)/, LESS = /^\s?(?:제외하|빼고|빼면|뺀)/, NOT = /^\s?아[니닌]/, CLOSE = /^[’”"'」』〉》)\]]+/;
const aside = (parts, i) => {
  let { j = "" } = parts[i], t = parts[i + 1]?.t ?? "";
  if (parts[i + 2]?.only && !t.replace(CLOSE, "")) { j = parts[i + 2].j ?? ""; t = parts[i + 3]?.t ?? ""; }
  t = t.replace(CLOSE, "");
  return j ? (/^(?:과|이랑)/.test(j) && WITH.test(t)) || (/^을\//.test(j) && LESS.test(t)) || (/^이\//.test(j) && NOT.test(t)) : THAN.test(t);
};
// 그 이름이 제 이야기로 나온 마지막 자리(at)와 그 뒤의 글(rest). 없으면 at 은 -1(나오지 않았거나 견줌의 잣대로만 나왔다)
function lastOf(text, names, others = []) {
  const { parts, inks } = maskPair(text, { answer: names, other: others }); let pos = 0, k = 0, at = -1, rest = "";
  parts.forEach((p, i) => { if (p.ink === "answer" && !p.only && !aside(parts, i)) { at = pos; rest = parts[i + 1]?.t ?? ""; } pos += p.ink ? inks[k++].length : p.t.length; });
  return { at, rest };
}
export const stands = (text, names, others) => lastOf(text, names, others).at;

// 그 이름의 머리말인가. 「맥포머스 대신 고를 만한 것」 「젤다를 재미있게 했다면」 아래에는 딴 것의 이야기가 온다. 「신라면 – 얼큰한 국물을 원한다면」은 신라면의 머리말이다
export const heads = (h, names, others) => { const { at, rest } = lastOf(h, names, others); return at >= 0 && !/(?:다|으|하)면(?=[\s,]|$)/.test(rest.split(/\s*:\s|\s[–—-]\s/)[0]); };

// 앞에서 다른 이름이 제 이야기를 시작한 줄이면, 이 이름은 「은/는 · 도 · 입니다」로 나올 때만 이야기의 주인이다. 「루미큐브와 함께 꼽히는 게임인데, 종을 치는」은 앞에 나온 할리갈리의 이야기다
export const topical = (text, names, others) => { const { parts } = maskPair(text, { answer: names, other: others }); return parts.some((p, i) => p.ink === "answer" && (/^은(?:\/|$)/.test(p.j ?? "") || /^(?:도(?![가-힣])|입니다|인데)/.test(parts[i + 1]?.t ?? "") || (parts[i + 2]?.only && /^은\//.test(parts[i + 2].j ?? "")))); };
// 그 이름의 것으로 믿을 수 있는 줄만 남긴다. 아니라는 표시가 든 줄과, 머리말 · 줄머리 · 표의 첫 이름이 다른 이름인 줄은 뺀다.
// head 는 글에 이름이 없을 때 앞에 붙일 그 이름의 머리말, lead 는 앞에 다른 이야기가 없는 첫 문장. 다른 이름이 제 이야기로 끼어든 뒤에는 같은 줄과 이어지는 글을 그 머리말의 말로 믿지 않는다
export function ours(units, names, others) {
  const upto = (h) => { const { parts, inks } = maskPair(h, { answer: names, other: others }), i = parts.findIndex((p) => p.ink === "answer"); let k = 0, at = 0; for (let n = 0; n <= i; n++) at += parts[n].ink ? inks[k++].length : parts[n].t.length; const m = /\s*:\s|\s[–—-]\s/.exec(h.slice(at).replace(/\([^()]*\)/g, (x) => "_".repeat(x.length))); return (m ? h.slice(0, at + m.index) : h).replace(/\s*\([^()]*\)$/, (x) => (latin(x).length && !has(x) ? "" : x)); }; // 「맥포머스 – 입문용으로 무난」의 맥포머스, 「새라면 매운맛 (Saeramyun)」의 새라면 매운맛
  const ink = (terms, k) => { const maybe = test(terms); return (t) => maybe(t) && maskPair(t, { answer: names, other: others }).parts.some((p) => p.ink === k); }; // 「신라면 레드」는 신라면이 아니다. 더 긴 이름에 든 것은 치지 않는다
  const has = ink(names, "answer"), alien = ink(others, "other"), strange = (h) => !!h && alien(h) && !has(h), out = []; let cut = {}, line = -1;
  for (const u of units) {
    const h = u.label || u.under, mixed = cut.block === u.block && (cut.line === u.line || !u.li), other = alien(u.text);
    if (other && stands(u.text, others, names) >= 0) cut = { block: u.block, line: u.line };
    const lead = u.line !== line; line = u.line; // 줄의 첫 문장인가
    const stale = !u.li && !u.row && cut.block === u.block && cut.line === u.line && !other && has(u.text) && !topical(u.text, names, others);
    if (!u.off && !stale && !strange(h) && !strange(u.of)) out.push({ ...u, lead: lead && !mixed, head: h && has(h) && !alien(h) && heads(h, names, others) && !mixed && !has(u.text) && !other && !ASIDE.test(u.text) ? upto(h) : "" });
  }
  return out;
}

// 「《왓치맨》(Watchmen)」은 이름 하나로 덮여 닫는 괄호만 먹 밑에 들어간다. 앞에 홀로 남은 여는 괄호도 함께 덮는다
const wrapUp = (parts, inks) => { let k = 0; parts.forEach((p, i) => { if (!p.ink) return; const n = k++, prev = parts[i - 1], open = prev?.t?.at(-1), at = "《〈「『‘“(".indexOf(open), close = "》〉」』’”)"[at]; if (!open || at < 0 || !inks[n].includes(close) || (parts[i + 1]?.t ?? "").startsWith(close)) return; prev.t = prev.t.slice(0, -1); inks[n] = open + inks[n]; }); };
// 쓸 수 있는 단서를 좋은 차례로. rel 은 그 이름의 회사나 광고 문구 : 가리기는 하되, 그것만 있는 문장은 이름을 말한 문장이 아니다. given 은 질문 글(이미 보이는 말은 새는 것이 아니다). stop 은 뻔한 말
export function pickClues(md, names, others = [], { rel = [], max = MAX_CLUE, given = "", stop = [] } = {}) {
  const has = test(names), alien = test(others), units = ours(toSentences(md, [...names, ...others]), names, others), cands = [], done = new Set();
  const add = (s, cost, least) => {
    if (s.length > max || done.has(s) || !has(s)) return;
    done.add(s);
    const { parts, inks, glued } = maskPair(s, { answer: names, rel, other: others }); wrapUp(parts, inks); const left = letters(parts), count = (k) => parts.filter((p) => p.ink === k).length;
    const tag = parts[0].ink === "answer" && /^■\s*(?:\([^()]*\)\s*)?(?::|[–—-]\s)(.*)/.exec(visible(parts)); if (tag) least = /[,·/]/.test(tag[1]) ? MIN_LIST : MIN_SHORT; // 「토이푸들: 털 빠짐 적음, 영리함」
    const told = said(parts, stop, given); if (left < least || told < MIN_SAID + count("other") * 2) return; // 이름만 여럿 늘어놓은 문장은 더 까다롭게 본다
    if (!parts.some((p, i) => p.ink === "answer" && !p.only && !aside(parts, i))) return; // 맞힐 이름이 없거나(더 긴 다른 이름만 나옴) 견줌의 잣대로만 나왔다
    const bits = crumbs(parts, names, given); if (bits.hard.length) return; // 이름의 앞머리가 보이면 답을 알려 주는 셈이다
    cands.push({ text: s, parts, inks, glued, score: Math.min(left, 70) - cost - count("other") * 12 - count("rel") * 4 - bits.soft.length * 40 - glued.length * 25 - latin(seen(parts)).length * 8 - Math.max(0, 10 - told) * 6 });
  };
  for (const u of units) {
    const one = u.head ? `${u.head} : ${u.text}` : u.text, cost = u.head ? 8 : u.row ? 10 : 0;
    add(one, cost, u.row ? MIN_SHORT : MIN_LEFT);
    // 이름만 나오고 끝나는 짧은 문장은 바로 뒤 문장까지 이어야 단서가 된다. 어느 한쪽이라도 다른 이름의 이야기이거나 누구 이야기인지 모르면 잇지 않는다
    if (!u.next || one.length >= 60 || (u.head && alien(u.next)) || letters(maskPair(u.next, { answer: names, rel, other: others }).parts) < 4 || VAGUE.test(u.next) || stands(u.next, others, names) >= 0) continue; // 「문의 02-…」는 이어도 읽을 것이 없다
    const mine = stands(one, names, others), rival = stands(one, others, names);
    if (stands(u.next, names, others) >= 0 ? rival < 0 && (mine >= 0 || u.lead) : mine > rival) add(`${one} ${u.next}`, cost, MIN_LEFT);
  }
  // 짧은 글머리표뿐인 답변은 두세 줄을 이어 한 장으로 만든다
  for (const b of new Set(units.filter((u) => u.li && u.head).map((u) => u.block))) {
    const kids = units.filter((u) => u.block === b && u.li && u.text.length <= 40 && u.head).slice(0, 3);
    if (kids.length > 1) add(`${kids[0].head} : ${kids.map((u) => u.text).join(" · ")}`, 15, MIN_SHORT);
  }
  return cands.sort((a, b) => b.score - a.score);
}
export const pickClue = (md, names, others, more) => pickClues(md, names, others, more)[0] ?? null;

// 그 이름을 말한 짧은 문장 하나. 답을 공개한 뒤에 보이므로 이름은 가리지 않고, 주소와 전화만 지운다
export function quoteOf(md, names, others, max = 90) {
  const has = test(names), alien = test(others);
  return ours(toSentences(md, [...names, ...others]), names, others).map((u) => (u.head ? `${u.head} : ${u.text}` : u.text)).filter((s) => has(s) && !alien(s) && s.length <= max && stands(s, names, others) >= 0).map((s) => {
    const { parts, inks } = maskPair(s, { answer: names, other: others }); let k = 0;
    return { line: parts.map((p) => (p.ink ? ((u) => (p.ink === "etc" && !/^[가-힣]+\s?[가-힣]{2,4}$/.test(u) ? "…" : u))(inks[k++]) : p.t)).join(""), left: letters(parts) }; // 「충남 보령」까지는 답을 연 뒤에 숨길 것이 아니다
  }).filter((x) => x.left >= 4).sort((a, b) => Math.min(b.left, 40) - Math.min(a.left, 40))[0] ?? null;
}
