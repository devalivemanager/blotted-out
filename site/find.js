// 이름 찾기 : 빈칸과 기호는 무시하고, 자음만 치면 첫소리로 찾는다(ㄷㅁㄹ → 달무리탕면). 자판에서 붙어 버린 겹자음(ㄳ)은 풀어서 견준다
const LEAD = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", TWO = { ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" };
const flat = (s) => s.toLowerCase().replace(/[\s·.,'’()-]/g, "").replace(/[ㄳㄵㄶㄺ-ㅀㅄ]/g, (c) => TWO[c]);
const lead = (c) => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? LEAD[Math.floor(k / 588)] : c; };
export function match(name, query) {
  const q = flat(query), n = flat(name);
  if (!q) return true;
  if (/^[ㄱ-ㅎ]+$/.test(q)) return [...n].map(lead).join("").includes(q);
  return n.includes(q);
}
