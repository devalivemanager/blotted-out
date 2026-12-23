// 친구에게 문제 내기 : 푼 문제 하나, 먼저 보일 답변 한 장, 40자 귀띔 → 주소. 서버도 저장도 없다.
import "./font.js";
import { days, opened, record, store } from "./store.js";
import { readPlay, unseal } from "./seal.js";
import { MAX_HINT, hintLength, hintProblem, pack } from "./gift.js";
import { esc, lineHTML, title, giveText, whenHTML } from "./view.js";
import { send } from "./share.js";
import { josa } from "./josa.js";
document.documentElement.dataset.on = "1"; // 필요한 파일을 다 받았다는 표시
const root = document.body.dataset.root, box = document.querySelector("#give"), ask = document.querySelector("#say"), $ = (s) => box.querySelector(s);

let turn = 0; // 고른 차례. 늦게 온 앞 문제가 지금 문제를 덮지 않게 한다
function choose() {
  turn++;
  const all = store.all(), done = days.filter((d) => opened(d) && record(d, all)?.done).reverse();
  ask.textContent = "직접 푼 문제를 골라 친구에게 냅니다. 처음 보일 답변과 귀띔을 정하면 주소가 나옵니다.";
  box.innerHTML = done.length
    ? `<h2>어느 문제를 낼까요</h2><ul class="links">${done.map((d) => `<li><a href="#${d[0]}">${esc(d[2] ?? record(d, all).question ?? `먹칠 ${d[0]}호`)}</a></li>`).join("")}</ul>`
    : `<h2>먼저 한 문제를 풀어 주세요</h2><p>답을 알아야 귀띔을 적을 수 있어, 푼 문제만 낼 수 있습니다.</p><p><a class="btn" href="${root}">오늘 문제 풀기</a></p>`;
}

// solved : 저장이 막힌 브라우저에서 방금 푼 문제를 바로 낼 때. 기록을 볼 수 없으니 주소로 넘겨받는다
async function make(n, solved) {
  const d = days.find((x) => x[0] === n);
  if (!d || !opened(d) || !(solved || record(d)?.done)) return choose();
  box.innerHTML = `<p class="wait" role="status">문제를 펴는 중입니다</p>`;
  const mine = ++turn, cut = new AbortController(), timer = setTimeout(() => cut.abort(), 15000); let p;
  try { const r = await fetch(`${root}d/${n}.json`, { signal: cut.signal }); if (!r.ok) throw new Error(r.status); p = readPlay(await r.json(), n); }
  catch {
    if (mine !== turn) return;
    box.innerHTML = `<div class="stop" role="alert"><h2>문제를 불러오지 못했습니다</h2><p>인터넷 연결을 확인한 뒤 다시 펴 주세요.</p><button class="btn" id="again">다시 펴기</button></div>`;
    $("#again").onclick = async () => { await make(n, solved); const h = $("h2"); h.tabIndex = -1; h.focus(); }; return;
  } finally { clearTimeout(timer); }
  if (mine !== turn) return;
  const a = unseal(p.sealed, n), names = a.names ?? [a.name];
  ask.textContent = `「${p.question}」${josa(p.question, "을/를").slice(-1)} 냅니다. 답은 ${a.name}입니다. 친구에게는 보이지 않습니다.`;
  // 주소는 처음부터 나와 있다. 귀띔과 첫 장은 고르고 싶은 사람만 고른다. 답변이 다섯 장이나 되므로 보내는 단추를 그 위에 둔다
  const firsts = p.cards.map((c, i) => (c.parts ? i : -1)).filter((i) => i >= 0);
  box.innerHTML = `<h2><label for="hint">귀띔 한마디</label></h2><p id="how">${MAX_HINT}자까지 적습니다. 비워 두어도 됩니다.</p>
<input id="hint" type="text" autocomplete="off" maxlength="120" aria-describedby="how count bad" placeholder="지난번에 네가 말한 그거"><p class="count" id="count"></p><p class="bad" id="bad" role="alert"></p>
<div class="post"><div class="acts"><button class="btn" id="send"></button><a class="plain" id="see">친구가 볼 화면 열기</a><p class="say" role="status"></p></div><p class="url" id="url"></p></div>
<h2 id="h-first">친구가 처음 볼 답변</h2><p>한 장만 고릅니다. 고르면 위의 주소가 바뀝니다.</p><div class="picks" role="radiogroup" aria-labelledby="h-first">${firsts.map((i) => `<label class="sheet"><input type="radio" name="first" value="${i}"${i === firsts[0] ? " checked" : ""}><span class="who">${esc(p.cards[i].ai)}의 답변</span><span class="line">${lineHTML(p.cards[i].parts, i)}</span></label>`).join("")}</div>${whenHTML(p, { ...a, root })}`;
  $("#send").textContent = navigator.share && matchMedia("(pointer: coarse)").matches ? "친구에게 보내기" : "주소 복사하기";
  const kept = history.state?.n === n ? history.state : null; // 친구가 볼 화면을 열었다 돌아와도 적던 것이 남게
  if (kept) { $("#hint").value = kept.hint; const r = $(`input[name=first][value="${kept.first}"]`); if (r) r.checked = true; }
  const refresh = () => {
    const hint = $("#hint").value, bad = hintProblem(hint, names), first = Number($("input[name=first]:checked").value);
    const url = bad ? "" : new URL(`${root}q/${n}/#${pack({ first, hint })}`, location.href).href;
    history.replaceState({ n, first, hint }, "");
    $("#count").textContent = `${hintLength(hint)} / ${MAX_HINT}자`; if ($("#bad").textContent !== bad) $("#bad").textContent = bad;
    $("#hint").setAttribute("aria-invalid", Boolean(bad)); $("#url").textContent = url || "귀띔을 고치면 주소가 나옵니다.";
    $("#send").disabled = !url; $("#see").hidden = !url; $("#see").href = url || "#"; $(".say").textContent = "";
    return url;
  };
  box.oninput = refresh; $("#send").onclick = () => { const url = refresh(); if (url) send(giveText(p), url, $(".say")); };
  refresh();
}
const go = async (moved) => {
  const [n, solved] = location.hash.slice(1).split("-").map(Number); scrollTo(0, 0);
  await (n ? make(n, solved === 1 && !store.ok()) : choose());
  const h = $("h2"); if (moved && h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
};
addEventListener("hashchange", () => go(true)); go(false);
