// 풀던 기록과 오늘 날짜. 기록은 이 기기에만 둔다. 저장이 막힌 브라우저에서도 놀이는 된다.
// 모양이 어긋난 기록은 없는 것으로 친다. 그대로 쓰면 다시 열어도 같은 자리에서 멈춘다
const sound = (r) => r && typeof r === "object" && Number.isInteger(r.open) && r.open >= 1 && r.open <= 6 && Array.isArray(r.wrong) && [null, "hit", "miss"].includes(r.done ?? null);
// 같은 문제를 두 탭에서 풀 때 : 먼저 끝낸 기록은 덮지 않고(빠진 이름과 질문만 채운다), 둘 다 푸는 중이면 더 많이 편 쪽을 남긴다
export function merge(old, v) {
  if (!sound(old)) return v;
  if (old.done) return { ...old, name: old.name ?? v.name, question: old.question ?? v.question };
  return !v.done && old.open > v.open ? old : v;
}
export const store = {
  all() { try { return Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem("blotted-out.v1")) ?? {}).filter(([, r]) => sound(r))); } catch { return {}; } },
  // 저장이 되는 브라우저인지
  ok() { try { localStorage.setItem("blotted-out.t", "1"); localStorage.removeItem("blotted-out.t"); return true; } catch { return false; } },
  put(k, v) { try { const all = this.all(); localStorage.setItem("blotted-out.v1", JSON.stringify({ ...all, [k]: merge(all[k], v) })); } catch { /* 저장하지 않고 이어 간다 */ } },
};
// 만든 뒤에 열린 문제는 목록에 슬러그가 없어 번호와 날짜로 찾는다
export const record = (d, all = store.all()) => all[d[3]] ?? (d[1] ? Object.values(all).find((r) => r.n === d[0] && r.date === d[1]) : undefined);
// 새로 읽는다. 끊겨 있으면 브라우저의 오류 화면만 남으므로, 보던 화면을 두고 이어졌을 때 읽는다
export const renew = () => (navigator.onLine === false ? addEventListener("online", () => location.reload(), { once: true }) : location.reload());
export const kst = () => new Date(Date.now() + 9 * 36e5);
export const today = () => kst().toISOString().slice(0, 10); // 탭을 켜 둔 채 자정을 넘기기도 하므로 부를 때마다 다시 잰다
export const opened = (d) => !d[1] || d[1] <= today();
// days : [번호, 여는 날, 질문, 슬러그, 잰 주, 분야 이름, 분야]. 만든 날 아직 열리지 않았던 문제는 분야 이름까지만 있다.
export const days = JSON.parse(document.querySelector("#days").textContent);
