// 정답 정하기 · 낼 수 있는 문제인지 가르기
import { norm, sameName } from "./mask.mjs";

// 재는 여섯 곳에 든 AI 의 답변인지. 무게가 0 인 곳(빠졌거나 시험 중인 곳)은 셈하지 않는다
export const inPanel = (result, r) => { const m = result.models?.find((x) => x.model_id === r.model_id); return !m || m.weight === undefined || m.weight > 0; };

// 「AI가 가장 많이 말한 이름」 = 이번 주 답변에 그 이름을 넣은 AI 수가 가장 많은 이름. 같은 수가 둘이면 버린다.
export function countNames(result) {
  const seen = new Map();
  for (const r of result.responses) {
    if (r.status !== "ok" || !inPanel(result, r)) continue;
    for (const id of new Set((r.entities ?? []).map((e) => e.id))) {
      const e = r.entities.find((x) => x.id === id);
      const v = seen.get(id) ?? { id, slug: e.slug, name: e.name, ais: [] };
      v.ais.push(r.model_id); seen.set(id, v);
    }
  }
  return [...seen.values()].sort((a, b) => b.ais.length - a.ais.length || a.name.localeCompare(b.name, "ko"));
}

export function judge(result, fields, { minAis = 5, needAnswers = 6 } = {}) {
  const ok = result.responses.filter((r) => r.status === "ok" && r.response_text?.trim() && inPanel(result, r));
  const q = result.question;
  const keys = (q.categories ?? []).join(" ").toLowerCase();
  const ban = fields.banKeys.find((k) => keys.includes(k));
  if (ban) return { ok: false, why: `빼기로 한 분야(${ban})` };
  const asked = (fields.okWords ?? []).reduce((t, w) => t.split(w).join(" "), q.text), word = fields.banWords.find((w) => asked.includes(w)) ?? (fields.banPatterns ?? []).map((r) => new RegExp(r).exec(asked)?.[0]).find(Boolean);
  if (word) return { ok: false, why: `빼기로 한 말이 질문에 있음(${word})` };
  if (q.status && q.status !== "active") return { ok: false, why: "더 묻지 않는 질문" };
  if (q.region_id) return { ok: false, why: "지역 질문" };
  if (ok.length !== needAnswers) return { ok: false, why: `답변이 ${ok.length}곳(여섯 곳이어야 함)` };
  const names = countNames(result);
  if (!names.length) return { ok: false, why: "이름이 나온 답변이 없음" };
  if (names[1] && names[0].ais.length === names[1].ais.length) return { ok: false, why: `동률(${names[0].name} · ${names[1].name}, ${names[0].ais.length}곳씩)` };
  if (names[0].ais.length < minAis) return { ok: false, why: `가장 많이 나온 이름도 ${names[0].ais.length}곳뿐` };
  if (norm(q.text).includes(norm(names[0].name))) return { ok: false, why: "질문에 정답이 들어 있음" };
  return { ok: true, answer: names[0], names };
}

export const bannedType = (type, fields) => !!type && fields.banTypes.some((t) => type.toLowerCase().includes(t));

// 고를 이름 목록 : 같은 분야 이름을 가나다순으로. 순서가 순위를 알려 주지 않게 한다.
// 휴대폰에서 문장을 가리지 않고 한눈에 고를 수 있는 만큼만(스물넷)
// 답변에 나온 이름(names)을 많이 나온 차례로 먼저 쓰고, 열둘이 안 될 때만 분야 순위의 이름으로 채운다. 순위만 보고 채우면 물고기 문제에 앵무새가 줄줄이 선다.
// 한 이름이 다른 이름에 들어 있으면(「북한산」과 「북한산 둘레길」, 「코카틸」과 「왕관앵무(코카틸)」) 먼저 든 것만 남기고, 이름이 아니라 길 안내나 창구인 것은 뺀다
const NOT_NAME = /➔|→|~|예약\s?시스템|공단$|\s입구/;
export function choiceList(answer, names, ranked, related, max = 16, fill = 12) {
  const out = new Map([[norm(answer.name), answer.name]]);
  const block = new Set(related.map(norm));
  const put = (x, limit) => {
    const n = norm(x.name);
    if (!n || block.has(n) || out.size >= limit || NOT_NAME.test(x.name) || n.length > 30) return;
    if ([...out].some(([k, name]) => k.includes(n) || n.includes(k) || sameName(x.name, name))) return; // 「○○」와 「○○ 플러스」, 같은 이름의 다른 표기가 함께 있으면 억울하다
    out.set(n, x.name);
  };
  for (const x of names) put(x, max);
  for (const x of ranked) put(x, fill);
  return [...out.values()].sort((a, b) => a.localeCompare(b, "ko"));
}
