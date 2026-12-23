// 화면 조각을 글로 만든다. 사이트를 만들 때(node)와 브라우저가 같은 함수를 쓴다.
import { NTH, CNT, josa } from "./josa.js";
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// 세로로 쓴 이름. WebKit 가운데 세로쓰기 한글을 겹쳐 그리는 것이 있어 한글은 한 글자씩 쌓고, 영문은 눕혀 둔다.
export const tallHTML = (s) => `<span class="tall" aria-hidden="true">${[...s.matchAll(/[가-힣]|[^가-힣]+/g)].map(([t]) => (/[가-힣]/.test(t) ? `<i>${t}</i>` : t.trim() ? `<u>${esc(t.trim())}</u>` : "")).join("")}</span>`;
// 먹 자리에 적어 두는 말. 진한 먹은 붓이 덮어 버리고, 옅은 먹 위에는 그대로 남아 「맞힐 이름이 아님」을 그 자리에서 알린다(style.css)
export const SEAT = "맞힐 이름";
const LABEL = { answer: [SEAT, "가려진 이름"], rel: ["회사", "가려진 회사나 광고 문구"], other: ["다른 이름", "가려진 다른 이름"], etc: ["주소", "가려진 주소"], only: ["", "가려진 조사"] };
export const title = (p) => `${p.sample ? "견본 " : ""}${p.n}호`;
export const weekText = (w) => { const [y, m, d] = w.split("-").map(Number); return `${y}년 ${m}월 ${d}일`; };
// 「마그네타일 (Magna-Tiles)」는 문장 속에서 마그네타일로 부른다
export const callName = (s) => s.replace(/\s*\([^)]*\)\s*$/, "") || s;
const tail = (word, pair) => josa(word, pair).slice(word.length); // 「오징어」는 : 따옴표 뒤에 붙일 조사

// GenRank.com 의 분야 · 이름 · 질문 페이지
export const GENRANK = "https://www.genrank.com/ko-kr";
export const fieldLink = (id) => `${GENRANK}/c/${encodeURIComponent(id)}`;
export const nameLink = (slug) => `${GENRANK}/e/${encodeURIComponent(slug)}`;

// inks 를 주면 먹 아래 글자가 진짜 이름이 된다(답을 공개한 뒤에만). data-j 는 고른 이름을 끼워 읽을 때 붙일 조사의 짝
export function lineHTML(parts, seed, inks) {
  let k = 0;
  return parts.map((p, i) => {
    if (!p.ink) return esc(p.t);
    const real = inks?.[k++], v = (seed * 3 + i) % 5, kind = `ink ${p.ink}${p.only ? " only" : ""} v${v}`, tag = p.ink === "answer" && !p.only ? "mark" : "span";
    if (real != null && p.ink !== "etc") return `<span class="${kind} real"><${tag}>${esc(real)}</${tag}></span>`;
    const [word, label] = LABEL[p.only ? "only" : p.ink];
    return `<span class="${kind}" role="img" aria-label="${label}"${p.j ? ` data-j="${p.j}"` : ""}><i aria-hidden="true">${word}</i></span>`;
  }).join("");
}

// known : 이름은 이미 알려졌지만 먹은 걷지 않을 때(이름마다 열리는 쪽)
export function sheetHTML(card, i, inks, known) {
  const none = card.parts ? "" : `이 AI의 답변에는 ${inks || known ? "이" : "맞힐"} 이름이 나오지 않습니다.`;
  return `<article class="sheet" data-i="${i}"><h3>${esc(card.ai)}의 답변</h3><p class="line${none ? " none" : ""}">${none || lineHTML(card.parts, i, inks)}</p></article>`;
}

// 데이터 옆에 붙는 한 줄 : 언제 잰 무엇인지, GenRank.com 의 어느 쪽에서 나왔는지. a 는 답을 공개한 뒤에만 준다
export function whenHTML(p, a, what = "답변") {
  if (p.sample) return `<p class="when">지어낸 견본입니다. 진짜 문제에는 여기에 잰 주와 GenRank.com 원문이 붙습니다.</p>`;
  const more = a ? [[nameLink(a.slug), callName(a.name)], ...(p.field ? [[fieldLink(p.field.key), `${p.field.name} 분야`]] : [])] : [];
  return `<p class="when">${weekText(p.week)} 주에 잰 ${what}, <a href="${esc(p.link)}">GenRank.com 원문</a>${a ? "" : "(답이 보입니다)"}${more.map(([u, t]) => `, <a href="${esc(u)}">${esc(t)}</a>`).join("")}</p>`;
}

// 함께 붙인 말이 이 이름 이야기에만 나왔는지, 다른 이름 이야기에도 나왔는지. 가르지 못한 말은 말하지 않는다
export function onlyText(a) {
  const list = a.words ?? [], only = list.filter((x) => x.only), out = [];
  if (only.length) out.push(`${only.map((x) => `「${x.w}」`).join(", ")}${tail(only[only.length - 1].w, "은/는")} 여섯 답변에서 ${callName(a.name)} 이야기에만 나옵니다.`);
  for (const x of list) if (x.also?.length) out.push(`「${x.w}」${tail(x.w, "은/는")} ${x.also.map((o) => callName(o.name)).join(", ")} 이야기에도 나옵니다.`);
  return out;
}

// 세 곳 이상의 답변에서 이 이름 곁에 나온 낱말. 누르면 근거 문장이 펴진다. open 이면 처음부터 모두 펴 둔다(글로 읽기)
export function wordsHTML(a, open) {
  const list = a.words ?? [], quote = (b, extra = "") => `<li><b>${esc(b.ai)}</b>${extra} ${esc(b.s[0])}<mark>${esc(b.s[1])}</mark>${esc(b.s[2])}</li>`;
  if (!list.length) return ""; // 못 고른 것이지 없는 것이 아니다. 없다고 적지 않고 칸을 내지 않는다
  return `<div class="words"><p>AI들이 이 이름에 함께 붙인 말 ${list.map((x, i) => open ? `<b>${esc(x.w)}</b>` : `<button aria-expanded="false" aria-controls="w${i}">${esc(x.w)}</button>`).join(open ? ", " : " ")}</p>${list.map((x, i) => `<ul id="${open ? "r" : "w"}${i}"${open ? "" : " hidden"} aria-label="${esc(x.w)} : 근거 문장">${x.by.map((b) => quote(b)).join("")}${(x.also ?? []).map((o) => quote(o, `, ${esc(callName(o.name))} 이야기 :`)).join("")}</ul>`).join("")}${onlyText(a).length ? `<p class="only">${onlyText(a).map(esc).join(" ")}</p>` : ""}</div>`;
}

// 끼워 봤지만 답이 아니던 이름 : 그 이름은 답변에 나왔는지, 나왔으면 AI 가 뭐라고 했는지
export function triedHTML(a, wrong = []) {
  if (!wrong.length) return "";
  const said = wrong.filter((n) => a.tried?.[n]), never = wrong.filter((n) => !a.tried?.[n]), b = (n) => `<b>${esc(callName(n))}</b>`;
  const last = never.length ? callName(never[never.length - 1]) : "";
  return `<section class="tried"><h2>끼워 본 이름</h2>${said.map((n) => { const t = a.tried[n]; return `<p>${b(n)}${tail(callName(n), "은/는")} 여섯 답변에 정답 말고도 나온 이름입니다.${t.line ? ` ${esc(t.ai)}의 말은 이렇습니다. 「${esc(t.line)}」` : ""}</p>`; }).join("")}${never.length ? `<p>${never.map(b).join(", ")}${tail(last, "은/는")} 여섯 답변에서 찾지 못한 이름입니다. 그런데도 그럴듯하게 읽혔다면, 다른 이름에도 할 수 있는 말일지 모릅니다.</p>` : ""}</section>`;
}

// 보관함 한 줄. 아직 못 푼 문제는 이름 자리가 먹으로 덮여 있고, 풀면 그 자리에 이름이 드러난다.
export const dateText = (d) => { const [, m, x] = d.split("-").map(Number); return `${m}월 ${x}일`; };
export function pastState(st) {
  if (!st) return "아직 안 풂";
  if (!st.done) return `${NTH[st.open - 1]} 장까지 폄`;
  return st.done === "hit" ? `${NTH[st.open - 1]} 장에서 맞힘` : "못 맞힘";
}
export function pastHTML(list, root, mine = {}, today = "", sample = false) {
  if (!list.length) return `<p>아직 열린 문제가 없습니다. 첫 문제가 열리면 여기에 쌓입니다.</p>`;
  return `<ul class="past">${list.map(([n, date, q, slug, week]) => {
    const st = mine[n], name = st?.done && st.name;
    return `<li><a href="${root}q/${n}/"><span class="num">${n}호</span><span class="ask-line">${esc(q ?? "새로 열린 문제")}${date ? `<small>${date === today ? "오늘 문제" : dateText(date)}</small>` : ""}</span><span class="under">${name ? `<mark>${esc(name)}</mark>` : lineHTML([{ ink: "answer" }], n)}<small>${pastState(st)}</small></span></a><p class="row">${sample ? "지어낸 견본" : `${week ? `${weekText(week)} 주에 잰 답변` : "잰 답변"}${slug ? `, <a href="${GENRANK}/q/${esc(slug)}">GenRank.com 원문</a>${st?.done ? "" : "(답이 보입니다)"}` : ""}`}${st?.done ? `<a class="give" href="${root}give/#${n}">친구에게 내기</a>` : ""}</p></li>`;
  }).join("")}</ul>`;
}
export function pastSay(list, mine) {
  const hit = list.filter((d) => mine[d[0]]?.done === "hit").length, done = list.filter((d) => mine[d[0]]?.done).length;
  return done ? `${list.length}문제 가운데 ${done}문제를 풀어 ${hit}문제를 맞혔습니다. 기록은 이 기기의 이 브라우저에만 남습니다.` : "날이 지난 문제도 언제든 풀 수 있습니다. 푼 문제는 먹이 걷히고 이름이 드러납니다.";
}
// 분야마다 열리는 주소. 문제가 있는 분야만
export const fieldsHTML = (fields, root) => fields.length ? `<nav class="fields" aria-label="분야마다 보기">${fields.map((f) => `<a href="${root}c/${encodeURIComponent(f.key)}/">${esc(f.name)}</a>`).join(" ")}</nav>` : "";

// 답을 공개한 뒤의 근거 : 요약 한 줄 다음에 어느 AI 가 어느 글을 달았는지
export const basisBlock = (a, p) => `<h2>무엇을 보고 그렇게 말했을까</h2>${factText(a).map((t) => `<p class="fact">${esc(t)}</p>`).join("")}${basisHTML(a, p.cards.map((c) => c.ai))}${a.sources.total ? whenHTML(p, a, "근거 글") : ""}`;
const countText = (n) => (n === 6 ? "여섯 곳 모두" : `여섯 곳 가운데 ${CNT[n]} 곳이`);
export const saidText = (a) => `${countText(a.count)} 답변에 이 이름을 넣었습니다.`;

// 날이 지난 문제는 풀지 않고 글로도 읽을 수 있다. 검색으로 들어온 사람과 자바스크립트를 끈 사람에게 필요하다.
export function readHTML(p, a) {
  return `<details class="read"><summary><span class="shut">풀지 않고 답과 근거 읽기</span><span class="wide">답과 근거 접기</span></summary><div data-nosnippet>
<p class="fact">AI가 가장 많이 말한 이름은 <mark>${esc(a.name)}</mark>입니다. ${saidText(a)}</p>${wordsHTML(a, true)}
<h2>먹을 씻어 낸 여섯 답변</h2><div class="strips">${p.cards.map((c, i) => sheetHTML(c, i, a.inks[i] ?? [])).join("")}</div>${whenHTML(p, a)}
${missHTML(p, a)}
${basisBlock(a, p)}
<p><a class="plain" href="${a.root}e/${encodeURIComponent(a.page)}/">${esc(callName(a.name))}에서 이름을 지우면 남는 말</a></p></div></details>`;
}

// 첫 화면 아래 : 바로 앞 문제를 먹이 걷힌 채로 펴 둔다. 아직 안 푼 사람에게는 스크립트가 다시 덮는다(app.js)
// 다시 만들어 올리기 전에 자정을 넘기기도 하므로 「어제」라고 적지 않고 날짜로 적는다. 위에 있는 문제의 답으로 읽히지 않게 먼저 알린다
export function lastHTML(p, a) {
  const c = p.cards.findIndex((x) => x.parts);
  return `<section class="last" id="last" data-n="${p.n}" data-nosnippet><h2>${p.date ? `${dateText(p.date)}에 지운 이름` : "지난번에 지운 이름"}</h2><p class="no">지난 문제 ${title(p)}의 답입니다. 위 문제의 답이 아닙니다.</p>
<p class="ask-line"><a href="${a.root}q/${p.n}/">${esc(p.question)}</a></p>
<div class="open"><p class="fact"><mark>${esc(a.name)}</mark> ${saidText(a)}</p>${sheetHTML(p.cards[c], c, a.inks[c])}
${[...onlyText(a), factText(a)[0]].map((t) => `<p class="fact">${esc(t)}</p>`).join("")}${whenHTML(p, a)}
<p><a class="plain" href="${a.root}e/${encodeURIComponent(a.page)}/">${esc(callName(a.name))}에서 이름을 지우면 남는 말</a></p></div></section>`;
}

export function aboutHTML(list, root, fields = []) {
  return `<section class="about"><h2>두 정거장이면 한 판</h2>
<p>출근길 지하철에서 여는 하루 한 문제입니다. 같은 질문에 AI 여섯 곳이 답한 글을 모아, AI가 가장 많이 말한 이름을 먹으로 지웠습니다. 처음에는 한 곳의 답변만 보입니다. 이름을 하나씩 끼워 읽어 보고, 틀리거나 더 보고 싶으면 다음 장을 폅니다. 적게 펴고 맞힐수록 좋은 기록입니다.</p>
<p>다 풀면 먹이 걷히고, AI들이 그 이름에 함께 붙인 말과 근거로 단 글이 보입니다. 푼 문제는 귀띔 한마디를 붙여 친구에게 낼 수 있습니다. 새 문제는 날마다 자정에 열립니다.</p>
${list.length ? `<h2>지난 문제</h2><ul class="links">${list.slice(0, 5).map(([n, , q]) => `<li><a href="${root}q/${n}/">${esc(q)}</a></li>`).join("")}</ul>${fieldsHTML(fields, root)}<p><a class="plain" href="${root}past/">지난 문제 모두 보기</a></p>` : ""}</section>`;
}

// 이름만 다르고 말은 거의 같은 두 문장. 권하는 문장인지 말리는 문장인지는 가르지 않으므로 「권한 문장」이라고 적지 않는다
const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ",");
export const twinsText = (w) => `AI 여섯 곳이 이름 하나를 두고 쓴 문장 ${count(w.total)}개에서 이름을 지웠습니다. 그 가운데 ${count(w.twins)}개는 다른 이름을 두고 쓴 문장과 거의 같은 말이었습니다.`;
// 숫자 옆에 붙는 한 줄 : 언제 잰 답변을 누가 셌는지
export const twinsWhen = (w) => `<p class="when">${w.sample ? "지어낸 견본으로 센 숫자입니다." : `${weekText(w.week)} 주에 잰 답변을 먹칠이 직접 센 숫자입니다. 출처: <a href="${GENRANK}">GenRank.com</a>`}</p>`;
// 짝 하나 : 이름을 지운 두 낱장과, 누르면 먹이 걷힌 두 낱장. 원문에는 이름이 드러나 있다고 알리고, 같은 질문에서 나온 짝이면 한 번만 단다
export function twinHTML(w, p, i) {
  const sheet = (s, k, open) => sheetHTML({ ai: s.ai, parts: s.parts }, k, open ? s.inks : undefined, true);
  const from = w.sample ? "" : `<p class="when">${weekText(w.week)} 주에 잰 답변, GenRank.com 원문 ${[...new Map([p.a, p.b].map((s) => [s.q, s])).values()].map((s) => `<a href="${GENRANK}/q/${esc(s.q)}">${esc(s.question)}</a>`).join(" / ")}(이름이 보입니다)</p>`;
  return `<div class="twin"><div class="strips shut">${sheet(p.a, i)}${sheet(p.b, i + 2)}</div><details><summary><span class="shut-text">먹을 걷어 두 이름 보기</span><span class="wide-text">먹으로 다시 덮기</span></summary><div class="strips">${sheet(p.a, i, true)}${sheet(p.b, i + 2, true)}</div></details>${from}</div>`;
}
export function twinsHTML(weeks) {
  const rule = weeks[0]?.rule ?? {};
  return weeks.map((w) => `<section class="week"><h2>${weekText(w.week)} 주</h2><p class="fact">${twinsText(w)}</p>${twinsWhen(w)}
${w.pairs.map((p, i) => twinHTML(w, p, i)).join("")}</section>`).join("") + `<h2>센 방법</h2><p>이름 하나만 나오는 문장에서 이름을 가리고, 남은 글자를 두 글자씩 끊어 견주었습니다. 그 묶음이 열에 여섯 이상 겹치면 거의 같은 말로 셌습니다. 이름을 뺀 한글이 ${rule.letters ?? 16}자가 안 되는 짧은 문장과 ${rule.max ?? 110}자가 넘는 긴 문장은 세지 않았고, 권하는 문장인지 말리는 문장인지는 가르지 않았습니다. 다른 낱말로 쓴 같은 뜻은 세지 못했으니 실제로는 더 많을 수 있고, 글자가 비슷해도 뜻이 다른 문장이 섞일 수 있습니다. 문제를 만들려고 읽은 분야의 답변만 셌습니다.</p><p>먹칠이 GenRank.com의 답변을 읽고 직접 센 것이며, GenRank.com이 발표한 숫자가 아닙니다. 두 상품이 같다는 뜻이 아니라 AI가 쓴 문장이 비슷하다는 뜻입니다.</p>`;
}

// 한 곳에만 물으면 : 여섯 곳이 말한 이름이 얼마나 갈리나(src/alone.mjs 가 센 것). 막대그림과 순위는 두지 않고 문장으로 적는다
const part = (n, all) => { const r = n / all; return r > 0.62 && r < 0.71 ? "셋 가운데 둘" : r >= 0.71 && r < 0.78 ? "넷 가운데 셋" : `열 가운데 ${["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉", "열"][Math.round(r * 10)] || "하나가 안 되는 수"}`; };
const pairOf = (f, x, y) => f.pairs.find((p) => (x(p.a) && y(p.b)) || (x(p.b) && y(p.a)));
const naver = (s) => /^Naver/.test(s), two = (p) => `${josa(p.a, "과/와")} ${p.b}`;
export function aloneText(f) {
  const near = pairOf(f, naver, naver), far = f.pairs.find((p) => !naver(p.a) && !naver(p.b) && !(/Gemini|Google/.test(p.a) && /Gemini|Google/.test(p.b)));
  return [
    `AI 여섯 곳이 말한 이름 ${count(f.names)}개에서 ${count(f.solo)}개, ${josa(part(f.solo, f.names), "은/는")} 한 곳만 말한 이름이었습니다.`,
    ...(near && far && near.share < far.share ? [`네이버의 두 AI가 서로 겹친 이름은 100개에 ${near.share}개뿐입니다. 회사가 다른 ${two(far)}의 ${far.share}개보다도 적습니다.`] : []),
    ...(f.loop ? [`${josa(f.loop.ai, "은/는")} 질문 ${f.questions}개 가운데 ${f.loop.questions}개에서 GenRank.com을 근거로 달았습니다. AI의 답을 모은 순위가 다시 AI가 답하는 근거가 되고 있습니다.`] : []),
  ];
}
export const aloneWhen = (f) => `<p class="when">${weekText(f.week)} 주에 잰 답변을 먹칠이 직접 센 숫자입니다. 출처: <a href="${GENRANK}">GenRank.com</a></p>`;
export function aloneHTML(f, root) {
  const t = aloneText(f), ask = (x) => `<a href="${GENRANK}/q/${esc(x.q)}">${esc(x.question)}</a>`, list = (l) => `<ul class="links">${l.map((x) => `<li>${x}</li>`).join("")}</ul>`, loop = f.loop && t.at(-1);
  return `<div class="shelf alone"><h2>${josa(part(f.solo, f.names), "은/는")} 그 AI 혼자 하는 말</h2><p class="fact">${t[0]}</p>${aloneWhen(f)}<p>여섯 곳이 맨 먼저 댄 이름까지 똑같았던 질문은 ${f.questions}개 가운데 ${f.agreed ?? f.agree.length}개였습니다. 가장 많이 갈린 질문은 이렇습니다.</p>${list(f.split.map((x) => `${ask(x)} : 이름 ${x.names}개 가운데 ${x.solo}개를 한 곳만 말함`))}${f.agree.length ? `<p>여섯 곳이 모두 같은 이름부터 댄 질문입니다.</p>${list(f.agree.map((x) => `${ask(x)} : ${esc(callName(x.name))}`))}` : ""}
${t.length > 2 || (t.length === 2 && !f.loop) ? `<h2>같은 네이버인데 다른 대답</h2><p class="fact">${t[1]}</p>${aloneWhen(f)}<p>두 AI가 댄 이름을 합친 다음, 둘 다 댄 이름이 100개에 몇 개인지 질문마다 재어 평균을 냈습니다. 여섯 곳 가운데 가장 많이 겹친 ${two(f.pairs[0])}도 ${f.pairs[0].share}개에 그쳤습니다.</p>` : ""}
${loop ? `<h2>AI의 답이 다시 AI의 근거로</h2><p class="fact">${loop}</p>${aloneWhen(f)}<p>그 가운데 ${f.loop.same}개는 바로 그 질문의 GenRank.com 페이지였습니다. 원문의 근거 목록에서 확인할 수 있습니다.</p>${list(f.loop.list.map(ask))}` : ""}
<h2>그래서 어떻게 하나</h2><p>한 곳에만 물었다면 다른 곳이 말한 이름을 들어 되물으면 됩니다. 문제를 풀고 평소 쓰는 AI를 고르면, 그 AI가 빠뜨린 이름과 되묻는 말이 나옵니다.</p><p><a class="btn" href="${root}">오늘 문제 풀기</a></p>
<h2>센 방법</h2><p>여섯 곳이 모두 이름을 말한 질문만 셌습니다. 같은 이름을 달리 적은 것은 하나로 모으고, 이름 목록에서 빠졌어도 답변 글에 있으면 말한 것으로 쳤습니다. 표기가 아주 다른 같은 이름은 따로 세었을 수 있습니다. 문제를 만들려고 읽은 분야의 질문이라 모든 질문을 대표하지는 않습니다. 먹칠이 센 것이며 GenRank.com이 발표한 숫자가 아닙니다. 어느 AI가 더 낫다는 뜻도 아닙니다.</p></div>`;
}

// 내가 쓰는 AI 가 빠뜨린 이름. 세 곳 이상이 말했는데 그 AI 의 답변에는 없는 것만
export const missedBy = (a, ai) => (a.heard?.many ?? []).filter((x) => !x.ais.includes(ai) && !x.near?.includes(ai)); // near : 줄여 부른 듯해 어느 쪽이라고도 말하지 않는 것
export const soloText = (a) => (a.heard ? `이 질문에 여섯 곳이 말한 이름은 ${a.heard.total}개이고, 그 가운데 ${a.heard.solo}개는 한 곳만 말했습니다.` : "");
const listed = (l, n = 4) => l.slice(0, n).map((x) => `${callName(x.name)}(${CNT[x.ais.length]} 곳)`).join(", ");
export const backText = (p, a, ai) => { const l = missedBy(a, ai).slice(0, 3).map((x) => callName(x.name)); return l.length ? `「${p.question}」라고 물었을 때 다른 AI 여러 곳은 ${l.join(", ")}도 말했어. 왜 빠졌는지, 네가 권한 것과 무엇이 다른지 견줘서 다시 알려 줘.` : `「${p.question}」에 네가 권한 이름을 두고, 고르지 말아야 할 사람은 누구인지도 알려 줘.`; };
export function backHTML(p, a, ai) {
  const l = missedBy(a, ai);
  return `<p class="fact">${l.length ? `${esc(ai)}의 답변에는 없지만 다른 곳들이 말한 이름은 <mark>${esc(listed(l))}</mark>입니다.` : `${josa(esc(ai), "은/는")} 세 곳 이상이 말한 이름 가운데 빠뜨린 것이 보이지 않습니다.`}</p><blockquote>${esc(backText(p, a, ai))}</blockquote>`;
}
export function askBackHTML(p, a, ai) {
  if (!a.heard?.many?.length) return "";
  return `<section class="back"><h2>이제 내 AI에게 되물어 보세요</h2><p>${soloText(a)} 평소 쓰는 AI를 고르면 그 AI가 빠뜨린 이름이 보입니다.</p><div class="ais" role="radiogroup" aria-label="평소 쓰는 AI">${p.cards.map((c) => `<label><input type="radio" name="ai" value="${esc(c.ai)}"${c.ai === ai ? " checked" : ""}><span>${esc(c.ai)}</span></label>`).join("")}</div><div id="back" aria-live="polite">${backHTML(p, a, ai)}</div><p class="acts"><button class="btn" id="copy-back">되묻는 말 복사하기</button></p><p class="say" role="status"></p></section>`;
}
// 글로 읽는 쪽에는 여섯 곳을 모두 적는다
export function missHTML(p, a) {
  if (!a.heard?.many?.length) return "";
  return `<h2>한 곳에만 물었다면 놓쳤을 이름</h2><p class="fact">${soloText(a)}</p><ul class="links">${p.cards.map((c) => { const l = missedBy(a, c.ai); return `<li><b>${esc(c.ai)}</b> : ${l.length ? `${esc(listed(l))}${l.length > 4 ? " 등" : ""}` : "빠뜨린 이름이 보이지 않음"}</li>`; }).join("")}</ul>`;
}

// 이름마다 열리는 쪽 : 그 이름에서 이름을 지우면 남는 말. 답이 드러나므로 문제가 열린 이튿날부터 만든다
export function nameHTML(p, a) {
  const root = a.root, call = callName(a.name);
  return `<div class="shelf">${wordsHTML(a, true)}
<h2>이름을 지운 여섯 답변</h2><div class="strips">${p.cards.map((c, i) => sheetHTML(c, i, null, true)).join("")}</div>${whenHTML(p, a)}
${basisBlock(a, p)}
${missHTML(p, a)}
<h2>이어서</h2><ul class="links"><li><a href="${root}q/${p.n}/">이 이름이 답이던 문제, 「${esc(p.question)}」</a></li>${p.field ? `<li><a href="${root}c/${encodeURIComponent(p.field.key)}/">${esc(p.field.name)} 문제 모두 보기</a></li>` : ""}${p.sample ? "" : `<li><a href="${esc(nameLink(a.slug))}">GenRank.com에서 ${esc(call)} 보기</a></li>`}</ul></div>`;
}

export const askHTML = `AI 여섯 곳의 답변에서 <b>AI가 가장 많이 말한 이름</b>을 먹으로 지웠습니다. 남은 문장만 읽고 맞혀 보세요.`;
export const lineAsk = `<span class="chip answer"></span>검은 칸은 <b>AI가 가장 많이 말한 이름</b>, 무엇일까요?`; // 문제 위에는 이 한 줄만 둔다
export const keyHTML = `<span><span class="chip answer"></span>검은 칸을 누르면 이름을 넣어 볼 수 있습니다.</span> <span><span class="chip other"></span>옅은 칸은 답이 아닌 말을 가린 곳입니다.</span>`;
// 아직 펴지 않은 낱장과 남은 기회. n 은 남은 장 수
export const restHTML = (n) => n ? `${"<i></i>".repeat(n)}<p>안 편 장이 ${["", "하나", "둘", "셋", "넷", "다섯"][n]}입니다. 적게 펴고 맞힐수록 좋은 기록입니다.</p>` : `<p>마지막 장입니다. 여기서 틀리면 답이 보입니다.</p>`;

// 놀이판의 틀. 만들 때 첫 장까지 채워 첫 HTML 에 싣고(first), 브라우저가 같은 틀을 다시 그려 이어받는다
export function playHTML(p, first = "") {
  const many = p.choices.length > 24;
  return `<div class="play">
<section aria-label="펼친 답변"><div class="sheets${first ? " first" : ""}">${first}</div><p class="key">${keyHTML}</p><div class="rest">${first ? restHTML(p.cards.length - 1) : ""}</div>${whenHTML(p)}</section>
<section class="picker" aria-label="이름 고르기"><p class="say" role="status"></p>
<div class="bar"><button class="btn" id="show" aria-expanded="false" aria-controls="panel">이름 고르기</button><button class="btn" id="go2"></button><button class="plain pass">다음 장 펴기</button></div>
<div class="panel" id="panel">
<div class="find"><p>이름을 누르면 먹 자리에 들어갑니다</p><button class="plain" id="hide">접기</button>${many ? `<label for="q" class="sr">이름 찾기</label><input id="q" type="search" autocomplete="off" placeholder="첫소리로도 찾습니다">` : ""}</div>
<div class="names" role="radiogroup" aria-label="가려진 이름">${p.choices.map((c, i) => `<label><input type="radio" name="pick" value="${i}"><span>${esc(c)}</span></label>`).join("")}<p class="none" hidden>찾는 이름이 목록에 없습니다. 글자를 줄여 보세요.</p></div>
<div class="send"><button class="btn" id="go" disabled>이름을 골라 주세요</button><button class="plain pass">다음 장 펴기</button></div>
</div></section></div>`;
}

export function headHTML(p) {
  return `<p class="no">하루 한 문제, 먹칠 ${title(p)}</p><p class="to">AI 여섯 곳에 물었습니다</p><h1>${esc(p.question)}</h1><p class="ask one">${lineAsk}</p>`;
}

export function footHTML(p, done) {
  const link = !p ? "" : p.sample
    ? `<p>지어낸 견본 문제라 이어지는 질문 페이지가 없습니다.</p>`
    : `<p><a href="${esc(p.link)}">이 질문의 GenRank.com 페이지</a>${done ? "" : "(답이 보입니다)"}, ${weekText(p.week)} 주에 잰 답변</p>`;
  return `<p class="src">출처: <a href="${GENRANK}">GenRank.com</a></p>${link}<p>정답은 AI가 가장 많이 말한 이름일 뿐, 품질이나 판매 순위가 아닙니다. 먹칠(Blotted Out)은 데브얼라이브가 만들었고 GenRank.com이 보증하는 서비스가 아닙니다.</p>`;
}

export function factText(a) {
  const s = a.sources, out = [];
  if (!s.total) return ["여섯 곳 모두 근거로 삼은 글을 달지 않았습니다."];
  const top = s.list[0];
  if (top.ais.length > 1) out.push(`AI ${CNT[top.ais.length]} 곳이 같은 글을 근거로 달았습니다. ${top.domain}의 「${top.title || "제목 없는 글"}」입니다.`);
  else if (s.total === 1) out.push(`근거로 단 글은 한 편뿐입니다. ${top.ais[0]}의 답변에 ${top.domain}의 「${top.title || "제목 없는 글"}」이 달려 있습니다.`);
  else out.push(`AI ${CNT[s.citing]} 곳이 글 ${s.total}편을 근거로 달았고, 겹친 글은 없습니다.`);
  if (s.hasSite) out.push(s.own ? `${a.name}의 공식 사이트를 근거로 단 AI도 있습니다.` : `${a.name}의 공식 사이트를 근거로 단 AI는 없습니다.`);
  const bare = a.bare ?? []; if (bare.length) out.push(`${bare.join(", ")}의 답변에는 근거 글이 달려 있지 않습니다.`);
  return out;
}

export function basisHTML(a, ais) {
  const s = a.sources; if (!s.total) return "";
  const own = (x) => (x.own ? ", 공식 사이트" : "");
  return `<p class="note">먹점은 그 AI가 답변에 그 글을 근거로 달았다는 표시입니다.</p><div class="scroll" tabindex="0" role="region" aria-label="AI마다 근거로 단 글"><table class="basis"><thead><tr><th scope="col">근거로 단 글</th>${ais.map((n) => `<th scope="col" class="ai"><span class="sr">${esc(n)}</span>${tallHTML(n)}</th>`).join("")}</tr></thead><tbody>${s.list.map((x) => `<tr><th scope="row"><b>${esc(x.title || x.domain)}</b><small>${esc(x.domain)}${x.kind ? `, ${esc(x.kind)}` : ""}${own(x)}</small></th>${ais.map((n) => `<td>${x.ais.includes(n) ? `<span class="drop" role="img" aria-label="달았음"></span>` : `<span class="sr">달지 않음</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${s.total > s.list.length ? `<p class="note">모두 ${s.total}편 가운데 여럿이 함께 단 글부터 ${s.list.length}편을 보입니다.</p>` : ""}`;
}

export function verdict(st) { return st.done === "hit" ? `${NTH[st.open - 1]} 장에서 맞혔습니다` : "여섯 장을 다 펴고도 못 맞혔습니다"; }
// 공유 글에는 번호와 단서 수만 넣는다. 못 맞힌 판은 여섯째 장에서 맞힌 판과 구별되게 적는다
export function shareText(p, st) { return `먹칠 ${title(p)}\n${st.done === "miss" ? "못 맞힘" : `단서 ${st.open}장`}`; }
export const giveText = (p) => `먹칠 ${title(p)}를 냅니다. 먹으로 지운 이름을 맞혀 보세요.`;
