// 보관함과 분야마다 열리는 쪽 : 만들 때 적어 둔 목록에 이 기기의 기록과 그 뒤에 열린 문제를 더한다.
import "./font.js";
import { days, opened, record, renew, store, today } from "./store.js";
import { readPlay } from "./seal.js";
import { pastHTML, pastSay } from "./view.js";
document.documentElement.dataset.on = "1"; // 필요한 파일을 다 받았다는 표시
const root = document.body.dataset.root, box = document.querySelector("#past"), say = document.querySelector("#say");

function draw(list) {
  const all = store.all(), mine = Object.fromEntries(list.map((d) => [d[0], record(d, all)]));
  box.innerHTML = pastHTML(list, root, mine, today(), document.body.dataset.sample === "1");
  if (list.length) say.textContent = pastSay(list, mine);
}
const field = document.body.dataset.field, list = days.filter((d) => opened(d) && (!field || d[6] === field)).reverse(); // 만든 뒤에 열린 문제는 분야 쪽에는 다시 만들 때 실린다
draw(list);
// 만든 뒤에 열린 문제는 질문이 비어 있다. 자료 파일에서 읽어 채우고, 못 읽으면 번호만 남긴다.
const late = list.filter((d) => !d[3]);
if (late.length) {
  await Promise.all(late.map(async (d) => {
    try { const r = await fetch(`${root}d/${d[0]}.json`); if (r.ok) { const p = readPlay(await r.json(), d[0]); d[2] = p.question; d[3] = p.slug; d[4] = p.week; } } catch { /* 번호로 보인다 */ }
  }));
  draw(list);
}
// 풀고 뒤로 돌아오면 브라우저가 옛 화면을 그대로 살려 내기도 한다
addEventListener("pageshow", (e) => { if (e.persisted) draw(list); });
// 자정을 넘긴 탭으로 돌아오면 새로 열린 문제까지 다시 읽는다
const born = today(); document.addEventListener("visibilitychange", () => { if (!document.hidden && today() !== born) renew(); });
