// 둘 포개기 : 마음에 걸리는 말에 줄 긋기, 물어볼 글 만들기, 같이 고를 사람에게 보내기. 그은 줄은 주소의 # 뒤에만 담기고 어디로도 보내지 않는다
import "./font.js";
import { send } from "./share.js";
const $ = (s) => document.querySelector(s), root = document.body.dataset.root, d = JSON.parse($("#pair").textContent), picks = [...document.querySelectorAll(".pick")], say = $("#two .say");
document.documentElement.dataset.on = "1";
const MINE = "blotted-out.two";

const chosen = () => picks.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.k);
const show = () => { const n = chosen().length; $("#ask").textContent = n ? `줄 그은 말 ${n}개로 물어볼 글 복사하기` : "물어볼 글 복사하기"; };
const keep = () => { history.replaceState(null, "", chosen().length ? `#${[d.week, ...chosen()].join(",")}` : location.pathname + location.search); try { sessionStorage.setItem(MINE, location.href); } catch { /* 저장이 막힌 브라우저 */ } };
const mine = () => { try { return sessionStorage.getItem(MINE) === location.href; } catch { return false; } }; // 내가 긋고 새로 고친 것을 남이 보낸 줄이라고 하지 않는다
// #20261220,a0,b2 는 그 주 답변을 보며 보낸 사람이 그은 줄이다. 주가 바뀌면 번호가 가리키는 말도 바뀌므로 긋지 않고 알린다. #~b2 는 내가 한쪽 이름만 바꾸며 들고 온 줄이라 알리지 않는다
const read = () => {
  const own = location.hash.startsWith("#~"), sent = /^#\d{8},/.test(location.hash), old = sent && !location.hash.startsWith(`#${d.week},`), on = new Set(own || (sent && !old) ? location.hash.replace(/^#~?/, "").split(",") : []);
  for (const b of picks) b.setAttribute("aria-pressed", on.has(b.dataset.k));
  $("#got").textContent = old ? "보낸 뒤에 새로 잰 답변으로 바뀌어, 보낸 사람이 그은 노란 줄은 옮기지 못했습니다." : "보낸 사람이 표시한 말에 노란 줄이 있습니다.";
  $("#got").hidden = own || mine() || !(old || chosen().length); if (own) keep(); show();
};
read(); addEventListener("hashchange", read);
for (const b of picks) b.onclick = () => { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); keep(); show(); };
// 이름 하나를 바꾸면 남는 이름에 그은 줄은 들고 간다. 새 쪽에서 그 이름이 앞자리일 수도 뒷자리일 수도 있다(data-stay)
for (const a of document.querySelectorAll(".swap a")) a.onclick = () => {
  const other = a.closest(".swap").dataset.k === "a" ? "b" : "a", on = chosen().filter((k) => k[0] === other).map((k) => a.dataset.stay + k.slice(1));
  a.hash = on.length ? `~${on.join(",")}` : "";
};

// 줄 그은 말이 없으면 남은 말을 모두 담는다. AI 가 한 말이라는 것을 먼저 밝힌다
function question(names, says, keys) {
  const use = (k) => says[k].map((t, x) => [`${"ab"[k]}${x}`, t]).filter(([id, t]) => t && (!keys.length || keys.includes(id))).map(([, t]) => `- ${t.replace(/[.!]+$/, "")}`);
  return names.map((n, k) => [n, use(k)]).filter(([, l]) => l.length).map(([n, l]) => `${n}, AI가 이렇게 말하던데 지금도 맞나요?\n${l.join("\n")}`).join("\n\n");
}
$("#ask").onclick = () => send(question(d.names, d.says, chosen()), "", say);
$("#send").onclick = () => send(`${d.names.join(", ")} 가운데 골라 줘. AI가 둘 다에게 한 말은 지웠어.`, new URL(root + d.path, location.href).href + location.hash, say); // two/ 첫 화면은 주마다 다른 짝을 편다. 보낼 때는 그 짝의 제 주소를 보낸다
