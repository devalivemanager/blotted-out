#!/usr/bin/env node
// 사람이 확인한 문제만 사이트로 넘긴다 : npm run approve -- sample-2026-12-20 1,2,4
// 적은 차례대로 앞의 일곱 개가 그 주 문제, 나머지는 예비다. 번호와 여는 날을 여기서 못 박아 뒤에 바뀌지 않게 한다.
// 이미 연 문제는 다시 승인해도 앞서 승인한 내용을 그대로 쓴다. 새는 이름처럼 급히 고칠 것이 있을 때만 호수를 적는다 : npm run approve -- 2026-12-27 1,2,3 --fix=1,3
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { visible } from "./mask.mjs";
import { NTH } from "../site/josa.js";

const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const kstToday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const openedOf = (week, before, today) => (week.sample ? [] : (before.find((w) => !w.sample && w.week === week.week)?.puzzles ?? []).map((p, i) => ({ p, i })).filter(({ p }) => p.n && p.date <= today));

// 이미 연 문제를 새로 만든 것으로 바꾼다. 친구에게 낸 주소와 풀던 기록이 장의 번호로 이어지므로 장의 차례는 앞서 승인한 그대로 둔다
function mend(old, now) {
  if (old.answer?.name !== now.answer?.name) throw new Error(`${old.n}호는 정답이 달라져(${old.answer?.name} → ${now.answer?.name}) 고칠 수 없습니다`);
  const cards = (old.cards ?? []).map((c) => now.cards.find((x) => x.ai === c.ai));
  if (cards.includes(undefined) || cards.length !== (now.cards ?? []).length) throw new Error(`${old.n}호는 답한 AI 가 달라져 장의 차례를 지킬 수 없습니다`);
  return { n: old.n, date: old.date, ...now, cards, tried: { ...old.tried, ...now.tried } }; // 앞서 틀리게 고른 이름을 두고 「답변에 없다」고 하지 않게 옛것도 남긴다
}

export function approve(week, nums, before, { playFrom, perWeek, today = kstToday(), fix = [] }) {
  const picked = [...new Set(nums)].map((n) => { const p = week.puzzles[n - 1]; if (!p) throw new Error(`${n}번 문제가 없습니다`); return p; });
  const others = before.filter((w) => !!w.sample === !!week.sample && w.week !== week.week);
  const later = others.find((w) => w.week > week.week);
  if (later) throw new Error(`${later.week} 주를 이미 승인했습니다. 앞 주를 바꾸면 나간 문제의 번호가 밀립니다`);
  // 같은 주를 다시 승인할 때도 이미 연 문제는 그대로여야 한다. 바뀌면 보낸 주소가 딴 문제를 가리킨다
  const opened = openedOf(week, before, today), odd = fix.filter((n) => !opened.some(({ p }) => p.n === n));
  if (odd.length) throw new Error(`--fix 에 적은 ${odd.join(", ")}호는 이 주에 이미 연 문제가 아닙니다. 아직 안 연 문제는 --fix 없이도 새로 만든 내용으로 바뀝니다`);
  for (const { p, i } of opened) {
    if (!week.puzzles.some((x) => x.slug === p.slug)) { // 다시 만들며 목록에서 빠졌어도 이미 연 문제는 남는다
      if (fix.includes(p.n)) throw new Error(`${p.n}호는 새로 만든 목록에 없어 고칠 수 없습니다`);
      picked.splice(i, 0, p);
    }
    if (picked[i]?.slug !== p.slug) throw new Error(`${p.n}호는 ${p.date} 에 이미 열려 바꿀 수 없습니다. 앞에서 ${i + 1}번째 자리에 같은 문제를 두세요`);
  }
  const last = Math.max(0, ...others.flatMap((w) => w.puzzles.map((p) => p.n ?? 0)));
  return { week: week.week, sample: week.sample, puzzles: picked.map((now, i) => {
    const old = opened.find((x) => x.i === i)?.p; if (old && !fix.includes(old.n)) return old;
    const { blocked, ...p } = now; if (blocked) throw new Error(`${week.puzzles.indexOf(now) + 1}번은 자동 검사에서 새는 이름이 있어 승인할 수 없습니다`);
    return old ? mend(old, p) : i < perWeek ? { n: last + i + 1, date: week.sample ? null : addDays(week.week, playFrom + i), ...p } : { n: null, date: null, ...p };
  }) };
}

// 두 판의 다른 곳을 사람이 읽을 글로
function gaps(a, b) {
  const list = (x, y) => [...y.filter((t) => !x.includes(t)).map((t) => `+${t}`), ...x.filter((t) => !y.includes(t)).map((t) => `−${t}`)].join(" "), see = (c) => (c?.parts ? visible(c.parts) : "(그 이름이 없음)"), same = (k) => JSON.stringify(a[k]) === JSON.stringify(b[k]);
  const out = (a.cards ?? []).flatMap((c, i) => { const d = b.cards?.find((x) => x.ai === c.ai); return see(c) === see(d) ? [] : [`${NTH[i]} 장(${c.ai}) 「${see(c)}」 → 「${see(d)}」`]; });
  for (const [name, pick] of [["가린 말", (p) => p.names], ["고를 이름", (p) => p.choices], ["함께 붙인 말", (p) => p.words?.map((w) => w.w + (w.only ? "(이 이름에만)" : ""))]]) { const t = list(pick(a) ?? [], pick(b) ?? []); if (t) out.push(`${name} ${t}`); }
  if (!same("tried")) out.push("끼워 본 이름의 설명"); if (!same("sources")) out.push("근거 글");
  return out;
}
// 이미 연 문제마다 어떻게 했는지 : 그대로 두었는데 새로 만든 것과 다르거나, --fix 로 바꾼 것만 알린다
export function openedNotes(week, before, out, today = kstToday()) {
  return openedOf(week, before, today).flatMap(({ p: old, i }) => {
    const now = week.puzzles.find((x) => x.slug === old.slug), done = out.puzzles[i];
    if (done !== old) return [`✎ ${old.n}호를 고쳤습니다(장의 차례는 그대로) : ${gaps(old, done).join(" / ") || "달라진 곳 없음"}`];
    if (!now) return [`· ${old.n}호는 새로 만든 목록에 없지만 이미 열려 앞서 승인한 내용을 그대로 씁니다`];
    const t = gaps(old, now);
    return t.length ? [`· ${old.n}호는 이미 열려 앞서 승인한 내용을 그대로 씁니다. 새로 만든 것과 다른 곳 : ${t.join(" / ")}. 급히 바꾸려면 --fix=${old.n}`] : [];
  });
}

// 일곱 개가 안 되면 문제가 없는 날이 생긴다. 어느 날이 비는지 돌려준다
export const emptyDays = (out, { playFrom, perWeek }) => (out.sample ? [] : Array.from({ length: perWeek }, (_, i) => addDays(out.week, playFrom + i)).filter((d) => !out.puzzles.some((p) => p.date === d)));

async function main() {
  const args = process.argv.slice(2), flags = args.filter((x) => x.startsWith("--")), [name, list, ...more] = args.filter((x) => !x.startsWith("--")), dir = "data/approved";
  if (!name || !list) throw new Error("쓰는 법 : npm run approve -- <주> <번호,번호> [--fix=<이미 연 호,호>]");
  if (more.length || !/^\d+(?:,\d+)*$/.test(list)) throw new Error(`번호는 빈칸 없이 쉼표로 이어 적으세요 : ${[list, ...more].join(",")}`);
  const wrong = flags.find((x) => !/^--fix=\d+(?:,\d+)*$/.test(x)); if (wrong) throw new Error(`모르는 옵션입니다 : ${wrong}. 이미 연 문제를 고칠 때는 --fix=1,3 처럼 호수를 적으세요`);
  const read = async (f) => JSON.parse(await readFile(f, "utf8"));
  await mkdir(dir, { recursive: true });
  const before = await Promise.all((await readdir(dir)).filter((f) => f.endsWith(".json")).map((f) => read(`${dir}/${f}`)));
  const conf = { ...(await read(new URL("../config/site.json", import.meta.url))), fix: flags.flatMap((x) => x.slice(6).split(",").map(Number)) }, week = await read(`data/work/${name}.json`), out = approve(week, list.split(",").map(Number), before, conf);
  await writeFile(`${dir}/${name}.json`, JSON.stringify(out, null, 1));
  console.log(`승인 ${out.puzzles.length}개(그 주 문제 ${out.puzzles.filter((p) => p.n).length}개) → ${dir}/${name}.json`);
  for (const t of openedNotes(week, before, out)) console.log(t);
  const none = emptyDays(out, conf); if (none.length) console.log(`⚠ 그 주 문제가 ${conf.perWeek - none.length}개뿐이라 ${none.join(", ")} 에는 문제가 없습니다. 첫 화면에는 그 앞날 문제가 그대로 나옵니다.`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main().catch((e) => { console.error("멈춤 : " + e.message); process.exit(1); });
