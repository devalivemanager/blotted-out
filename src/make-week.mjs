#!/usr/bin/env node
// 한 주 문제 만들기 : 읽기 → 고르기 → 가리기 → 새는지 세기 → 사람이 볼 목록 쓰기. 사이트에는 승인한 문제만 나간다(approve.mjs).
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { ApiSource, SampleSource, QuotaError } from "./genrank.mjs";
import { judge, bannedType, choiceList, inPanel } from "./select.mjs";
import { pickClues, quoteOf } from "./clue.mjs";
import { heardOf } from "./alone.mjs";
import { wordsByName, tellTale, maybeWords } from "./words.mjs";
import { crumbs, inspect, visible, maskText, norm, paired, variants, mentions, misspelt, sameName } from "./mask.mjs";

export const NEED = { main: 7, spare: 14 };
const TYPE = { portal: "포털과 블로그", social: "소셜 미디어", community: "커뮤니티", directory: "장소 리뷰 모음", shopping: "쇼핑몰", media: "언론 매체", reference: "백과와 참고 자료", public: "공공 기관", other: "그 밖의 사이트" };
const json = async (f, d) => { try { return JSON.parse(await readFile(f, "utf8")); } catch (e) { if (e.code === "ENOENT" && d !== undefined) return d; throw e; } };

// 같은 글인지 보는 열쇠 : 주소에서 꼬리표(utm 등)와 # 뒤, 끝 빗금을 뗀다. 주소도 제목도 없으면 세지 않는다
const bare = (h) => h.toLowerCase().replace(/^(?:www|m)\./, "").replace(/\.$/, "");
const pageKey = (c) => { try { const u = new URL(c.url); for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|ref$)/.test(k)) u.searchParams.delete(k); return bare(u.hostname) + u.pathname.replace(/\/$/, "") + u.search; } catch { return c.url || (c.title ? `${c.domain ?? ""}|${c.title}` : null); } };
const siteHost = (u) => { try { return bare(new URL(/^https?:/i.test(u) ? u : `https://${u}`).hostname); } catch { return ""; } };
const hostOf = (c) => siteHost(c.domain || c.url || "");
// 어디 글인지도 제목도 모르는 근거는 보일 것이 없어 세지 않는다
const usable = (c) => !!c && !!pageKey(c) && !!(hostOf(c) || c.title);
// 여럿이 함께 쓰는 곳의 주소는 그 이름만의 사이트가 아니다
const HUBS = "instagram.com facebook.com fb.com youtube.com youtu.be twitter.com x.com tiktok.com threads.net threads.com naver.com naver.me kakao.com daum.net tistory.com brunch.co.kr google.com goo.gl apple.com coupang.com 11st.co.kr gmarket.co.kr auction.co.kr ssg.com lotteon.com kurly.com musinsa.com oliveyoung.co.kr ohou.se amazon.com wikipedia.org namu.wiki notion.so notion.site github.com github.io linktr.ee litt.ly lit.link inpock.co.kr beacons.ai band.us t.me linkedin.com bit.ly catchtable.co.kr oopy.io vercel.app netlify.app pages.dev web.app myshopify.com pinterest.com blog.me postype.com wix.com itch.io epicgames.com tmon.co.kr sixshop.com godomall.com weibo.com line.me campsite.gg mystrikingly.com diningcode.com camfit.co.kr boardgamegeek.com linktree.com discord.gg discord.com modoo.at cafe24.com imweb.me wixsite.com wordpress.com blogspot.com medium.com velog.io steampowered.com steamcommunity.com playstation.com nintendo.com wadiz.kr tumblbug.com yes24.com aladin.co.kr kyobobook.co.kr interpark.com yanolja.com goodchoice.kr visitkorea.or.kr".split(" ");
const SHARED = { test: (h) => HUBS.some((s) => h === s || h.endsWith("." + s)) };
export const MAX_SOURCES = 8;
// 어느 글을 어느 AI 가 근거로 달았나. 여럿이 함께 단 글부터, 많아도 여덟 편까지만 보인다
export function basisTable(responses, model, site = []) {
  const m = new Map();
  for (const r of responses) if (r.status === "ok") for (const c of (r.citations ?? []).filter(Boolean)) {
    const k = pageKey(c), host = hostOf(c); if (!usable(c)) continue;
    const e = m.get(k) ?? { domain: host, title: "", kind: c.type ? (TYPE[c.type] ?? TYPE.other) : "", own: site.some((s) => host === s || host.endsWith("." + s)), ais: [] };
    if (!e.title && c.title) e.title = c.title.slice(0, 60);
    const ai = model[r.model_id] ?? r.model_id; if (!e.ais.includes(ai)) e.ais.push(ai);
    m.set(k, e);
  }
  const all = [...m.values()].sort((a, b) => b.ais.length - a.ais.length || a.domain.localeCompare(b.domain));
  return { list: all.slice(0, MAX_SOURCES), total: all.length, shared: all.filter((s) => s.ais.length > 1).length, own: all.filter((s) => s.own).length, hasSite: site.length > 0, citing: new Set(all.flatMap((s) => s.ais)).size };
}

// 고를 이름 가운데 답변에 나온 것마다, 한 곳이 그 이름을 두고 한 짧은 문장. 틀리게 고른 사람에게 답을 공개한 뒤에만 보인다.
// 이름 목록(says)에서 빠졌어도 글에 있으면 나온 이름이다. 여기 없는 이름은 화면에서 「여섯 답변 어디에도 없다」고 하므로 글까지 찾아본다. known 은 [{ name, slug }]
export function triedNames(answer, choices, known, answers, all) {
  const out = {};
  for (const { name, slug } of known) if (name !== answer && choices.includes(name) && !out[name]) {
    const terms = variants(name), heard = answers.filter((a) => a.says.includes(name) || mentions(a.text, terms)); if (!heard.length) continue;
    const said = heard.map((a) => ({ ai: a.ai, q: quoteOf(a.text, terms, all.filter((n) => !terms.includes(n))) })).find((y) => y.q);
    out[name] = { slug, ...(said ? { ai: said.ai, line: said.q.line } : {}) };
  }
  return out;
}

// 두 문장이 얼마나 같은 말인지 : 이어진 두 글자 묶음이 겹치는 비율
const gramsOf = (c) => { const s = visible(c.parts).replace(/[^가-힣0-9]/g, ""); return new Set([...s].slice(1).map((x, i) => s[i] + x)); };
const near = (a, b) => { let n = 0; for (const g of a) if (b.has(g)) n++; return n / Math.max(1, Math.min(a.size, b.size)); };

// 보기 이름을 가져올 분야. home 은 우리가 물은 분야다. 질문에 그보다 좁은 분야가 적혀 있으면 그쪽을 쓰고, 넓은 분야만 적혀 있으면 쓰지 않는다(「상품」 전체에서 이름이 섞여 나온다)
export const narrow = (list, home) => (home ? (list ?? []).filter((c) => c === home || c.startsWith(`${home}-`)).sort((a, b) => b.length - a.length)[0] ?? home : list?.[0]);
export async function buildPuzzle(result, src, fields, extra, words = { stop: [], drop: {}, hada: [] }, home) {
  const v = judge(result, fields);
  if (!v.ok) return { drop: v.why };
  if (norm(v.answer.name).length < 2) return { drop: "이름이 한 글자라 가려도 새기 쉬움" };
  const detail = await src.entity(v.answer.id);
  if (!detail) return { drop: "이름 정보를 읽지 못해 실존 인물인지, 별명이 무엇인지 알 수 없음" };
  if (bannedType(detail?.type, fields)) return { drop: `실존 인물 등 빼기로 한 종류(${detail.type})` };
  const site = detail?.website ? [siteHost(detail.website)].filter((h) => h && !SHARED.test(h)) : [];
  const stem = site.map((h) => h.split(".")[0]).filter((h) => h.length >= 3);
  const uniq = (list, not = []) => list.filter((x, i) => x && norm(x).length && list.findIndex((y) => y && norm(y) === norm(x)) === i && !not.some((y) => norm(y) === norm(x)));
  // self 는 그 이름을 부르는 말(이름 · 별명과 그 여러 꼴), rel 은 이름은 아니지만 답을 알려 주는 말(회사 · 공식 주소 · 광고 문구)
  // 질문에 이미 보이는 회사 이름은 숨길 것이 아니다(「닌텐도 스위치 게임 추천해 줘」). 정답 이름의 한 조각이거나 사람이 더한 가림 말이면 숨긴다
  const given = result.question.text, told = (extra[v.answer.name] ?? []).flatMap(variants), open = (x) => norm(given).includes(norm(x)) && !told.includes(x) && !norm(v.answer.name).includes(norm(x));
  // 답변이 이름을 달리 적었으면(「마그나타일」) 그것도 그 이름이다. 가리지 않으면 답이 그대로 보인다
  const key = narrow(result.question.categories, home), few = await src.ranked(key), ranked = few.length < 12 && home && key !== home ? [...few, ...(await src.ranked(home)).filter((x) => !few.some((y) => norm(y.name) === norm(x.name)))] : few, listed = result.responses.flatMap((r) => (r.entities ?? []).map((e) => e.name));
  // 이름의 여러 꼴 가운데 다른 물건의 이름이기도 한 것은 뺀다. 「닌텐도 스위치 2」에서 번호를 뗀 「닌텐도 스위치」, 「젤다의 전설: …」의 앞쪽은 딴 작품도 부르는 말이라, 정답의 이름으로 치면 딴 작품의 설명이 단서가 된다
  const base = [v.answer.name, ...(detail?.aliases ?? [])].filter(Boolean), same = (l, x) => l.some((n) => norm(n) === norm(x)), rivals = [...listed, ...ranked.map((x) => x.name)].filter((n) => !same(base, n)), series = base.flatMap((n) => { const two = n.split(/\s*[:：]\s*/); return two.length > 1 ? variants(two[0]) : []; }).filter((x) => !same(base, x));
  const okay = result.responses.filter((r) => r.status === "ok" && inPanel(result, r)), text = okay.map((r) => r.response_text).join("\n"), mine = base.flatMap(variants).filter((x) => same(base, x) || (!same(rivals, x) && !same(series, x))), known = [...mine, ...paired(text, mine).filter((x) => !same(rivals, x) && !same(series, x))], odd = misspelt(text, known);
  const self = uniq([...known, ...odd]), rel = uniq([...[detail?.parent?.name, ...site, ...stem, ...series.filter((x) => !same(rivals, x))].filter(Boolean).flatMap(variants).filter((x) => !open(x)), ...told], self), names = [...self, ...rel];
  // 이름 목록에서는 빠졌지만 글에 나온 같은 분야의 이름도 다른 이름이다. 가리지 않으면 그 이름의 글이 정답의 단서로 섞인다
  const alone = (text, name) => maskText(text, { answer: variants(name), other: [...names, ...listed].filter((x) => norm(x) !== norm(name)) }).some((p) => p.ink === "answer");
  const missed = [...new Set(ranked.map((x) => x.name))].filter((n) => norm(n).length > 1 && !listed.includes(n) && !names.some((a) => norm(a) === norm(n)) && !norm(given).includes(norm(n)) && okay.some((r) => mentions(r.response_text, variants(n)) && alone(r.response_text, n)));
  const groups = [...new Set([...listed, ...missed])].filter((n) => !names.some((a) => norm(a) === norm(n))).map((name) => ({ name, terms: uniq(variants(name), names) })).filter((g) => g.terms.length), others = groups.flatMap((g) => g.terms);
  const model = Object.fromEntries(result.models.map((m) => [m.model_id, m.name]));
  const cards = [], problems = [], doubts = [...odd.map((n) => `정답을 달리 적은 것으로 보고 함께 가림 : ${n}`), ...missed.map((n) => `이름 목록에는 없지만 글에 나온 이름(다른 이름으로 가림) : ${n}`)], found = [];
  for (const r of result.responses) {
    if (r.status !== "ok" || !inPanel(result, r)) continue;
    const ai = model[r.model_id] ?? r.model_id;
    const named = v.answer.ais.includes(r.model_id);
    const cites = new Set((r.citations ?? []).filter(usable).map(pageKey).filter(Boolean));
    const basis = { total: cites.size };
    if (!named) {
      // 이름 목록에는 없지만 글에는 이름이 있으면 「나오지 않습니다」가 거짓이 된다
      if (maskText(r.response_text, { answer: self }).some((p) => p.ink === "answer") || (r.entities ?? []).some((e) => sameName(e.name, v.answer.name))) return { drop: `${ai} 의 글에는 이름이 있는데 이름 목록에는 빠져 있음` };
      // 이름 목록에서 빠지고 글에는 줄여 부른 이름만 있을 수 있다(「교촌은」). 사람이 보게 올린다
      const bits = crumbs(maskText(r.response_text, { answer: self, other: others }), self, given); for (const w of [...bits.hard, ...bits.soft]) doubts.push(`${ai} : 이름이 없다고 적는데 줄여 부른 듯한 말이 있음 : ${w}`);
      cards.push({ ai, named, parts: null, full: null, basis }); continue;
    }
    const list = pickClues(r.response_text, self, others, { rel, given, stop: words.stop }).filter((c) => !inspect(c.parts, { answer: names, other: others, self, given }).leaks.length).slice(0, 6);
    if (!list.length) { problems.push(`${ai} : 쓸 만한 짧은 문장이 없음`); continue; }
    found.push({ ai, named, basis, list });
  }
  // 고를 문장이 적은 AI 부터, 이미 고른 장과 덜 겹치는 문장을 쓴다. 여섯 장이 같은 말을 되풀이하면 새로 얻는 것이 없다
  const used = [];
  for (const f of [...found].sort((a, b) => a.list.length - b.list.length)) {
    const worth = (c) => c.score - 60 * Math.max(0, ...used.map((u) => near(u.grams, gramsOf(c)))), c = f.list.reduce((a, b) => (worth(b) > worth(a) ? b : a)), twin = used.find((u) => near(u.grams, gramsOf(c)) > 0.55);
    if (twin) doubts.push(`단서끼리 비슷함 : ${twin.ai}, ${f.ai}`);
    used.push({ ai: f.ai, grams: gramsOf(c) });
    doubts.push(...inspect(c.parts, { answer: names, other: others, self, given }).doubts.map((x) => `${f.ai} : ${x}`), ...c.glued.map((x) => `${f.ai} : 이름에 붙은 말까지 덮음 : ${x}`));
    const versus = /보다|(?<![가-힣])달리(?![가-힣])|반면|비해|비하면|대신/.exec(visible(c.parts)); if (versus) doubts.push(`${f.ai} : 견주는 말이 있음(누구 이야기인지) : ${versus[0]}`);
    const placed = /(?<!\d)\d{1,3}\s?위(?![가-힣]{2})|\d등|순위/.exec(visible(c.parts)); if (placed) doubts.push(`${f.ai} : 순위를 말하는 글 : ${placed[0]}`);
    f.c = c;
  }
  const answers = okay.map((r) => ({ ai: model[r.model_id] ?? r.model_id, text: r.response_text, says: [...(r.entities ?? []).map((e) => (e.id === v.answer.id ? v.answer.name : e.name)), ...missed.filter((n) => alone(r.response_text, n))] }));
  for (const { ai, named, basis, c } of found) cards.push({ ai, named, parts: c.parts, inks: c.inks, full: c.text, basis, weight: tellTale(c.parts.map((p) => p.t ?? " ").join(""), answers, { names: self, rel, others, stop: words.stop, hada: words.hada }) * 6 + (visible(c.parts).match(/\d+/g)?.length ?? 0) * 3 + c.score / 20 });
  if (cards.length !== 6) return { drop: `단서가 ${cards.length}장뿐(${problems.join(", ") || "답변 부족"})` };
  // 덜 드러나는 문장부터 : 다른 이름 이야기에도 나온 말로만 된 문장이 먼저, 이 이름에만 나온 말이 많은 문장이 나중. 이름을 말하지 않은 AI 는 맨 끝에 「그 이름이 없다」는 사실 자체를 단서로 준다
  cards.sort((a, b) => (a.named ? 0 : 1) - (b.named ? 0 : 1) || a.weight - b.weight);
  const choices = choiceList(v.answer, v.names, ranked, names);
  if (choices.length < 8) return { drop: `고를 이름이 ${choices.length}개뿐` };
  if (maskText(given, { answer: names }).some((p) => p.ink === "answer")) return { drop: "질문 글에 답을 알려 주는 말이 있음" };
  const conf = { question: result.question.text, stop: words.stop, drop: words.drop[v.answer.name] ?? [], pick: words.pick?.[v.answer.name] ?? [], hada: words.hada }, said = wordsByName(answers, { names: self, rel, groups, ...conf });
  const maybe = maybeWords(answers.filter((a) => a.says.includes(v.answer.name)), { names: self, rel, others, ...conf }).filter((x) => !said.some((y) => y.w === x.w));
  return {
    puzzle: {
      slug: result.question.slug, question: result.question.text, category: key, week: result.week_start,
      link: `https://www.genrank.com/ko-kr/q/${result.question.slug}`,
      answer: { name: v.answer.name, slug: v.answer.slug, count: v.answer.ais.length, of: answers.length },
      choices, cards: cards.map(({ weight, ...c }) => c), sources: basisTable(result.responses.filter((r) => inPanel(result, r)), model, site), words: said, heard: heardOf(okay, model), tried: triedNames(v.answer.name, choices, [...v.names, ...ranked], answers, [...self, ...others]), names,
    },
    problems, doubts: [...new Set(doubts)], maybe,
  };
}

export async function makeWeek({ src, week, fields, extra, words, used = [], keys, want = NEED.main + NEED.spare, log = console.error }) {
  const got = [], dropped = [];
  const answers = new Set(used.map((u) => norm(u.answer))), slugs = new Set(used.map((u) => u.slug));
  const queues = [], from = new Map(); let stopped = "";
  const quota = (e) => { if (!(e instanceof QuotaError)) throw e; stopped = e.message; }; // 한도에 걸리면 지금까지 만든 것을 돌려준다
  for (const k of keys) try {
    const list = await src.questions(k); if (!list.length) log(`${k} : 읽은 질문이 없습니다. config/fields.json 의 분류 이름을 확인하세요`);
    const qs = list.filter((q) => q.status === "active" && !slugs.has(q.slug)).sort((a, b) => (b.rank?.score ?? 0) - (a.rank?.score ?? 0));
    const field = { key: k, name: (await src.fieldName(k)) || k };
    for (const q of qs) if (!from.has(q.slug)) from.set(q.slug, field);
    queues.push(qs.map((q) => q.slug));
  } catch (e) { quota(e); break; }
  // 분야를 돌아가며 뽑아 한 주에 같은 분야가 몰리지 않게 한다
  for (let round = 0; !stopped && got.length < want && queues.some((q) => q.length); round++) try {
    const pick = queues.map((q) => q.shift()).filter(Boolean);
    for (const r of await src.results(pick)) {
      if (got.length >= want) break;
      if (r.week_start !== week) { dropped.push({ slug: r.question.slug, question: r.question.text, why: `측정 주가 다름(${r.week_start})` }); continue; }
      const b = await buildPuzzle(r, src, fields, extra, words, from.get(r.question.slug)?.key);
      if (b.drop) dropped.push({ slug: r.question.slug, question: r.question.text, why: b.drop });
      else if (answers.has(norm(b.puzzle.answer.name))) dropped.push({ slug: r.question.slug, question: r.question.text, why: "이미 낸 정답" });
      else { answers.add(norm(b.puzzle.answer.name)); b.puzzle.field = from.get(r.question.slug); got.push(b); }
    }
    log(`${round + 1}번째 바퀴 : 문제 ${got.length}개 · 버림 ${dropped.length}개 · 쓴 요청 ${src.spent}건`);
  } catch (e) { quota(e); }
  return { got, dropped, stopped };
}

export function reviewText({ week, label, got, dropped }) {
  const L = [`# 사람이 확인할 목록 — ${week} 주${label === "sample" ? " (견본 자료)" : ""}`, "",
    "■ = 정답을 가린 자리와 다른 이름을 가린 자리. 문장만 읽고 답이 바로 드러나거나 어색하면 승인하지 않는다.",
    "승인 : `npm run approve -- <주> <번호,번호>` · 더 가릴 말 : `config/mask-extra.json` 에 적고 다시 만든다.", ""];
  got.forEach((g, i) => {
    const p = g.puzzle;
    L.push(`## ${i + 1}. ${p.question}`, "", `- 정답 : **${p.answer.name}** (${p.answer.of}곳 중 ${p.answer.count}곳) · 분야 ${p.category} · 고를 이름 ${p.choices.length}개`, `- 원문 : ${p.link}`, `- 가린 말 : ${p.names.join(", ")}`,
      `- 자동 검사 : ${g.problems.length ? "✕ " + g.problems.join(" / ") : "새는 이름 0"}`, "");
    p.cards.forEach((c, k) => L.push(`${k + 1}. ${c.ai} — ${c.parts ? visible(c.parts) : "(이 AI 의 답변에는 그 이름이 없음)"}`));
    const own = p.sources.list.filter((x) => x.own).map((x) => x.domain); if (own.length) L.push("", `- [ ] 공식 사이트로 본 곳(그 이름만의 사이트가 맞는지) : ${[...new Set(own)].join(", ")}`);
    L.push("", p.words.length ? "늘 붙는 말(뻔하거나 이름과 상관없으면 `config/words.json` 의 drop 에 적고 다시 만든다) :" : "늘 붙는 말 : 없음", ...p.words.map((w) => `- [ ] **${w.w}** (${w.only ? "여섯 답변에서 이 이름 이야기에만 나옴" : w.also.length ? `${w.also.map((o) => `${o.name} 「${o.s.join("")}」`).join(", ")} 에도 나옴` : "다른 데에도 나오지만 누구 이야기인지 가르지 못함"}) — ${w.by.map((b) => `${b.ai} 「${b.s.join("")}」`).join(" / ")}`));
    if (g.maybe?.length) L.push(`- 네 곳 이상이 썼지만 저절로는 못 고른 말(넣으려면 \`config/words.json\` 의 pick 에 적는다) : ${g.maybe.map((x) => `${x.w}(${x.n}곳)`).join(", ")}`);
    const said = Object.entries(p.tried).filter(([, t]) => t.line); if (said.length) L.push("", "답변에 나온 다른 이름(틀리게 고른 사람에게 답 공개 뒤에 보임) :", ...said.map(([n, t]) => `- [ ] ${n} — ${t.ai} 「${t.line}」`));
    L.push("", g.doubts.length ? "볼 것 :" : "볼 것 : 없음", ...g.doubts.map((d) => `- [ ] ${d}`), "");
  });
  L.push("## 버린 질문", "", ...(dropped.length ? dropped.map((d) => `- ${d.question} — ${d.why}`) : ["없음"]), "");
  return L.join("\n");
}

// 다 돌린 뒤 알릴 것. 한도에 걸려 멈춘 것이면 문제가 모자란 까닭은 분야가 아니므로 분야를 늘리라고 하지 않는다
export function notice({ label, safe, stopped }) {
  const want = NEED.main + NEED.spare;
  if (stopped) return `⚠ 도중에 멈췄습니다 : ${stopped} 받은 것은 저장해 두었으니, 한도가 돌아오면 같은 명령을 다시 돌려 이어 가세요. 일요일에 새 측정이 끝나면 새 주로 처음부터 다시 받습니다.`;
  return label === "api" && safe < want ? `⚠ ${want}개에 ${want - safe}개 모자랍니다. config/fields.json 의 분야를 늘리세요.` : "";
}

const kstDay = () => new Date(Date.now() + 9 * 3600e3).getUTCDay();

// 이미 낸 문제와 예비로 승인한 문제의 정답은 다시 내지 않는다. 지금 만드는 주의 것은 셈하지 않는다(새는 이름을 고쳐 같은 주를 다시 만들 수 있어야 한다)
async function usedBefore(week, dir = "data/approved") {
  let files = []; try { files = (await readdir(dir)).filter((f) => f.endsWith(".json")); } catch (e) { if (e.code !== "ENOENT") throw e; }
  const weeks = await Promise.all(files.map((f) => json(`${dir}/${f}`)));
  return weeks.filter((w) => !w.sample && w.week !== week).flatMap((w) => w.puzzles.map((p) => ({ slug: p.slug, answer: p.answer.name })));
}
async function main() {
  const arg = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || true]; }));
  const fields = await json("config/fields.json"), extra = (await json("config/mask-extra.json")).terms, words = await json("config/words.json");
  let src, week, keys;
  if (arg.source === "api") {
    if (kstDay() === 0 && !arg.sunday) throw new Error("일요일은 순위를 새로 재는 날이고 한도도 줄어듭니다. 월요일에 돌리세요.");
    src = new ApiSource({ key: process.env.GENRANK_API_KEY, week: arg.week });
    week = arg.week ?? (src.week = await src.latestWeek()); keys = fields.allow;
  } else { src = new SampleSource(); week = await src.latestWeek(); keys = await src.keys(); }
  if (!week) throw new Error("끝난 측정이 없습니다. 측정이 끝난 뒤 다시 돌리세요.");
  const used = await usedBefore(week);
  const { got, dropped, stopped } = await makeWeek({ src, week, fields, extra, words, used: src.label === "sample" ? [] : used, keys });
  const safe = got.filter((g) => !g.problems.length);
  await mkdir("data/work", { recursive: true });
  const name = `${src.label === "sample" ? "sample-" : ""}${week}`;
  await writeFile(`data/work/${name}.json`, JSON.stringify({ week, sample: src.label === "sample", madeAt: new Date().toISOString(), puzzles: got.map((g) => ({ ...g.puzzle, blocked: g.problems.length > 0 })) }, null, 1));
  await writeFile(`data/work/${name}-확인목록.md`, reviewText({ week, label: src.label, got, dropped }));
  console.log(`문제 ${got.length}개(바로 볼 수 있는 것 ${safe.length}개) · 버림 ${dropped.length}개 · 볼 것 ${got.reduce((n, g) => n + g.doubts.length, 0)}건 · 요청 ${src.spent}건`);
  console.log(`확인 목록 : data/work/${name}-확인목록.md`);
  const told = notice({ label: src.label, safe: safe.length, stopped }); if (told) console.log(told);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error("멈춤 : " + e.message); process.exit(1); });
