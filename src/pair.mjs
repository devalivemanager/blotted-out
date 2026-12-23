#!/usr/bin/env node
// 둘 포개기 자료를 만든다 : npm run pair → 사람이 볼 목록, npm run pair -- --ok → 사이트에 싣는다.
// 이름 하나를 두고 여러 답변이 되풀이한 말을 한 마디로 모으고(먹의 뜻은 「같은 말」 하나다), 두 이름을 포개 둘 다에게 한 마디를 찾는다.
// 한 번 나온 말은 싣지 않는다. AI 한 곳이 잘못 안 것일 수 있고, 이름 옆에 사실처럼 남으면 안 된다
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { norm, variants, mentions } from "./mask.mjs";
import { aboutLines } from "./words.mjs";
import { opposed, turned } from "./twins.mjs";
import { inPanel } from "./select.mjs";
import { ADRIFT, ELSE, HARM, LOOSE, TAIL, VAGUE, VERB, apart, clauses, differ, idle, size, tokens, topic, words } from "./speech.mjs";
import { ApiSource, QuotaError, listDir } from "./genrank.mjs";

// answers : 이름을 싣는 데 필요한 답변 수 · by, ais : 한 마디가 나와야 하는 답변 수와 AI 수 · near : 비슷한 말로 묶을 겹침 · tight : 「답변 N편」에 셀 겹침 · same : 둘 다에게 한 말로 볼 겹침
// says, least : 이름마다 싣는 마디의 최대와 최소 · long : 한 마디의 글자 수
export const RULE = { answers: 3, by: 2, ais: 2, near: 0.6, tight: 0.69, same: 0.62, says: 7, least: 3, long: 34 };
// 답변 한 줄에서 읽을 말들. 표는 칸마다 하나씩이고, 칸만으로 뜻이 서지 않으면 머리글을 붙인다(「온수 세척: 미지원」 「문턱: 2cm」).
// 「단점」 아래에 「카펫 청소 성능」이라고만 적은 줄은 그 말만 떼면 잘하는 점으로 읽히므로 「단점:」을 붙인다
const lines = ({ text, con, grid }, mine) => {
  if (!grid) return [con && !/단점|아쉬|약점/.test(text) ? `단점: ${text}` : text];
  const own = grid.some((c) => mentions(c.text, mine)); if (!own) return grid.length === 2 ? [`${grid[0].text}: ${grid[1].text}`] : [];
  return grid.filter((c) => !mentions(c.text, mine)).map((c) => (c.head && VAGUE.test(c.text) ? `${c.head.replace(/[?!.]+$/, "")}: ${c.text}` : c.text));
};
// 한 분야의 질문 결과들에서 이름마다 그 이름을 두고 한 문장을 모은다. alias 는 이름마다 알고 있는 별명
export function gather(results, alias = {}) {
  const out = new Map();
  for (const r of results) {
    const model = Object.fromEntries((r.models ?? []).map((m) => [m.model_id, m.name]));
    for (const x of r.responses) {
      if (x.status !== "ok" || !x.response_text?.trim() || !inPanel(r, x)) continue;
      const seen = [...new Map((x.entities ?? []).map((e) => [norm(e.name), e])).values()], terms = new Map(seen.map((e) => [e.name, [...new Set([e.name, ...(alias[e.name] ?? [])].flatMap(variants))]]));
      for (const e of seen) {
        const mine = terms.get(e.name); if (!mentions(x.response_text, mine)) continue;
        const n = out.get(e.name) ?? { name: e.name, slug: e.slug, terms: mine, answers: 0, said: [] }; out.set(e.name, n); n.answers++;
        const rest = [...terms].filter(([k]) => k !== e.name).flatMap(([, t]) => t).filter((t) => !mine.some((m) => norm(m) === norm(t)));
        for (const u of aboutLines(x.response_text, mine, rest)) for (const s of lines(u, mine)) n.said.push({ s, line: u.text, ai: model[x.model_id] ?? x.model_id, q: r.question.slug, question: r.question.text, at: `${r.question.slug}|${x.model_id}` });
      }
    }
  }
  return out;
}

// 분야 하나 : 이름마다 되풀이한 말과, 두 이름에 겹치는 마디.
// reasons 는 { 까닭: [정규식] } — 낱말이 달라도 같은 까닭이면 둘 다에게 한 말이다(config/reasons.json, 사람이 적는다)
export function field(results, { alias, reasons = {}, rule = RULE } = {}) {
  // 한 마디에 든 까닭과 그 자리. 첫째가 그 마디의 으뜸 까닭이다
  const list = Object.entries(reasons).map(([k, l]) => [k, l.map((x) => new RegExp(x))]), whyOf = (c) => list.flatMap(([k, l]) => { const m = l.map((re) => re.exec(c)).filter(Boolean).sort((a, b) => a.index - b.index); return m.length ? [{ k, at: m.map((x) => [x.index, x.index + x[0].length]) }] : []; }).sort((a, b) => a.at[0][0] - b.at[0][0]);
  const all = [...gather(results, alias).values()], N = all.length, df = new Map();
  for (const n of all) for (const r of new Set(n.said.flatMap((x) => clauses(x.s, n.terms).flatMap((c) => words(c).flatMap((k) => k.r))))) df.set(r, (df.get(r) ?? 0) + 1);
  // 드물게 붙은 말일수록 무겁게 본다. 여러 이름에 붙은 말도 가볍게나마 센다(지워질 말이 바로 그런 말이다). 뻔한 말만 0 에 가깝다
  const wide = (k) => k.r.reduce((a, b) => ((df.get(b) ?? 0) > (df.get(a) ?? 0) ? b : a)), weight = (k) => (idle(k) ? 0.02 : Math.max(0.3, Math.log((N + 0.5) / ((df.get(wide(k)) ?? 1) + 0.01))) * (k.num ? 1.3 : 1));
  const counted = (w) => /\\d|\d/.test(reasons[w].join(" ")); // 까닭에 숫자까지 적어 두었으면 사람이 이미 본 것이라 숫자가 달라도 따지지 않는다
  const total = (l) => l.reduce((s, k) => s + weight(k), 0), setOf = (l) => new Set(l.flatMap((k) => k.r));
  const hit = (k, set) => k.r.some((r) => set.has(r)) || (!k.num && [...set].some((r) => r.length > 1 && !/\d/.test(r) && (k.t.startsWith(r) || k.r.some((q) => q.length > 1 && r.startsWith(q))))); // 「진동」과 「진동식」, 「단풍」과 「단풍길」
  const inside = (l, set) => total(l.filter((k) => hit(k, set))) / (total(l) || 1);
  // 이미 나온 까닭(known)과 낱말(said)에 먹을 칠한 모습. left 는 칠하고 남는 말의 무게(0~1). 한 이름 안의 되풀이를 거를 때도, 두 이름을 포갤 때도 이것을 쓴다
  const heavy = (l) => l.reduce((n, x) => n + (x.k ? weight(x.k) : 0), 0), blot = (a, known, said) => {
    const spans = a.at.filter((w) => known.has(w.k)).flatMap((w) => w.at), at = tokens(a.t).map((x) => ({ ...x, ink: spans.some(([p, q]) => p < x.to && q > x.from) || Boolean(x.k && !idle(x.k) && hit(x.k, said)) }));
    return { at, left: heavy(at.filter((x) => !x.ink)) / (heavy(at) || 1), bare: at.every((x) => x.ink || !x.k || idle(x.k) || TAIL.test(x.k.t)) }; // bare : 남은 것이 「포함됩니다」 같은 말끝뿐인가
  };
  const stray = (c) => ELSE.test(topic(c)); // 다른 모델이나 다른 곳의 이야기로 연 문장
  const names = all.filter((n) => n.answers >= rule.answers).map((n) => {
    const other = (a, b) => apart(a, b) || turned(a, b), odd = (l, set) => l.some((k) => !idle(k) && !VERB.test(k.t) && !hit(k, set)); // 「쇠고기 육수」와 「멸치 육수」
    const bits = n.said.filter((x) => !HARM.test(x.s)).flatMap((x) => clauses(x.s, n.terms).map((t) => { const k = words(t), at = whyOf(t); return { ...x, t, k, set: setOf(k), at, why: at.map((w) => w.k), id: x.at }; })).filter((x) => total(x.k) >= 0.3 && !stray(x.t) && !ADRIFT.test(x.t));
    // 마디마다 둘을 센다. mass 는 비슷한 말을 한 답변(대표를 고를 때), by 와 ais 는 그 말을 거의 그대로 한 답변과 AI(화면에 적을 때). 하나로 세면 「라이다 매핑」이라고만 한 답변까지 「라이다 매핑이 정확하고」라고 말한 것이 된다.
    // 사람이 같은 까닭으로 적어 둔 말(「중저가」와 「가성비가 좋습니다」)은 낱말이 달라도 같은 말로 센다. 그 까닭 말고 다른 말이 붙은 마디에는 그러지 않는다
    const heads = [...new Map(bits.map((x) => [x.t, x])).values()].map((x) => {
      const pure = x.why.length > 0 && blot(x, new Set(x.why), new Set()).bare, thin = x.k.filter((k) => !idle(k)).length < 2 && !x.k.some((k) => k.num);
      // thin : 뜻 있는 낱말이 하나뿐인 말. 「주차가 됩니다」를 「주차가 혼잡합니다」까지 세지 않게 거꾸로도 잰다
      const like = bits.map((y) => (pure && x.why.every((w) => y.why.includes(w)) && !turned(x.t, y.t) && !opposed(x.t, y.t) && (x.why.every(counted) || !differ(x.t, y.t)) ? [1, y] : [other(x.t, y.t) ? 0 : thin ? Math.min(inside(x.k, y.set), inside(y.k, x.set)) : inside(x.k, y.set), y])).filter(([v, y]) => v >= rule.near && !(v < 1 && odd(x.k, y.set) && odd(y.k, x.set)));
      const l = like.filter(([v]) => v >= rule.tight).map(([, y]) => y), mass = new Set(like.map(([, y]) => y.id)).size, by = new Set(l.map((y) => y.id)).size, lone = x.k.filter((k) => like.filter(([, y]) => hit(k, y.set)).length < 2).length, len = size(x.t);
      // 「약 2시간」보다 「왕복 약 2시간」. 다른 답변이 받쳐 주지 않는 낱말(lone)이 붙은 것, 말이 덜 끝난 것, 긴 것은 뒤로 미룬다
      const worth = Math.min(mass, 4) * 2 - (LOOSE.test(x.t) ? 1 : 0) - Math.abs(len - 13) * 0.075 - (x.t.length > rule.long ? 3 : 0) - (x.k.filter((k) => !idle(k)).length < 2 ? 2 : 0) + Math.min(by, 8) * 0.1 - lone * 0.8;
      return { t: x.t, by, ais: new Set(l.map((y) => y.ai)).size, from: { ai: x.ai, q: x.q, question: x.question, s: x.line }, why: x.why, at: x.at, k: x.k, worth };
    }).filter((h) => h.by >= rule.by && h.ais >= rule.ais && size(h.t) >= (LOOSE.test(h.t) ? 9 : 4) && h.t.length <= rule.long + 12).sort((p, q) => q.worth - p.worth || q.by - p.by || q.ais - p.ais);
    // 많이 되풀이되고 읽기 좋은 것부터 고른다. 이미 고른 말에 먹을 칠하면 거의 남지 않는 것은 되풀이라 버린다. 뜻이 맞서거나 숫자가 다르면 따로 싣는다
    const says = [];
    for (const h of heads) { const near = says.filter((s) => !other(h.t, s.t)), { left } = blot(h, new Set(near.flatMap((s) => s.why)), setOf(near.flatMap((s) => s.k))); if (left > 0.65 || (left > 0.4 && !near.some((s) => inside(s.k, setOf(h.k)) >= rule.near))) says.push(h); }
    says.sort((p, q) => q.by - p.by || q.ais - p.ais).splice(rule.says);
    return { name: n.name, slug: n.slug, answers: n.answers, sentences: new Set(n.said.map((x) => `${x.at}|${x.line}`)).size, says };
  }).filter((n) => n.says.length >= rule.least).sort((a, b) => b.answers - a.answers || a.name.localeCompare(b.name, "ko"));
  // 한 마디를 상대의 마디들과 견주어 덮을 자리를 찾는다. 까닭이 같은 자리와 글자가 같은 자리만 덮고, 그 이름에만 한 말은 같은 마디 안에 있어도 남긴다(「10분, 돌 모양 타일 짝 맞추기」에서 10분만)
  // 한 낱말만 바뀐 말은 다른 말이다 : 「쑥 향이 은은하게」와 「귤 향이 은은하게」. 양쪽에 짝 없는 낱말이 하나씩 남으면 같다고 하지 않는다
  const swapped = (a, b) => [[a, b], [b, a]].every(([p, q]) => p.some((k) => !idle(k) && !hit(k, setOf(q)) && !q.some((z) => hit(z, new Set(k.r)))));
  // 임자와 받는 이가 맞바뀐 말 : 「아이가 어른을 이긴다」와 「어른이 아이를 이긴다」
  const role = (k) => (/[을를]$/.test(k.t) ? "o" : /[이가은는]$/.test(k.t) ? "s" : ""), crossed = (a, b) => a.filter((k) => role(k) && b.some((z) => role(z) && role(z) !== role(k) && wide(z) === wide(k))).length > 1;
  const same = {}, covered = (a, them) => {
    const yes = them.map((b, y) => ({ y, b, why: a.why.filter((w) => b.why.includes(w) && (counted(w) || !differ(a.t, b.t))), v: (inside(a.k, setOf(b.k)) + inside(b.k, setOf(a.k))) / 2 })).filter((m) => !turned(a.t, m.b.t) && !opposed(a.t, m.b.t));
    const twin = yes.filter((m) => m.why.length || (!a.why.length && !m.b.why.length && m.v >= rule.same && !apart(a.t, m.b.t) && !swapped(a.k, m.b.k) && !crossed(a.k, m.b.k))).sort((p, q) => q.why.length - p.why.length || q.v - p.v); if (!twin.length) return null;
    const known = new Set(twin.flatMap((m) => m.why)), { at, left, bare } = blot(a, known, setOf(twin.flatMap((m) => m.b.k))), why = a.why.filter((w) => known.has(w)).join(", ");
    // 덮고 남는 것이 「포함됩니다」 같은 말끝뿐이면 통째로 덮는다. 「산책길과 등대가 있어요」의 등대나 「산책길이 가파릅니다」의 가파름이 남으면 그 자리는 남긴다
    if (left <= 0.35 && bare) return [twin[0].y, why];
    const cut = []; let on = false; for (const [i, x] of at.entries()) { const light = !x.k || idle(x.k), ink = x.ink || (light && on && (at.slice(i + 1).find((z) => z.k && !idle(z.k))?.ink ?? true)); if (ink) { if (on) cut.at(-1)[1] = x.to; else cut.push([x.from, x.to]); } on = ink; }
    return cut.length ? [twin[0].y, why, cut] : null;
  };
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const l = [[i, j], [j, i]].flatMap(([p, q], side) => names[p].says.flatMap((a, x) => { const c = covered(a, names[q].says); return c ? [[side, x, ...c]] : []; }));
    if (l.length) same[`${i}-${j}`] = l;
  }
  // 까닭으로 묶을 거리 : 두 이름 이상에 실렸는데 아직 어느 까닭에도 들지 않은 낱말. 사람이 config/reasons.json 을 적을 때 본다
  const seen = new Map(); names.forEach((n, i) => n.says.forEach((s, x) => { for (const { k, ink } of blot(s, new Set(s.why), new Set()).at) if (k && !ink && !idle(k) && !k.num) seen.set(wide(k), (seen.get(wide(k)) ?? new Map()).set(i, x)); }));
  const hints = [...seen].filter(([, m]) => m.size > 1).sort((a, b) => b[1].size - a[1].size).slice(0, 24).map(([w, m]) => ({ w, at: [...m] }));
  return { names: names.map((n) => ({ ...n, says: n.says.map(({ k, at: _, worth: __, ...s }) => s) })), same, hints };
}

// 두 이름을 포갠 결과. 마디마다 상대의 같은 말(twin)과 그 까닭(both), 일부만 덮을 때는 그 자리(cut)를 붙인다. 사람이 빼기로 한 말(off)은 없는 것으로 친다
export function overlay(f, i, j) {
  if (i > j) return overlay(f, j, i).reverse();
  const list = f.same[`${i}-${j}`] ?? [], side = (me, you, n) => f.names[me].says.flatMap((s, x) => {
    if (s.off) return [];
    const m = list.find((l) => l[0] === n && l[1] === x && !f.names[you].says[l[2]].off);
    return [m ? { ...s, twin: f.names[you].says[m[2]], both: m[3], ...(m[4] ? { cut: m[4] } : {}) } : s];
  });
  return [side(i, j, 0), side(j, i, 1)];
}
export const gone = (s) => Boolean(s.twin && !s.cut); // 통째로 덮인 마디
// 짝 · 어느 한쪽이 다 지워진 짝 · 하나도 안 겹친 짝 · 절반 넘게 지워진 짝
export function tally(f) {
  const t = { pairs: 0, bare: 0, none: 0, half: 0 };
  for (let i = 0; i < f.names.length; i++) for (let j = i + 1; j < f.names.length; j++) {
    const both = overlay(f, i, j), [a, b] = both.map((s) => [s.length, s.filter((x) => !gone(x)).length]); t.pairs++;
    if (!a[1] || !b[1]) t.bare++; if (!both.flat().some((x) => x.twin)) t.none++; if (a[1] + b[1] <= (a[0] + b[0]) / 2) t.half++;
  }
  return t;
}

// 덮을 자리를 [ ] 로 묶어 보인다
const inked = (t, cut) => cut.reduceRight((s, [a, b]) => `${s.slice(0, a)}[${s.slice(a, b)}]${s.slice(b)}`, t);
export function reviewText(w) {
  const L = [`# 둘 포개기 확인 목록 — ${w.week} 주${w.sample ? " (견본)" : ""}`, "", "이름마다 답변 두 편 이상, AI 두 곳 이상이 되풀이한 말만 모았다. 뺄 것이 없으면 `npm run pair -- --ok`, 있으면 `--ok --drop=분야:이름번호.말번호,…` 로 싣는다.", "[ ] 는 그 마디에서 덮는 자리다. 뜻이 다른데 함께 지워진 말이 있으면 `config/reasons.json` 의 정규식을 좁힌다. 같은 까닭인데 안 지워진 말은 `config/reasons.json` 에 적고 다시 돌린다. 회사나 상품을 깎아내리는 것으로 읽힐 말은 뺀다.", ""];
  for (const f of w.fields) {
    const t = tally(f), mid = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)] ?? 0; L.push(`## ${f.name} (${f.key}) — 질문 ${f.questions} · 이름 ${f.names.length}(답변 ${mid(f.names.map((n) => n.answers))}편, 문장 ${mid(f.names.map((n) => n.sentences))}개, 되풀이된 말 ${mid(f.names.map((n) => n.says.length))}마디가 가운데값) · 짝 ${t.pairs} · 하나도 안 겹친 짝 ${t.none} · 어느 한쪽이 다 지워진 짝 ${t.bare} · 절반 넘게 지워진 짝 ${t.half}`, "");
    f.names.forEach((n, i) => { L.push(`### ${i}. ${n.name} — 답변 ${n.answers}편, 문장 ${n.sentences}개`); n.says.forEach((s, k) => L.push(`- ${i}.${k} ${s.t} (${s.by}편 · AI ${s.ais}곳)${s.why.length ? ` → ${s.why.join(", ")}` : ""} — ${s.from.ai} 「${s.from.s}」`)); L.push(""); });
    L.push("함께 지워지는 말 :", ...Object.entries(f.same).flatMap(([k, l]) => { const p = k.split("-"); return l.map(([side, x, y, both, cut]) => `- ${f.names[p[side]].name} 「${cut ? inked(f.names[p[side]].says[x].t, cut) : f.names[p[side]].says[x].t}」${cut ? " 일부" : ""} ← ${f.names[p[1 - side]].name} 「${f.names[p[1 - side]].says[y].t}」 (${both || "글자가 겹침"})`); }), "");
    if (f.hints?.length) L.push("까닭으로 묶을 거리(여러 이름에 나왔는데 아직 안 지워지는 말) :", ...f.hints.map((h) => `- ${h.w} : ${h.at.map(([i, x]) => `${f.names[i].name} 「${f.names[i].says[x].t}」`).join(" / ")}`), "");
  }
  return L.join("\n");
}

// 포갤 분야의 질문을 모두 받는다(--fetch). 받은 것은 npm run week 와 같은 자리에 저장돼 서로 다시 받지 않는다. 한도에 걸리면 받은 것까지로 만든다
export async function fetchAll(src, want, keys, log = console.log) {
  src.week ??= await src.latestWeek(); if (!src.week) throw new Error("끝난 측정이 없습니다. 측정이 끝난 뒤 다시 돌리세요");
  try { for (const k of keys) { const list = (await src.questions(k)).filter((q) => q.status === "active" && q.gate?.published !== false).map((q) => q.slug); const lost = list.length - (await src.results(list)).length; log(`${want[k] ?? k} : ${list.length ? `질문 ${list.length}개${lost ? ` 가운데 ${lost}개는 답변을 받지 못했습니다` : ""}` : "읽은 질문이 없습니다. config/fields.json 의 분류 이름을 확인하세요"}, 지금까지 쓴 요청 ${src.spent}건`); } }
  catch (e) { if (!(e instanceof QuotaError)) throw e; log(`도중에 멈췄습니다 : ${e.message} 받은 것까지로 만듭니다. 한도가 돌아오면 같은 명령으로 이어집니다.`); }
  return src.week;
}

// 받아 둔 파일들을 분야마다 나눈다. 질문의 categories 에는 우리가 고른 분야가 아니라 그 아래 분야가 적혀 있을 수 있어, 분야별 질문 목록에 든 것을 먼저 따른다. 차례는 config/fields.json 에 적은 대로다(맨 앞 분야가 처음 펴진다)
export function sort(files, want, week) {
  const home = new Map(files.flatMap((x) => (x.category?.key in want ? (x.questions ?? []).map((q) => [q.slug, x.category.key]) : []))), sets = new Map();
  for (const r of new Map(files.flatMap((x) => x.results ?? []).filter((r) => r.responses && r.week_start === week).map((r) => [r.question.slug, r])).values()) {
    const k = home.get(r.question.slug) ?? r.question.categories?.find((c) => c in want); if (!k) continue;
    const s = sets.get(k) ?? { name: want[k], results: [] }; s.results.push(r); sets.set(k, s);
  }
  return { sets: new Map(Object.keys(want).flatMap((k) => (sets.has(k) ? [[k, sets.get(k)]] : []))), alias: Object.fromEntries(files.flatMap((x) => (x.entity ? [[x.entity.name, x.entity.aliases ?? []]] : []))) };
}

const json = async (f, d) => { try { return JSON.parse(await readFile(f, "utf8")); } catch (e) { if (e.code === "ENOENT" && d !== undefined) return d; throw e; } };
async function main() {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || true]; })), sample = Boolean(arg.sample);
  const reasons = await json("config/reasons.json", {}), want = (await json("config/fields.json")).pairs ?? {};
  let week, alias = {}, sets = new Map();
  if (sample) for (const f of (await readdir("data/sample")).filter((x) => x.startsWith("pair-")).sort()) { const d = await json(`data/sample/${f}`); week = d.week_start; sets.set(d.field.key, { name: d.field.name, results: d.results }); }
  else {
    if (arg.fetch) { const src = new ApiSource({ key: process.env.GENRANK_API_KEY, week: arg.week }); arg.week = await fetchAll(src, want, arg.fetch === true ? Object.keys(want) : String(arg.fetch).split(",")); }
    week = arg.week ?? (await listDir("data/raw")).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().at(-1); if (!week) throw new Error("받아 둔 답변이 없습니다. npm run week 를 먼저 돌리세요");
    const files = await Promise.all((await readdir(`data/raw/${week}`)).filter((f) => f.endsWith(".json")).map((f) => json(`data/raw/${week}/${f}`, {})));
    ({ sets, alias } = sort(files, want, week));
  }
  const drop = new Set(String(arg.drop ?? "").split(",").filter(Boolean)), fields = [...sets].map(([key, s]) => ({ key, name: s.name, questions: s.results.length, ...field(s.results, { alias, reasons: reasons[key] }) })).filter((f) => f.names.length > 1);
  for (const f of fields) f.names.forEach((n, i) => n.says.forEach((s, k) => { if (drop.has(`${f.key}:${i}.${k}`)) s.off = true; }));
  const w = { week, sample, rule: RULE, fields }, name = `${sample ? "sample-" : ""}${week}`, put = arg.ok || sample;
  await mkdir("data/work", { recursive: true }); await writeFile(`data/work/${name}-포갠목록.md`, reviewText(w));
  if (put) { await mkdir("data/pair", { recursive: true }); await writeFile(`data/pair/${name}.json`, JSON.stringify({ ...w, fields: fields.map(({ hints, ...f }) => f) }, null, 1) + "\n"); }
  console.log(`${fields.map((f) => `${f.name} : 이름 ${f.names.length} · 짝 ${tally(f).pairs}`).join(" / ") || "두 편 이상 되풀이된 말이 모자랍니다"} → data/work/${name}-포갠목록.md${put ? `, data/pair/${name}.json` : ""}`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error("멈춤 : " + e.message); process.exit(1); });
