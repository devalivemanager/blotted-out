#!/usr/bin/env node
// 한 곳에만 물으면 : 여섯 AI 가 말한 이름이 얼마나 갈리는지 센다. 받아 둔 답변만 읽으므로 열쇠가 필요 없다 : npm run facts → data/facts/<주>.json
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { inPanel } from "./select.mjs";
import { listDir } from "./genrank.mjs";
import { norm, variants, mentions } from "./mask.mjs";

export const MANY = 3; // 「여럿이 말한 이름」으로 칠 AI 수
// 같은 이름을 달리 적은 것은 하나로 모은다. 이름 목록에서 빠졌어도 답변 글에 있으면 그 AI 도 말한 것으로 친다. 그러지 않으면 「이 AI 는 말하지 않았다」가 거짓이 된다
export function gather(responses) {
  const groups = [], keysOf = (name) => [...new Set([name, ...variants(name)].map(norm).filter((k) => k.length > 1))];
  for (const r of responses) for (const e of r.entities ?? []) {
    const keys = keysOf(e.name); if (!keys.length) continue;
    let g = groups.find((x) => x.ids.has(e.id) || keys.some((k) => x.keys.has(k)));
    if (!g) groups.push((g = { name: e.name, slug: e.slug, ids: new Set(), keys: new Set(), terms: new Set(), ais: new Set() }));
    g.ids.add(e.id); keys.forEach((k) => g.keys.add(k)); [e.name, ...variants(e.name)].forEach((t) => g.terms.add(t)); g.ais.add(r.model_id);
  }
  for (const g of groups) for (const r of responses) if (!g.ais.has(r.model_id) && mentions(r.response_text, [...g.terms])) g.ais.add(r.model_id);
  return groups;
}
// 그 이름을 줄여 부른 듯한 말이 답변에 있는 AI. 「베타피쉬」를 「베타」라고만 적었으면 말했다고 세지도, 빠뜨렸다고 하지도 않는다
const hinted = (g, r) => { const t = norm(r.response_text); return [...g.keys].some((k) => t.includes(k.slice(0, /^[가-힣]/.test(k) ? 2 : 4))); };
// 문제 하나에 붙일 것 : 나온 이름 수, 한 곳만 말한 이름 수, 세 곳 이상이 말한 이름과 그 AI
export function heardOf(responses, model, most = 12) {
  const all = gather(responses), many = all.filter((g) => g.ais.size >= MANY).sort((a, b) => b.ais.size - a.ais.size || a.name.localeCompare(b.name, "ko"));
  return { total: all.length, solo: all.filter((g) => g.ais.size === 1).length, many: many.slice(0, most).map((g) => ({ name: g.name, slug: g.slug, ais: [...g.ais].map((m) => model[m] ?? m), near: responses.filter((r) => !g.ais.has(r.model_id) && hinted(g, r)).map((r) => model[r.model_id] ?? r.model_id) })) };
}

const genrank = (c) => /^https?:\/\/(?:www\.)?genrank\.com\//.test(c?.url ?? "");
// 한 주의 답변 전체에서 센다. 여섯 곳이 모두 이름을 말한 질문만 쓴다
export function weekFacts(results, week) {
  const asked = [], pairs = new Map(), names = new Map(), loop = new Map(); let total = 0, solo = 0;
  for (const q of results) {
    const rs = q.responses.filter((r) => r.status === "ok" && inPanel(q, r) && r.entities?.length); if (q.week_start !== week || rs.length !== 6) continue;
    for (const m of q.models) names.set(m.model_id, m.name);
    const all = gather(rs), one = all.filter((g) => g.ais.size === 1).length, first = rs.map((r) => { const e = [...r.entities].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))[0]; return all.find((g) => g.ids.has(e.id)); });
    total += all.length; solo += one; asked.push({ q: q.question.slug, question: q.question.text, names: all.length, solo: one, first: new Set(first).size === 1 ? first[0].name : "" });
    const ids = rs.map((r) => r.model_id).sort();
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => { const x = all.filter((g) => g.ais.has(a)), both = x.filter((g) => g.ais.has(b)).length, any = x.length + all.filter((g) => g.ais.has(b)).length - both; pairs.set(`${a}|${b}`, [...(pairs.get(`${a}|${b}`) ?? []), any ? both / any : 0]); }));
    for (const r of rs) { const hit = (r.citations ?? []).filter(genrank); if (hit.length) loop.set(r.model_id, [...(loop.get(r.model_id) ?? []), { q: q.question.slug, question: q.question.text, same: hit.some((c) => new URL(c.url).pathname.endsWith(`/q/${q.question.slug}`)) }]); }
  }
  const mean = (l) => l.reduce((x, y) => x + y, 0) / l.length, [top] = [...loop].sort((a, b) => b[1].length - a[1].length);
  return {
    week, questions: asked.length, names: total, solo,
    pairs: [...pairs].map(([k, l]) => { const [a, b] = k.split("|"); return { a: names.get(a) ?? a, b: names.get(b) ?? b, share: Math.round(mean(l) * 100) }; }).sort((x, y) => y.share - x.share),
    agree: asked.filter((x) => x.first).map(({ q, question, first }) => ({ q, question, name: first })),
    split: [...asked].sort((a, b) => b.solo / b.names - a.solo / a.names || b.names - a.names).slice(0, 12).map(({ q, question, names, solo }) => ({ q, question, names, solo })),
    loop: top ? { ai: names.get(top[0]) ?? top[0], questions: top[1].length, same: top[1].filter((x) => x.same).length, list: top[1].filter((x) => x.same).slice(0, 12).map(({ q, question }) => ({ q, question })) } : null,
  };
}

async function main() {
  const week = process.argv[2] ?? (await listDir("data/raw")).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().at(-1); if (!week) throw new Error("받아 둔 답변이 없습니다. npm run week 를 먼저 돌리세요");
  const found = new Map(); for (const f of (await listDir(`data/raw/${week}`)).filter((x) => x.endsWith(".json"))) for (const r of JSON.parse(await readFile(`data/raw/${week}/${f}`, "utf8")).results ?? []) if (r?.responses) found.set(r.question.slug, r);
  const out = weekFacts([...found.values()], week); if (!out.questions) throw new Error(`${week} 주에 여섯 곳이 모두 답한 질문이 없습니다`);
  await mkdir("data/facts", { recursive: true }); await writeFile(`data/facts/${week}.json`, JSON.stringify(out, null, 1) + "\n");
  console.log(`질문 ${out.questions}개, 이름 ${out.names}개 가운데 한 곳만 말한 이름 ${out.solo}개 → data/facts/${week}.json`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error("멈춤 : " + e.message); process.exit(1); });
