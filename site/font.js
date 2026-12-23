// 글꼴 조각이 하나씩 바뀌며 글자가 뒤섞여 보이지 않게, 이 화면에 필요한 조각을 다 받은 다음 한꺼번에 바꾼다.
// 처음 온 사람만 겪는다(한 번 받으면 브라우저에 남는다). 표시는 첫 HTML 의 스크립트가 붙인다(build-site.mjs 의 EARLY)
const h = document.documentElement;
if (h.classList.contains("nofont")) {
  const twin = document.querySelector("main").cloneNode(true); // 보이지 않는 사본에 진짜 글꼴을 입히면, 쓰인 글자가 든 조각만 받는다
  twin.className = "fitting"; twin.setAttribute("aria-hidden", "true"); twin.inert = true;
  for (const e of twin.querySelectorAll("input")) e.remove();
  for (const e of twin.querySelectorAll("[id]")) e.removeAttribute("id");
  document.body.append(twin); void twin.offsetHeight;
  const done = () => { h.classList.remove("nofont"); twin.remove(); try { localStorage.setItem("blotted-out.f", "1"); } catch { /* 저장이 막혀도 놀이는 된다 */ } };
  // 브라우저는 글꼴을 조금 늦게 부르기 시작한다. 부르기 전의 「다 받음」에 속지 않게 잠깐 두었다가 본다. 늦어도 3.5초면 바꾼다
  const end = performance.now() + 3500, nap = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
  (async () => { await nap(80); while (document.fonts && performance.now() < end) { await Promise.race([document.fonts.ready, nap(end - performance.now())]); await nap(40); if (document.fonts.status === "loaded") break; } done(); })();
}
// 다 열리고 나면 미뤄 둔 아래쪽 글도 그린다(style.css 의 .whole). 화면을 통째로 찍거나 인쇄해도 빈칸이 없다
const whole = () => setTimeout(() => h.classList.add("whole"), 600);
if (document.readyState === "complete") whole(); else addEventListener("load", whole);
