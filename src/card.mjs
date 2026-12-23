// 공유 그림(1200×630)에 들어가는 글과 꾸밈. 그림을 찍는 쪽(tools/og.mjs)과 사이트를 만드는 쪽(build-site.mjs)이 같은 글을 쓰는지 지문으로 견준다
import { createHash } from "node:crypto";
import { esc, callName, lineHTML, tallHTML } from "../site/view.js";
export const W = 1200, H = 630;

const card = (q, line, sample) => `<!doctype html><html lang="ko"><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="style.css"><style>
html,body{width:${W}px;height:${H}px;overflow:hidden}
.slip{position:absolute;left:52px;top:-10px;width:176px;height:400px;margin:0}.slip .tall{font-size:132px}.slip .en{font-size:34px}
.q{position:absolute;left:280px;top:56px;width:868px;height:270px;display:flex;align-items:center;overflow:hidden}
h1{margin:0;font-size:${q.length > 64 ? 54 : q.length > 44 ? 64 : q.length > 26 ? 78 : 92}px;line-height:1.16;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${q.length > 44 ? 4 : 3};overflow:hidden}
.sheet{position:absolute;left:280px;right:-20px;top:356px;height:300px;margin:0;padding:20px 60px 0 40px}
.line{font-size:42px;line-height:1.7;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.src{position:absolute;left:52px;bottom:34px;font-size:32px;line-height:1.3;color:var(--soft)}
</style><div class="slip">${tallHTML("먹칠")}<span class="en" lang="en">Blotted Out</span></div><div class="q"><h1>${esc(q)}</h1></div><div class="sheet"><p class="line">${line}</p></div><p class="src">${sample ? "지어낸<br>견본 문제" : "출처:<br>GenRank.com"}</p></html>`;
export const sum = (html) => createHash("sha256").update(html).digest("hex").slice(0, 16);

// 그림 이름 → 그릴 글. 질문마다 하나, 이름마다 열리는 쪽(.e) 하나, 분야마다(.c) 하나. call 은 정답 이름을 돌려주는 함수
export function cards(plays, nameOf) {
  const blot = lineHTML([{ ink: "answer" }], 1), out = new Map([["main", card("AI의 답변에서 지운 이름을 맞혀 보세요", `AI 여섯 곳이 가장 많이 말한 이름은 ${blot}입니다. 남은 문장만 읽고 맞히는 하루 한 문제.`)]]);
  out.set("twins", card("이름만 다른 두 문장", `${blot} 자리에 두 이름 가운데 무엇을 넣어도 말이 됩니다. AI가 쓴 문장에서 이름을 지우고 짝을 찾았습니다.`));
  out.set("two", card("둘 중에 못 고를 때", `AI가 둘 다에게 한 말은 ${blot} 이렇게 지웁니다. 한쪽에만 한 말이 남습니다.`));
  for (const p of plays) {
    const line = lineHTML(p.cards[0].parts ?? p.cards.find((c) => c.parts).parts, 0);
    out.set(p.slug, card(p.question, line, p.sample)); out.set(`${p.slug}.e`, card(`${callName(nameOf(p))}에서 이름을 지우면`, line, p.sample));
    if (p.field) out.set(`${p.field.key}.c`, card(`${p.field.name} 문제`, `AI 여섯 곳의 답변에서 ${blot} 자리를 지운 ${esc(p.field.name)} 문제를 모았습니다.`, p.sample));
  }
  return out;
}
