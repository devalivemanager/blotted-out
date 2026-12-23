import "./font.js";
import { unseal, readPlay } from "./seal.js";
import { josa, NTH } from "./josa.js";
import { match } from "./find.js";
import { unpack, order } from "./gift.js";
import { send } from "./share.js";
import { store, record, kst, today, days, opened, renew } from "./store.js";
import { esc, callName, headHTML, sheetHTML, footHTML, basisBlock, saidText, triedHTML, verdict, shareText, playHTML, restHTML, title, whenHTML, wordsHTML, SEAT, factText, askBackHTML, backHTML, backText, missedBy } from "./view.js";

const $ = (s, el = document) => el.querySelector(s), root = document.body.dataset.root, game = $("#game");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
document.documentElement.dataset.on = "1"; // 놀이에 필요한 파일을 다 받았다는 표시. 없으면 첫 HTML 의 스크립트가 다시 열라고 알린다
const wait = (ms) => new Promise((r) => setTimeout(r, calm ? 0 : ms));
// 틀렸을 때와 답을 공개한 뒤에 처음 나오는 글(붓글씨, 굵은 글씨). 글꼴 조각을 미리 받아 두는 데만 쓴다
const TALK = ["첫째 둘째 셋째 넷째 다섯째 여섯째 장에서 맞혔습니다 여섯 장을 다 펴고도 못 맞혔습니다 먹을 씻어 낸 여섯 답변 끼워 본 이름 무엇을 보고 그렇게 말했을까 이어서 풀기", "아닙니다. 여섯 장 가운데 첫째 둘째 셋째 넷째 다섯째 여섯째 장을 폅니다. 마지막 장이었습니다. 한 번 더 누르면 답이 보이고 이 판은 끝납니다. 정말 답 보기 친구에게 이 문제 내기 여섯 곳 모두 가운데 다섯 곳이 답변에 이 이름을 넣었습니다. 복사했습니다. 붙여 넣어 보내세요."];
const big = new Image(); // 답을 공개할 때 쓸 큰 먹. 미리 받아 쥐고 있어야 터널에서 끊겨도 나온다
// 만든 날이 지났거나 이미 푼 문제면 처음 그려진 글을 잠깐 가려 두었다(build-site.mjs 의 EARLY). 새로 그리고 나면 푼다
const shown = () => document.documentElement.classList.remove("stale", "hold");

function choose() {
  const own = Number(document.body.dataset.n);
  if (own) return days.find((d) => d[0] === own) ?? [own, null];
  if (!days.length) return null;
  if (!days[0][1]) return days[Math.floor(kst() / 864e5) % days.length];
  return days.filter((d) => d[1] <= today()).pop() ?? null;
}

// 만든 날의 문제가 머리글과 바닥글에 남아 있으면 못 불러온 문제의 것으로 읽힌다
function blank() {
  const own = Number(document.body.dataset.n);
  $("#head").innerHTML = `<p class="no">하루 한 문제</p><h1>${own ? `먹칠 ${own}호` : "오늘 문제"}</h1>`; $("#foot").innerHTML = footHTML(null);
}
function stop(head, text, act = "") {
  game.innerHTML = `<div class="stop" role="alert"><h2>${head}</h2><p>${text}</p>${act}</div>`; shown();
}

async function start() {
  const d = choose();
  if (!d) return stop("아직 펼 문제가 없습니다", "첫 문제가 올라오면 이 자리에 열립니다.");
  const shut = (date) => { const [, m, x] = date.split("-").map(Number); blank(); stop("아직 열리지 않은 문제입니다", `${m}월 ${x}일 자정에 열립니다.`, `<a class="btn" href="${root}">오늘 문제 풀기</a>`); };
  if (d[1] && d[1] > today()) return shut(d[1]);
  const say = (t) => { const w = $(".wait", game); if (w) w.textContent = t; else game.insertAdjacentHTML("afterbegin", `<p class="wait" role="status">${t}</p>`); }; // 가려 둔 옛 문제 아래에 적으면 화면 밖이라 안 보인다
  const cut = new AbortController();
  const timers = [setTimeout(() => say("문제를 펴는 중입니다"), 700), setTimeout(() => say("인터넷이 느려 조금 더 걸리고 있습니다"), 4000), setTimeout(() => cut.abort(), 15000)];
  let p;
  try {
    p = JSON.parse($("#play")?.textContent ?? "null"); // 만든 날의 문제는 화면에 함께 실려 있어, 더 받지 않고 끝까지 풀 수 있다
    if (p?.n !== d[0]) {
      const r = await fetch(`${root}d/${d[0]}.json`, { signal: cut.signal });
      if (!r.ok) throw new Error(r.status);
      p = readPlay(await r.json(), d[0]);
    }
    if (p.date && p.date > today()) return shut(p.date);
    if (d[1] && !document.body.dataset.n && d[1] < today()) game.insertAdjacentHTML("beforebegin", `<p class="late">오늘 문제가 아직 올라오지 않아 가장 가까운 날의 문제를 폈습니다.</p>`);
    play(p);
  } catch {
    blank(); stop("문제를 불러오지 못했습니다", "인터넷 연결을 확인한 뒤 다시 펴 주세요. 풀던 기록은 이 기기에 남아 있습니다.", `<button class="btn" id="again">다시 펴기</button>`);
    $("#again").onclick = () => { game.innerHTML = `<p class="wait" role="status">문제를 펴는 중입니다</p>`; start(); };
    return;
  } finally { timers.forEach(clearTimeout); }
}

// again : 이미 푼 문제를 친구의 주소로 다시 풀 때. 앞의 기록은 건드리지 않는다
function play(p, again = false) {
  const id = p.slug, st = { open: 1, wrong: [], done: null, ...(again ? {} : store.all()[id]), n: p.n, date: p.date };
  const answer = () => ({ ...unseal(p.sealed, p.n), root }), save = () => { if (!again) store.put(id, st); };
  const mark = () => { st.name = answer().name; st.question = p.question; };
  const gift = document.body.dataset.n ? unpack(location.hash, { cards: p.cards, names: answer().names ?? [answer().name] }) : null;
  if (gift && !gift.broken && st.open === 1 && !st.wrong.length && !st.done) st.first = gift.first;
  const cards = order(p.cards.length, st.first).map((i) => p.cards[i]);
  $("#head").innerHTML = headHTML(p);
  $("#foot").innerHTML = footHTML(p);
  document.title = `${p.question} | 먹칠 ${title(p)}`;
  if (st.done) { mark(); save(); result(p, st, answer(), false); if (gift) friend(gift, () => play(p, true)); return; }

  game.innerHTML = playHTML(p);
  shown(); if (!big.src) big.src = `${root}a/big.svg`;
  const sheets = $(".sheets"), picker = $(".picker"), go = $("#go"), go2 = $("#go2"), q = $("#q"), show = $("#show"), say = (t) => { $(".say").textContent = t; };
  const radios = [...picker.querySelectorAll("input[type=radio]")], low = () => getComputedStyle(picker).position === "fixed"; // 목록이 화면 아래에 붙는 휴대폰 꼴인지
  let fitted, busy = false, sure = false, moved = -1e9;
  const twice = () => performance.now() - moved < 700; // 장이 바뀐 직후 같은 자리에 온 딴 단추를 잘못 누른 것은 치지 않는다
  for (let i = 0; i < st.open; i++) sheets.insertAdjacentHTML("beforeend", sheetHTML(cards[i], i));
  if (gift) friend(gift, null, !again && (st.open > 1 || st.wrong.length > 0));

  const picked = () => p.choices[radios.findIndex((r) => r.checked)];
  // 끼워 읽기 : 고른 이름을 진한 먹 자리마다 받침에 맞는 조사까지 붙여 써 넣는다. 아직 답한 것은 아니다
  const fit = (c) => {
    if (c === fitted) return;
    fitted = c; sheets.classList.toggle("tried", Boolean(c));
    for (const k of sheets.querySelectorAll(".ink.answer")) {
      const i = k.firstElementChild, only = k.classList.contains("only"), name = c ? callName(c) : "", full = c && k.dataset.j ? josa(name, k.dataset.j) : name;
      i.innerHTML = !c ? (only ? "" : SEAT) : only ? esc(full.slice(name.length)) : `<b>${esc(name)}</b>${esc(full.slice(name.length))}`;
      k.setAttribute("aria-label", !c ? (only ? "가려진 조사" : "가려진 이름") : `${full}, 넣어 본 이름`);
      if (c && !calm) i.animate([{ clipPath: "inset(-40% 100% -40% 0)" }, { clipPath: "inset(-40% -10% -40% 0)" }], { duration: 260, easing: "ease-out" });
    }
  };
  // 틀리면 끼운 이름에 붓으로 줄이 그어지고 낱장이 흔들린다(목록의 이름에도 줄이 그어진다). 잠깐 읽을 틈을 두는 것은 움직임을 줄인 사람에게도 같다
  const cross = async (c) => {
    const flag = (on) => { for (const x of [sheets, picker]) x.classList.toggle("wrong", on); }; // 그동안 누르는 것은 받지 않는다(busy, style.css 의 .wrong)
    for (const i of sheets.querySelectorAll(".ink.answer i")) i.classList.toggle("long", i.offsetHeight > 50); // 두 줄로 접힌 긴 이름은 줄마다 긋는다
    radios[p.choices.indexOf(c)].parentElement.classList.add("out"); flag(true); say(`${callName(c)}, 아닙니다. ${turn()}`);
    if (!calm) for (const s of [...sheets.children].filter((x) => x.querySelector(".ink.answer"))) s.animate(["0", "-7px", "6px", "-4px", "2px", "0"].map((x) => ({ transform: `translateX(${x})` })), { duration: 340 });
    await new Promise((r) => setTimeout(r, 1000)); await swallow(); flag(false);
  };
  // 줄이 그어진 이름을 먹이 다시 삼킨다
  const swallow = async () => {
    const run = calm ? [] : [...sheets.querySelectorAll(".ink.answer i")].map((i) => i.animate([{ clipPath: "inset(-40% -10% -40% 0)" }, { clipPath: "inset(-40% -10% -40% 110%)" }], { duration: 280, easing: "ease-in", fill: "forwards" }));
    await Promise.all(run.map((r) => r.finished.catch(() => {}))); fit(undefined); run.forEach((r) => r.cancel());
  };
  const refresh = () => {
    const n = p.cards.length - st.open; $(".rest").innerHTML = restHTML(n);
    sure = false; for (const b of picker.querySelectorAll(".pass")) b.textContent = n ? "다음 장 펴기" : "답 보기";
    radios.forEach((r, i) => { if (st.wrong.includes(p.choices[i])) { r.disabled = true; r.checked = false; r.parentElement.classList.add("out"); } });
    const c = picked(), name = c && callName(c);
    picker.classList.toggle("has", Boolean(c)); show.textContent = c ? "다른 이름" : "이름 고르기";
    go.disabled = !c;
    go.textContent = go2.textContent = c ? `${name.length > 9 ? "고른 이름으로" : josa(name, "으로/로")} 답하기` : "이름을 골라 주세요";
    fit(c); trim();
  };
  // 글씨를 키웠거나 눕힌 화면에서 「○○으로 답하기」가 세 줄이 되면 붓 자국 밖으로 나간다. 그때는 짧게 적는다
  const trim = () => { for (const b of [go, go2]) { const r = document.createRange(); r.selectNodeContents(b); if (picked() && new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 2) b.textContent = "답하기"; } };
  const fold = (on) => { picker.classList.toggle("open", on); document.body.classList.toggle("picking", on); show.setAttribute("aria-expanded", on); trim(); };
  // 휴대폰에서는 고르는 동안 읽던 장을 화면 맨 위에 붙이고, 목록은 그 아래 남은 자리만 쓴다. 끼운 문장이 늘 보여야 한다
  let reading; // 고르는 동안 읽고 있는 장
  const room = (px) => picker.style.setProperty("--room", `${Math.round(px)}px`), glide = calm ? "auto" : "smooth";
  const least = () => $(".send", picker).offsetHeight + 120; // 접기 줄, 이름 한 줄, 답하기가 들어갈 만큼. 낮은 화면이나 크게 확대한 화면에서도 답하기가 잘리지 않게
  // 이름 고르기를 눌렀을 때 붙일 장 : 검은 칸이 있는 장 가운데 지금 가장 많이 보이는 것. 그 이름을 말하지 않은 장을 붙이면 끼운 이름이 하나도 안 보인다
  const seen = () => { const h = innerHeight, part = (s) => { const r = s.getBoundingClientRect(); return Math.min(1, Math.round(((Math.min(r.bottom, h) - Math.max(r.top, 0)) / r.height) * 10) / 10); }; return [...sheets.children].filter((s) => s.querySelector(".ink.answer")).reverse().sort((a, b) => part(b) - part(a))[0] ?? sheets.lastElementChild; };
  const open = (sheet = seen()) => {
    reading = sheet; fold(true);
    const h = window.visualViewport?.height ?? innerHeight, top = sheet.getBoundingClientRect().top + scrollY - 14;
    if (low()) { room(Math.max(h * 0.4, least(), h - sheet.offsetHeight - 64)); scrollTo({ top, behavior: glide }); }
    else if (go.getBoundingClientRect().bottom > h) scrollTo({ top, behavior: glide }); // 눕힌 휴대폰
  };
  // 긴 이름을 끼우면 문장이 한두 줄 는다. 그만큼 목록을 낮춘다. 고를 때마다 목록이 오르내리지 않게 줄이기만 한다
  const settle = () => {
    if (!low()) { // 목록이 옆에 늘 떠 있는 화면. 끼운 문장이 화면 밖이면 그 장을, 아니면 답하기를 보이게 한다
      const s = seen(), r = s.getBoundingClientRect();
      return (r.top < 0 || r.bottom > innerHeight ? s : go).scrollIntoView({ block: "nearest", behavior: glide });
    }
    if (!picker.classList.contains("open") || !reading) return;
    const h = window.visualViewport?.height ?? innerHeight, need = h - reading.offsetHeight - 26;
    if (picker.offsetHeight > need) room(Math.max(least(), need));
  };
  const finish = (how) => { fold(false); st.done = how; mark(); save(); result(p, st, answer(), true); };
  const filter = () => {
    let n = 0;
    radios.forEach((r, i) => { const ok = !q || match(p.choices[i], q.value); r.parentElement.hidden = !ok; n += ok; if (!ok && r.checked) { r.checked = false; refresh(); } }); // 화면에 없는 이름으로 답이 나가지 않게
    $(".none", picker).hidden = n > 0;
  };
  // 장을 넘길 때는 적는 것(advance)이 먼저고 화면(unfold)이 나중이다. 연출 도중에 닫거나 새로 열어도 틀린 것이 기록에 남는다
  const advance = () => { moved = performance.now(); if (st.open < p.cards.length) st.open++; else { st.done = "miss"; mark(); } save(); };
  const turn = () => (st.done ? "마지막 장이었습니다." : `여섯 장 가운데 ${st.open < p.cards.length ? NTH[st.open - 1] : "마지막"} 장을 폅니다.`);
  function unfold() {
    if (st.done) return finish(st.done);
    for (const r of radios) r.checked = false;
    fold(false); refresh();
    sheets.insertAdjacentHTML("beforeend", sheetHTML(cards[st.open - 1], st.open - 1));
    const s = sheets.lastElementChild;
    s.classList.add("fresh");
    s.tabIndex = -1; s.focus({ preventScroll: true }); // 누른 단추가 숨거나 꺼지므로 새 장으로 옮긴다
    s.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    paint(s, false);
  }
  const reply = async () => {
    const c = picked();
    if (!c || busy || twice()) return;
    if (c === answer().name) return finish("hit");
    busy = true; st.wrong.push(c); advance(); if (q) q.value = ""; filter();
    await cross(c); busy = false; unfold();
  };

  picker.addEventListener("change", () => { if (busy) return; refresh(); settle(); });
  sheets.addEventListener("click", (e) => {
    const k = e.target.closest(".ink");
    if (!k || busy) return;
    if (!k.classList.contains("answer")) return say("옅은 칸은 답이 아닌 말을 가린 곳입니다. 검은 칸을 눌러 이름을 넣어 보세요.");
    open(k.closest(".sheet"));
    if (!low()) (radios.find((r) => r.checked) ?? radios.find((r) => !r.disabled))?.focus();
  });
  q?.addEventListener("input", filter);
  q?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault(); // 막지 않으면 같은 엔터가 옮겨 간 단추까지 눌러 확인 없이 답이 나간다
    const left = radios.filter((r) => !r.disabled && !r.parentElement.hidden);
    if (left.length === 1) { left[0].checked = true; refresh(); go.focus(); }
  });
  show.onclick = () => { if (busy || twice()) return; open(); $("#hide").focus({ preventScroll: true }); };
  $("#hide").onclick = () => { fold(false); show.focus({ preventScroll: true }); };
  picker.addEventListener("keydown", (e) => { if (e.key === "Escape" && picker.classList.contains("open")) { fold(false); show.focus({ preventScroll: true }); } });
  for (const b of picker.querySelectorAll(".pass")) b.onclick = () => {
    if (busy || twice()) return;
    if (st.open < p.cards.length || sure) { advance(); say(turn()); return unfold(); }
    sure = true; moved = performance.now(); say("한 번 더 누르면 답이 보이고 이 판은 끝납니다."); for (const x of picker.querySelectorAll(".pass")) x.textContent = "정말 답 보기";
  };
  go.onclick = go2.onclick = reply;
  refresh();
  if (st.open === 1 && !st.wrong.length) paint(sheets.firstElementChild, true);
  // 이름을 끼울 때, 틀렸을 때, 답을 공개할 때 쓰는 글자의 글꼴 조각은 놀이가 뜬 다음 한가할 때 받아 둔다. 터널에서 끊겨도 글씨가 섞이지 않게
  const ahead = () => {
    if (document.documentElement.classList.contains("nofont")) return setTimeout(ahead, 400); // 첫 화면의 글꼴이 먼저다(font.js)
    const a = answer(), names = p.choices.join("").slice(0, 400);
    for (const [face, t] of [['400 30px "Blotted Brush"', names + a.name + TALK[0]], ['700 20px "Blotted Pen"', names + TALK[1] + factText(a)[0]], ['400 18px "Blotted Pen"', JSON.stringify(a)]]) document.fonts?.load(face, t).catch(() => {});
  };
  setTimeout(ahead, 1800);
}

// 친구가 낸 문제임을 알리고 귀띔을 보인다. 귀띔은 남이 적은 글이라 글자로만 넣는다(textContent)
function friend(gift, retry, midway) {
  $("#gift")?.remove();
  game.insertAdjacentHTML("afterbegin", `<div class="gift" id="gift"><p>${gift.broken ? "친구가 낸 문제입니다. 주소가 잘렸거나 바뀌어 귀띔은 읽지 못했습니다." : gift.hint ? "친구가 낸 문제입니다. 귀띔은 친구가 적었습니다." : "친구가 낸 문제입니다."}</p>${gift.hint ? `<p class="hint"></p>` : ""}${retry ? `<p>이미 푼 문제라 답을 폈습니다. 먼저 푼 기록은 그대로 둡니다.</p><button class="btn" id="retry">처음부터 풀기</button>` : ""}${midway ? "<p>풀던 문제라 펴 둔 장은 그대로 두었습니다.</p>" : ""}</div>`);
  if (gift.hint) $("#gift .hint").textContent = gift.hint;
  if (retry) $("#retry").onclick = () => { document.body.classList.remove("done"); retry(); scrollTo(0, 0); const h = $("#head h1"); h.tabIndex = -1; h.focus({ preventScroll: true }); };
}

// 붓이 이름을 하나씩 지운다. 붓은 처음 여는 장에서만 보인다.
async function paint(sheet, withBrush) {
  const inks = [...sheet.querySelectorAll(".ink")];
  if (calm || !inks.length) return;
  for (const k of inks) k.classList.add("wet");
  let b;
  if (withBrush) {
    b = $("#brush")?.content.firstElementChild.cloneNode(true); // 붓은 첫 HTML 에 함께 실려 있어 따로 받지 않는다
    if (b) { b.setAttribute("class", "brush"); b.setAttribute("aria-hidden", "true"); sheet.append(b); }
  }
  await wait(withBrush ? 350 : 260);
  // 붓은 작게, 낮게 눕혀 잡는다. 세워 잡으면 낱장 위의 설명을 지나가며 가린다. 들어오고 나갈 때도 글 위로 올라가지 않는다
  const each = withBrush ? Math.min(420, 1400 / inks.length) : 260, held = "rotate(32deg) scale(.74)";
  let from = { transform: `translate(${sheet.clientWidth * 0.7}px,-110px) ${held}`, opacity: 0 }, last = 0;
  for (const k of inks) {
    const o = { duration: each, easing: "cubic-bezier(.5,.05,.3,1)", fill: "both" };
    if (b) {
      const s = sheet.getBoundingClientRect(), r = k.getBoundingClientRect();
      const y = r.top - s.top + r.height * 0.55 - 182, x0 = r.left - s.left - 8, x1 = r.right - s.left - 6;
      const to = { transform: `translate(${x0}px,${y - 4}px) ${held}`, opacity: 1 }; last = y;
      await b.animate([from, to], { duration: 180, easing: "ease-in-out", fill: "forwards" }).finished;
      from = { transform: `translate(${x1}px,${y - 4}px) ${held} rotate(-2deg)`, opacity: 1 };
      b.animate([to, { transform: `translate(${(x0 + x1) / 2}px,${y + 4}px) ${held} rotate(3deg)`, opacity: 1 }, from], o);
    }
    await k.animate([{ clipPath: "inset(-20% 105% -20% -5%)" }, { clipPath: "inset(-20% -5% -20% -5%)" }], { ...o, pseudoElement: "::after" }).finished;
    k.classList.remove("wet");
  }
  if (b) {
    await b.animate([from, { transform: `translate(${sheet.clientWidth}px,${last - 30}px) ${held}`, opacity: 0 }], { duration: 360, easing: "ease-in", fill: "forwards" }).finished;
    b.remove();
  }
}

// 먹을 물에 씻는다 : 큰 붓 자국이 얼룩을 따라 녹아 없어진다.
async function wash(box) {
  const c = $("canvas", box);
  if (!big.src) big.src = `${root}a/big.svg`;
  try { if (calm) throw 0; await Promise.race([big.decode(), new Promise((_, no) => setTimeout(no, 1000))]); } catch { box.classList.add("inked"); return c.remove(); } // 먹 그림이 늦으면 기다리지 않고 이름을 보인다
  const w = (c.width = Math.min(760, Math.round(c.clientWidth))), h = (c.height = Math.round((c.clientHeight * w) / c.clientWidth)), g = c.getContext("2d");
  g.drawImage(big, 0, 0, w, h); box.classList.add("inked");
  const src = g.getImageData(0, 0, w, h), out = g.createImageData(w, h), noise = new Float32Array(w * h);
  const grid = (s) => {
    const gw = Math.ceil(w / s) + 2, v = Float32Array.from({ length: gw * (Math.ceil(h / s) + 2) }, Math.random), ease = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const i = Math.floor(x / s), j = Math.floor(y / s), a = ease(x / s - i), b = ease(y / s - j), k = j * gw + i;
      return (v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + gw] * (1 - a) + v[k + gw + 1] * a) * b;
    };
  };
  const wide = grid(70), mid = grid(22), fine = grid(6);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) noise[y * w + x] = 0.55 * wide(x, y) + 0.3 * mid(x, y) + 0.15 * fine(x, y);
  await wait(420);
  const t0 = performance.now(), long = 1500;
  await new Promise((done) => {
    const step = (now) => {
      const t = Math.min(1, Math.max(0, now - t0) / long), edge = t * 1.35 - 0.2;
      for (let i = 0, k = 0; i < noise.length; i++, k += 4) {
        const d = Math.min(1, Math.max(0, (noise[i] - edge) / 0.2));
        out.data[k] = 26 + 60 * (1 - d); out.data[k + 1] = 32 + 60 * (1 - d); out.data[k + 2] = 35 + 58 * (1 - d);
        out.data[k + 3] = src.data[k + 3] * (d < 1 ? d * d * 0.85 : 1);
      }
      g.putImageData(out, 0, 0);
      if (t < 1) requestAnimationFrame(step); else done();
    };
    requestAnimationFrame(step);
  });
  c.remove();
}

async function result(p, st, a, fresh) {
  const mine = store.all(), left = days.filter((d) => d[0] !== p.n && opened(d) && !record(d, mine)?.done), others = left.slice(-3).reverse(), hours = 23 - kst().getUTCHours();
  const soon = days.find((d) => d[1] && d[1] === new Date(kst().getTime() + 864e5).toISOString().slice(0, 10));
  const next = p.sample ? "" : !soon ? `<p>다음 문제를 준비하고 있습니다.</p>` : `<p>${soon[5] ? `내일은 ${esc(soon[5])} 문제입니다. ` : "다음 문제는 "}자정에 열립니다. ${hours ? `${hours}시간 남짓 남았습니다.` : "한 시간이 채 남지 않았습니다."}</p>`;
  const seen = order(p.cards.length, st.first).map((i) => sheetHTML(p.cards[i], i, a.inks[i] ?? [])).join("");
  const shelf = p.field && days.some((d) => d[6] === p.field.key); // 분야 쪽은 지은 날까지 열린 문제로만 짓는다. 미리 올려 둔 문제가 그 분야의 첫 문제면 아직 쪽이 없다
  // 고른 적이 있으면 그 AI, 없으면 가장 많이 빠뜨린 AI 부터 보인다
  let mineAi = ""; try { mineAi = localStorage.getItem("blotted-out.ai") ?? ""; } catch { /* 저장이 막힌 브라우저 */ }
  if (!p.cards.some((c) => c.ai === mineAi)) mineAi = p.cards.map((c) => c.ai).reduce((x, y) => (missedBy(a, y).length > missedBy(a, x).length ? y : x));
  game.innerHTML = `<div class="end">
<section class="won" tabindex="-1" aria-label="답"><h2>${verdict(st)}</h2><p>AI가 가장 많이 말한 이름은</p>
<div class="name"><b>${esc(a.name)}</b><canvas aria-hidden="true"></canvas></div>
<div class="acts"><a class="plain" href="${root}give/#${p.n}${store.ok() ? "" : "-1"}">친구에게 이 문제 내기</a><button class="plain" id="share">기록 공유하기</button>${p.sample ? "" : `<a class="plain" href="${esc(p.link)}">GenRank.com에서 이 질문 보기</a>`}<p class="say" role="status"></p></div>
${askBackHTML(p, a, mineAi)}
${others.length ? `<p class="onward">이어서 풀기 <a href="${root}q/${others[0][0]}/">${esc(others[0][2] ?? `먹칠 ${others[0][0]}호`)}</a></p>` : ""}${next}
${wordsHTML(a)}</section>
<section><h2>먹을 씻어 낸 여섯 답변</h2><p class="fact">${saidText(a)}</p><div class="strips">${seen}</div>${whenHTML(p, a)}</section>
${triedHTML(a, st.wrong)}
<section>${basisBlock(a, p)}</section>
<section class="more"><h2>이어서 풀기</h2>${others.length ? "" : `<p>지금까지 열린 문제를 모두 풀었습니다.</p>`}<ul class="links">${others.map((d) => `<li><a href="${root}q/${d[0]}/">${esc(d[2] ?? `먹칠 ${d[0]}호`)}</a></li>`).join("")}</ul><p class="acts">${shelf ? `<a class="plain" href="${root}c/${encodeURIComponent(p.field.key)}/">${esc(p.field.name)} 문제 모두 보기</a>` : ""}<a class="plain" href="${root}past/">지난 문제 모두 보기</a>${document.body.dataset.alone ? `<a class="plain" href="${root}alone/">한 곳에만 물으면 놓치는 이름</a>` : ""}${document.body.dataset.twins ? `<a class="plain" href="${root}twins/">이름만 다른 두 문장 읽기</a>` : ""}${document.body.dataset.ics && !/KAKAOTALK/i.test(navigator.userAgent) ? `<a class="plain" href="${root}daily.ics">한 달 동안 아침 8시에 알림 받기(달력 파일)</a>` : ""}</p></section></div>`;
  shown(); $("#foot").innerHTML = footHTML(p, true);
  document.body.classList.add("done");
  $("#share").onclick = () => send(shareText(p, st), new URL(`${root}q/${p.n}/`, location.href).href, $(".won .acts .say"));
  for (const r of game.querySelectorAll(".back input")) r.onchange = () => { mineAi = r.value; $("#back").innerHTML = backHTML(p, a, mineAi); $(".back .say").textContent = ""; try { localStorage.setItem("blotted-out.ai", mineAi); } catch { /* 저장하지 않고 이어 간다 */ } };
  if ($("#copy-back")) $("#copy-back").onclick = () => send(backText(p, a, mineAi), "", $(".back .say"));
  for (const b of game.querySelectorAll(".words button")) b.onclick = () => {
    const on = b.getAttribute("aria-expanded") !== "true";
    for (const o of game.querySelectorAll(".words button")) { const yes = on && o === b; o.setAttribute("aria-expanded", yes); $(`#${o.getAttribute("aria-controls")}`).hidden = !yes; }
  };
  if (!fresh) { $(".name", game).classList.add("inked"); return $("canvas", game).remove(); }
  scrollTo({ top: 0, behavior: "auto" });
  $(".won").focus({ preventScroll: true });
  game.classList.add("washing");
  await wash($(".name"));
  game.classList.remove("washing");
}

// 첫 화면 아래의 앞 문제는 답이 드러나 있다. 풀어 본 적 있는 사람이 아직 안 푼 문제면 다시 덮는다(처음 온 사람에게는 본보기로 펴 둔다)
const last = $("#last"), past = store.all(), ago = last && days.find((d) => d[0] === Number(last.dataset.n));
if (ago && choose()?.[0] === ago[0]) last.remove(); // 견본은 날마다 문제가 돌아, 지은 날의 앞 문제가 오늘 문제가 되기도 한다. 그러면 답이 바로 아래에 드러난다
else if (ago && Object.keys(past).length && !record(ago, past)?.done) {
  const box = $(".open", last); box.hidden = true;
  last.insertAdjacentHTML("beforeend", `<div class="veil"><p>아직 안 푼 문제라 답을 덮어 두었습니다.</p><p class="acts"><a class="btn" href="${root}q/${ago[0]}/">이 문제 풀기</a><button class="plain">답 보기</button></p></div>`);
  $(".veil button", last).onclick = () => { box.hidden = false; $(".veil", last).remove(); };
}

// 탭을 켜 둔 채 자정을 넘겼으면, 다 푼 화면은 새로 펴고 풀던 중이면 새 문제가 열렸다고만 알린다. 오늘 열린 문제가 정말 있을 때만(견본은 날짜 없이 날마다 바뀐다)
const born = today();
document.addEventListener("visibilitychange", () => {
  if (document.hidden || today() === born) return;
  if (!$(".picker") || document.body.classList.contains("done")) return renew();
  if (!$("#next-day") && days.some((d) => !d[1] || d[1] === today())) game.insertAdjacentHTML("beforebegin", `<p class="late" id="next-day">새 문제가 열렸습니다. <a href="${root}">오늘 문제 풀기</a></p>`);
});

// 뒤로 왔을 때 브라우저가 옛 화면을 그대로 살려 내면, 방금 푼 문제가 「이어서 풀기」에 남아 있다
addEventListener("pageshow", (e) => { if (e.persisted && document.body.classList.contains("done")) renew(); });
// 같은 탭에서 친구의 주소로 바뀌면 처음부터 다시 편다
addEventListener("hashchange", () => location.reload());
start();
