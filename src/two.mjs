// 둘 포개기 화면의 글. 첫 HTML 에 이미 포개어 지운 마지막 모습이 들어 있다(지운 말은 <s>).
// 이름과 분야 바꾸기는 링크, 지운 말 읽기는 <details> 라 스크립트 없이도 된다. 브라우저에서는 줄을 긋고 보내는 일만 한다(site/two.js)
import { esc, callName, weekText, GENRANK, nameLink, fieldLink } from "../site/view.js";
import { josa } from "../site/josa.js";
import { overlay, gone } from "./pair.mjs";

// 주소는 글자 순으로 적는다. 화면의 차례는 답변이 많은 이름부터라 주마다 바뀔 수 있는데, 보낸 주소까지 바뀌면 안 된다
export const twoPath = (f, i, j) => `two/${encodeURIComponent(f.key)}/${[f.names[i].slug, f.names[j].slug].sort().map(encodeURIComponent).join("~")}/`;
// 괄호를 떼고 부르되, 떼면 같아지는 이름이 있으면 다 적는다(「푸른산 (서울)」과 「푸른산 (부산)」)
export const label = (f, n) => (f.names.filter((x) => callName(x.name) === callName(n.name)).length > 1 ? n.name : callName(n.name));

// 견줄 수 있는 이름의 번호 : 남은 말이 둘은 있어야 한다. 사람이 뺐거나 아직 안 연 문제에서 와 가려 둔 말(off)은 세지 않는다
export const alive = (f) => f.names.flatMap((n, i) => (n.says.filter((s) => !s.off).length > 1 ? [i] : []));

// 원문 한 줄과 그 말이 나온 자리. 이름이 든 문장을 고치지 않고 그대로 보인다
const from = (w, s) => `<p>「${esc(s.from.s)}」</p><p class="when">${esc(s.from.ai)}의 답변. 이 말이나 거의 같은 말이 답변 ${s.by}편, AI ${s.ais}곳에서 나왔습니다.${w.sample ? "" : ` <a href="${GENRANK}/q/${esc(s.from.q)}">「${esc(s.from.question)}」 GenRank.com 원문</a>`}</p>`;
// 덮을 자리에만 먹을 칠한다. 자리가 따로 없으면 통째로 덮는다
const ink = (s) => { let at = 0; return (s.cut ?? []).map(([a, b]) => { const t = `${esc(s.t.slice(at, a))}<s>${esc(s.t.slice(a, b))}<span class="sr"> (둘 다에게 한 말) </span></s>`; at = b; return t; }).join("") + esc(s.t.slice(at)); };

// 낱장 하나. 남은 말은 눌러서 줄을 긋고, 먹으로 덮은 말은 눌러서 상대에게 한 같은 말을 읽는다
function sheet(w, f, side, me, you, k, root) {
  const all = side.filter(gone).length, some = side.filter((s) => s.cut).length, stay = f.names.indexOf(you), name = `<h2>${esc(label(f, me))}</h2>`;
  const rest = alive(f).map((i) => f.names[i]).map((n) => [n, f.names.indexOf(n)]).map(([n, i]) => (n === me || n === you ? "" : `<li><a href="${root}${twoPath(f, Math.min(i, stay), Math.max(i, stay))}" data-stay="${stay < i ? "a" : "b"}">${esc(label(f, n))}</a></li>`)).join("");
  return `<section class="sheet says" aria-label="${esc(label(f, me))}에게 한 말">${rest ? `<details class="swap" name="swap" data-k="${k}"><summary>${name}<span class="tag">바꾸기</span></summary><ul>${rest}</ul></details>` : name}
<p class="many">AI 답변 ${me.answers}편에서 되풀이된 말 ${side.length}개, ${[all && `지운 말 ${all}개`, some && `일부만 지운 말 ${some}개`].filter(Boolean).join(", ") || "지운 말 없음"}</p>
<ul class="lines">${side.map((s, x) => gone(s)
    ? `<li class="both"><details><summary><span><s>${esc(s.t)}</s></span><span class="tag">둘 다<span class="sr">에게 한 말, 눌러서 읽기</span></span></summary><div class="why"><p><b>${s.both ? `둘 다 ${esc(s.both)}` : "둘에게 거의 같은 말을 했습니다"}</b></p>${from(w, s)}${from(w, s.twin)}</div></details></li>`
    : `<li class="mine${s.cut ? " part" : ""}"><button class="pick" aria-pressed="false" data-k="${k}${x}"><span>${ink(s)}</span></button><details class="src"><summary class="tag">원문</summary><div class="why">${s.cut ? `<p><b>먹으로 덮은 곳은 ${s.both ? `둘 다 ${esc(s.both)}는 말입니다` : "둘에게 거의 같은 말입니다"}</b></p>` : ""}${from(w, s)}${s.cut ? from(w, s.twin) : ""}</div></details></li>`).join("")}</ul>
${all < side.length ? "" : `<p class="nil">이번 주 답변만으로는 ${esc(josa(label(f, you), "과/와"))} 가를 말이 없습니다. 둘이 같다는 뜻은 아닙니다.</p>`}</section>`;
}

export function twoHTML(w, f, i, j, root) {
  const [a, b] = [f.names[i], f.names[j]], [p, q] = overlay(f, i, j), names = [label(f, a), label(f, b)], data = { week: w.week.replace(/-/g, ""), path: twoPath(f, i, j), names, says: [p, q].map((s) => s.map((x) => (gone(x) ? "" : x.t))) };
  return `<div class="two" id="two">${w.fields.length > 1 ? `<nav class="kinds" aria-label="분야">${w.fields.map((x) => (x.key === f.key ? `<b aria-current="true">${esc(x.name)}</b>` : `<a href="${root}${twoPath(x, ...bestPair(x))}">${esc(x.name)}</a>`)).join("")}</nav>\n` : ""}<p class="got" id="got" hidden>보낸 사람이 표시한 말에 노란 줄이 있습니다.</p>
<div class="overlap">${sheet(w, f, p, a, b, "a", root)}${sheet(w, f, q, b, a, "b", root)}</div>
<p class="caution">AI가 한 말이고, 맞는지는 확인하지 않았습니다. 한쪽에만 남았다고 다른 쪽에 없다는 뜻은 아닙니다.</p>
<p class="tip">마음에 걸리는 말을 누르면 노란 줄이 그어집니다. 그 말만 모아 가게나 아는 사람에게 물어볼 글을 만들고, 보낸 주소에도 줄이 함께 갑니다.</p>
<div class="acts"><button class="btn" id="ask">물어볼 글 복사하기</button><button class="plain" id="send">같이 고를 사람에게 보내기</button><p class="say" role="status"></p></div>
<p class="when">${w.sample ? "지어낸 견본입니다. 진짜 자료에는 여기에 잰 주와 GenRank.com 원문이 붙습니다." : `${weekText(w.week)} 주에 잰 답변, GenRank.com에서 <a href="${esc(nameLink(a.slug))}">${esc(names[0])}</a>, <a href="${esc(nameLink(b.slug))}">${esc(names[1])}</a>, <a href="${esc(fieldLink(f.key))}">${esc(f.name)} 분야</a> 보기`}</p></div>
<section class="more-two"><h2>지우는 방법</h2><p>한 이름을 두고 여러 답변이 되풀이한 말을 한 마디로 모읍니다. AI 한 곳이 한 번만 한 말은 싣지 않습니다. 두 이름의 마디를 견주어 글자가 거의 같거나, 사람이 같은 까닭으로 묶어 둔 말이면 양쪽에서 지웁니다. 한 마디 안에 그 이름에만 한 말이 섞여 있으면 겹치는 곳만 지웁니다.</p>
<p>숫자가 다르거나, 한쪽에만 「적다, 어렵다, 않다」 같은 말이 있으면 지우지 않습니다. 고장이나 안전, 회사의 평판을 깎는 말은 처음부터 싣지 않습니다.</p>
<p>${esc(f.name)} ${f.names.length}가지를 두고 AI가 쓴 문장 ${f.names.reduce((n, x) => n + x.sentences, 0)}개를 모으니, 그 가운데 되풀이된 말은 ${f.names.reduce((n, x) => n + x.says.filter((s) => !s.off).length, 0)}마디였습니다. 이름마다 많아야 ${w.rule.says}마디까지만 싣습니다.</p>
<p>먹칠이 GenRank.com의 답변을 읽고 직접 모은 것이며 GenRank.com이 발표한 것이 아닙니다. 이름은 각 회사와 단체의 것이고, 먹칠은 그 어느 곳과도 관계가 없습니다.</p></section>
<script type="application/json" id="pair">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

// 처음 보일 짝 : 지운 말도 남은 말도 넉넉한 둘. 쪽마다 분야 링크에 쓰므로 한 번 고른 것은 적어 둔다
const chosen = new WeakMap();
export function bestPair(f) {
  if (chosen.has(f)) return chosen.get(f);
  let best = [...alive(f).slice(0, 2), -Infinity];
  for (const i of alive(f)) for (const j of alive(f)) if (i < j) {
    const s = overlay(f, i, j).map((x) => [x.filter(gone).length, x.filter((y) => !gone(y)).length]), v = Math.min(3, s[0][0]) + Math.min(3, s[1][0]) + Math.min(3, s[0][1]) + Math.min(3, s[1][1]) - Math.abs(s[0][1] - s[1][1]) * 0.5 - (s.some((x) => !x[0]) ? 3 : 0);
    if (v > best[2]) best = [i, j, v];
  }
  chosen.set(f, best.slice(0, 2)); return chosen.get(f);
}
