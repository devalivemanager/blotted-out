// 이름 뒤 조사 고르기. 숫자와 영문은 읽는 소리로 고르고, 소리를 가를 수 없으면 둘 다 적는다.
const tail = (word) => word.replace(/\s*\([^)]*\)\s*$/, "").replace(/[^가-힣A-Za-z0-9]+$/u, ""); // 「마그네타일 (Magna-Tiles)」는 마그네타일로 읽는다
// 받침 : 0 없음, 8 ㄹ, 그 밖의 수는 있음, null 모름. 영문은 끝소리가 뚜렷한 것만 가른다(-l -m -n -ng 는 받침, 홀소리와 -r 은 없음)
function coda(word) {
  const w = tail(word), c = w.slice(-1), k = c.charCodeAt(0);
  if (k >= 0xac00 && k <= 0xd7a3) return (k - 0xac00) % 28;
  if (/[0-9]/.test(c)) return [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][c];
  if (/(?:^|[^A-Za-z])[IVX]+$/.test(w) || /[nm]e$/i.test(w)) return null; // 로마 숫자는 「세븐」으로도 「칠」로도 읽고, 끝의 -ne · -me 는 「원」 「게임」처럼 받침이 되기도 「아니메」처럼 안 되기도 한다
  const caps = /(?:^|[^A-Za-z])([A-Z]{1,5})$/.exec(w)?.[1];
  if (caps && !(caps.length > 3 && /[AEIOU]/.test(caps))) return { L: 8, M: 16, N: 4, R: 8 }[c] ?? 0; // 글자 하나씩 읽는 줄임말 : 엘 · 엠 · 엔 · 알. 「SOOP」처럼 낱말로 읽을 수도 있으면 아래에서 가른다
  if (/(?:l|le)$/i.test(w)) return 8;
  if (/m$/i.test(w)) return 16; if (/n$/i.test(w)) return 4; if (/ng$/i.test(w)) return 21;
  return /[aeiouyrw]$/i.test(w) ? 0 : null;
}
export function josa(word, pair) {
  const [a, b] = pair.split("/"), end = coda(word);
  if (end === null) return `${word}${a}(${b})`;
  return word + (end && !(end === 8 && /^으로/.test(a)) ? a : b);
}
export const NTH = ["첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째"];
export const CNT = ["", "한", "두", "세", "네", "다섯", "여섯"];
