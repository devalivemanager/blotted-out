// 휴대폰은 보내기 창을, 컴퓨터는 복사를 쓴다. 복사가 막히면 글을 펴서 보여 준다.
import { esc } from "./view.js";
export async function send(text, url, say) {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share(url ? { text, url } : { text }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const all = [text, url].filter(Boolean).join("\n"); // 물어볼 글에는 주소를 붙이지 않는다
  try { await navigator.clipboard.writeText(all); say.textContent = "복사했습니다. 붙여 넣어 보내세요."; }
  catch {
    const rows = Math.min(12, all.split("\n").reduce((n, l) => n + Math.ceil((l.length + 1) / 22), 0)); // 휴대폰 한 줄에 스물두 자쯤 들어간다
    say.innerHTML = `복사하지 못했습니다. 아래에 골라 둔 글을 그대로 복사하세요.<textarea readonly rows="${rows}" aria-label="보낼 글">${esc(all)}</textarea>`;
    const box = say.querySelector("textarea"); box.focus(); box.select();
  }
}
