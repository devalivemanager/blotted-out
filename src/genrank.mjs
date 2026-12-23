// GenRank.com API v2 읽기(읽기 전용). 문서 : https://www.genrank.com/api/v2/docs.md (2.13.1, 2026-12-22 확인)
// 쓰는 경로 : /runs · /categories/{key}/questions · /questions/results · /categories/{key}/rankings · /entities/{id}
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const BASE = "https://www.genrank.com/api/v2";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 20);
const read = async (f) => { try { return JSON.parse(await readFile(f, "utf8")); } catch { return null; } }; // 아직 안 받았거나 쓰다 만 파일
const save = async (f, v) => { await mkdir(path.dirname(f), { recursive: true }); await writeFile(f, JSON.stringify(v)); };

// 폴더에 든 이름들. 폴더가 아직 없을 때만 비었다고 한다. 권한이나 디스크 탓에 못 읽은 것까지 비었다고 하면, 자료가 있는데 없는 것처럼 지어진다
export const listDir = (d, o) => readdir(d, o).catch((e) => { if (e.code === "ENOENT") return []; throw e; });

// 하루나 한 달 한도를 다 쓴 것. 받아 둔 것은 저장돼 있어, 한도가 돌아온 뒤 같은 명령을 다시 돌리면 이어진다
export class QuotaError extends Error {}

export class ApiSource {
  // perMinute : 참가 등록 뒤 한도 30 보다 낮게 잡는다. 등록 전 열쇠(분당 10 · 하루 100)와 일요일에는 응답 머리글을 보고 스스로 낮춘다
  // budget : 한 번 돌릴 때 쓸 최대 건수(등록 뒤 하루 1,000 · 한 달 10,000)
  constructor({ key, week, perMinute = 24, budget = 600, cacheDir = "data/raw", fetchFn = fetch, log = console.error, sleep = wait }) {
    if (!key) throw new Error("GENRANK_API_KEY 가 없습니다. .env.example 을 보고 .env 를 만드세요. 열쇠 없이 해 보려면 npm run sample");
    Object.assign(this, { key, week, perMinute, budget, cacheDir, fetchFn, log, sleep, spent: 0, last: 0, left: Infinity, none: new Set() });
    this.label = "api";
  }
  file(id) { return path.join(this.cacheDir, this.week ?? "now", `${id}.json`); }
  // put 을 주면 받은 것을 주소마다 저장하지 않고 put 에 맡긴다
  async get(route, params = {}, cost = 1, put) {
    const url = new URL(BASE + route);
    for (const [k, v] of Object.entries({ language: "ko", ...params })) if (v !== undefined) url.searchParams.set(k, v);
    const id = hash(url.pathname + url.search), keep = route !== "/runs" && !put;
    if (this.none.has(id)) return null;
    const kept = keep && await read(this.file(id)); if (kept) return kept;
    let why = "";
    for (let n = 0; n < 3; n++) {
      if (this.spent + cost > this.budget) throw new QuotaError(`이번 실행 한도 ${this.budget}건을 넘깁니다(지금까지 ${this.spent}건).`);
      const gap = 60000 / this.perMinute - (Date.now() - this.last);
      if (gap > 0) await this.sleep(gap);
      this.last = Date.now();
      let res, body;
      try {
        res = await this.fetchFn(url, { headers: { Authorization: `Bearer ${this.key}` }, signal: AbortSignal.timeout(30000) });
        body = await res.json().catch((e) => { if (res.ok) throw e; return {}; });
      } catch (e) { why = e.name; this.log(`연결 실패(${n + 1}/3) ${route} : ${why}`); await this.sleep(3000 * (n + 1)); continue; }
      const head = (k) => { const v = res.headers.get(k); return v === null || v === "" ? NaN : Number(v); };
      const limit = head("x-ratelimit-limit"), rest = [head("x-quota-remaining"), head("x-quota-month-remaining")].filter((x) => x >= 0);
      if (limit > 0) this.perMinute = Math.min(this.perMinute, Math.max(1, Math.floor(limit * 0.8)));
      if (rest.length) this.left = Math.min(...rest);
      if (res.ok) {
        this.spent += cost;
        // 서버가 제때 답하지 못해 예전 답을 내준 것이면 저장하지 않는다. 저장하면 그 주 내내 낡은 값을 쓴다
        if (res.headers.get("x-genrank-stale")) this.log(`예전 답을 받아 저장하지 않습니다 : ${route}`);
        else if (put) await put(body);
        else if (keep) await save(this.file(id), body);
        return body;
      }
      if (body.code === "QUOTA_EXCEEDED") {
        const now = body.remaining ?? {}, hours = Math.ceil((body.retry_after_seconds ?? head("retry-after")) / 3600);
        throw new QuotaError(`${now.month === 0 ? "한 달" : "하루"} 한도를 다 썼습니다${now.day > 0 ? `(오늘 ${now.day}건 남았으나 이번 요청에는 ${cost}건이 듭니다)` : ""}.${hours > 0 ? ` ${hours}시간쯤 뒤에 돌아옵니다.` : ""}`);
      }
      if (res.status === 429 || res.status === 503) { const s = head("retry-after") || 30; why = body.code ?? `${res.status}`; this.log(`${s}초 기다립니다(${why})`); await this.sleep((s + 1) * 1000); continue; }
      if (res.status >= 500) { why = `${res.status}`; this.log(`서버 오류 ${why}(${n + 1}/3) ${route}`); await this.sleep(3000 * (n + 1)); continue; }
      if (res.status === 404 || res.status === 410) { this.none.add(id); return null; }
      throw new Error(`GenRank API ${res.status} ${body.code ?? ""} ${route}`); // 열쇠 값은 오류 글에 넣지 않는다
    }
    throw new Error(`세 번 시도해도 읽지 못했습니다(${why}) : ${route}`);
  }
  async latestWeek() {
    const { runs = [] } = await this.get("/runs", { scope: "national", weeks: 4 });
    const done = runs.filter((r) => r.status === "completed").map((r) => r.week_start).sort();
    return done.at(-1) ?? null;
  }
  async questions(key) { return (await this.get(`/categories/${encodeURIComponent(key)}/questions`, { limit: 200 }))?.questions ?? []; }
  async fieldName(key) { return (await this.get(`/categories/${encodeURIComponent(key)}/questions`, { limit: 200 }))?.category?.name_ko ?? ""; }
  // 그 주에 이미 받은 답변. 전에는 묶음째 저장했으므로 파일 이름을 따지지 않고 그 주 폴더를 모두 읽는다. none 은 물었으나 결과가 없던 질문
  async load() {
    const dir = path.dirname(this.file("x")), all = await Promise.all((await listDir(dir)).filter((f) => f.endsWith(".json")).map((f) => read(path.join(dir, f)))), got = new Map();
    for (const b of all) { for (const s of b?.none ?? []) got.set(s, null); for (const r of Array.isArray(b?.results) ? b.results : []) if (r?.question?.slug) got.set(r.question.slug, r); }
    return got;
  }
  // 답변은 질문마다 따로 저장한다. 묶음째 저장하면 한도에 걸려 멈춘 다음번에 묶음의 크기가 달라져, 받은 질문을 또 받는다
  async results(slugs) {
    const got = (this.kept ??= await this.load()), miss = slugs.filter((s) => !got.has(s));
    // 묶음 하나는 질문 수만큼 한도를 쓴다. 남은 한도보다 크게 부르면 통째로 거절된다
    for (let i = 0; i < miss.length;) {
      const some = miss.slice(i, i + Math.max(1, Math.min(10, this.left))), of = (b, s) => b?.results?.find((r) => r.question?.slug === s) ?? null;
      const body = await this.get("/questions/results", { slugs: some.join(",") }, some.length, async (b) => { for (const s of some) { const r = of(b, s); if (!r || !this.week || !r.week_start || r.week_start === this.week) await save(this.file(hash(`result ${s}`)), r ? { results: [r] } : { results: [], none: [s] }); } }); // 다른 주의 답변을 이 주의 것으로 남기지 않는다
      for (const s of some) got.set(s, of(body, s));
      i += some.length;
    }
    const lost = miss.filter((s) => !got.get(s)); if (lost.length) this.log(`답변이 없는 질문 ${lost.length}개 : ${lost.join(", ")}`);
    return slugs.map((s) => got.get(s)).filter(Boolean);
  }
  async ranked(key) { return (await this.get(`/categories/${encodeURIComponent(key)}/rankings`, { limit: 60 }))?.rankings ?? []; }
  async entity(id) { return (await this.get(`/entities/${encodeURIComponent(id)}`))?.entity ?? null; }
}

// 견본 : API 와 같은 모양의 지어낸 자료. 실제 회사 · 상품 · AI 의 말이 아니다.
export class SampleSource {
  constructor(file = "data/sample/sample.json") { this.file = file; this.label = "sample"; this.spent = 0; }
  async load() { return (this.data ??= JSON.parse(await readFile(this.file, "utf8"))); }
  async latestWeek() { return (await this.load()).week_start; }
  async questions(key) { return (await this.load()).results.filter((r) => r.question.categories[0] === key).map((r) => r.question); }
  async fieldName(key) { return (await this.load()).fields?.[key] ?? ""; }
  async results(slugs) { return (await this.load()).results.filter((r) => slugs.includes(r.question.slug)); }
  async ranked(key) { return (await this.load()).ranked[key] ?? []; }
  async entity(id) { return (await this.load()).entities[id] ?? null; }
  async keys() { return Object.keys((await this.load()).ranked); }
}
