// 친구에게 낸 문제를 주소 뒤(# 다음)에 담는다. 서버로 가지 않고, 담는 것은 먼저 보일 장과 귀띔뿐이라 정답은 주소에 없다.
export const MAX_HINT = 40;
// 모양이 같은 키릴 · 그리스 글자는 로마자로, 덧표시(é)는 떼고 견준다
const TWIN = Object.fromEntries([..."аaеeоoрpсcуyхxіiјjѕsкkмmтtвbнhαaεeοoρpυuχxιiκkνvτt"].reduce((a, c, i, all) => (i % 2 ? a : [...a, [c, all[i + 1]]]), []));
// 낱자(ㄱ, ㅏ)는 그대로 두고 나머지만 고른 꼴로 바꾼다(NFKD 는 낱자까지 옛 자모로 바꾼다)
const plain = (s) => s.normalize("NFC").replace(/[^ㄱ-ㆎ]+/g, (t) => t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").normalize("NFC")).toLowerCase().replace(/[а-яіјѕα-ω]/g, (c) => TWIN[c] ?? c);
const flat = (s) => plain(s).replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, "");
const L = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", V = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ", T = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
const apart = (s, only) => s.replace(/[가-힣]/g, (c) => { const k = c.charCodeAt(0) - 0xac00, t = k % 28; return L[Math.floor(k / 588)] + (only ? "" : V[Math.floor((k % 588) / 28)] + (t ? T[t] : "")); });
// 이름 뒤에 붙는 말끝 : 조사와 「~임」 「~요」 「~인데」 같은 끝말
const JOSA = "(?:이?(?:야|라|고|며|나|랑|다|네|지|란|에요|예요|요|임|죠|지요|인데|인데요|었어|였어|잖아|거든|니까|라니까|네요|군|구나|ㄴ가|냐|래|란다|든)|인데|인데요|인가|일까|일걸|임|입니다|은|는|이|가|을|를|과|와|의|도|만|에|로|으로|에서|에게|부터|까지|보다|처럼)*";

// 보이지 않는 글자, 줄바꿈, 글 방향을 뒤집는 글자를 없앤다
export const cleanHint = (s) => String(s).normalize("NFC").replace(/[\t\r\n\u2028\u2029]+/g, " ").replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}\u115f\u1160\u3164\uffa0\u2800]/gu, "").replace(/\s+/g, " ").trim();
export const hintLength = (s) => [...cleanHint(s)].length;

const leet = (s) => s.replace(/[01l3457$]/g, (c) => ({ 0: "o", 1: "i", l: "i", 3: "e", 4: "a", 5: "s", 7: "t", $: "s" })[c]);
// 이름이 들어 있는가. 정답 이름과 네 글자부터인 별명은 어떻게 띄거나 끼워 써도 찾는다. main 은 정답 이름(괄호를 뗀 꼴도)
// 짧은 별명은 낱말 단위로만 찾는다(별명 「고래등」 때문에 「고래 등에 탄 기분」을 막지 않게)
function holds(h, name, main) {
  const n = flat(name), f = flat(h), hangul = /^[가-힣]+$/.test(n);
  if (!n) return false;
  // 「고 래 등」처럼 한 글자씩 띄운 것은 한 낱말로 본다
  const words = plain(h).split(/[^0-9a-z가-힣]+/).filter(Boolean).reduce((a, w) => { const p = a[a.length - 1]; if (p && w.length === 1 && p.single) p.w += w; else a.push({ w, single: w.length === 1 }); return a; }, []).map((x) => x.w.replace(/^(?:정답|답|이름)(?=[가-힣a-z]{2})/, ""));
  if (hangul) {
    const lead = apart(n, true), bare = f.replace(/[0-9a-z]/g, "");
    if (n.length >= 2 && !/^(.)\1+$/.test(lead) && bare.includes(lead)) return true; // 첫소리를 모두 적은 것
    if (n.length >= 2 && /[ㄱ-ㅎㅏ-ㅣ]/.test(f) && apart(f).includes(apart(n)) && !apart(f.replace(/[ㄱ-ㅎㅏ-ㅣ]/g, " ")).includes(apart(n))) return true; // 낱자로 풀어 쓴 이름
    if (main && n.length >= 4) {
      // 긴 이름은 앞 세 글자나 그 첫소리만 적어도 목록에서 하나로 좁혀진다
      if ((plain(h).match(/[ㄱ-ㅎ]{3,}/g) ?? []).some((r) => !/^(.)\1+$/.test(r) && lead.startsWith(r))) return true;
      const rest = new RegExp(`^${JOSA}$`);
      if (words.slice(1).some((w, i) => (words[i] + w).length >= 4 && n.startsWith(words[i] + w))) return true; // 「보령 머드」처럼 띄워 쓴 앞부분
      if (words.some((w) => { for (let k = w.length; k >= 4; k--) if (k >= n.length * 0.6 && n.endsWith(w.slice(0, k)) && rest.test(w.slice(k))) return true; return false; })) return true; // 절반이 넘는 뒷부분
      if (words.some((w) => { for (let k = Math.min(w.length, n.length); k >= 3; k--) if (n.startsWith(w.slice(0, k)) && rest.test(w.slice(k))) return true; return false; })) return true;
    }
  }
  if (main) { // 여러 낱말로 된 이름의 첫 낱말(「젤다의 전설」의 젤다)
    const first = plain(name).split(/[\s:·–—-]+/).map((w) => w.replace(/([가-힣]{2})의$/, "$1").replace(/[^0-9a-z가-힣]/g, "")), w0 = first.length > 1 ? first[0] : "";
    if (w0.length >= 2 && !/^(?:the|of|an?|우리|한국|서울|부산|제주|국립|new|super|my)$/.test(w0) && words.some((w) => w === w0 || new RegExp(`^${w0}${JOSA}$`).test(w))) return true;
  }
  if (n.length >= 4 || (main && n.length === 3)) return f.includes(n) || (hangul ? f.replace(/[0-9a-zㄱ-ㅎㅏ-ㅣ]/g, "").includes(n) : leet(f).includes(leet(n)));
  // 두 글자 정답은 낱말의 앞이나 뒤에 붙여 써도(「답레고」 「레고블록」) 막고, 짧은 별명은 말끝만 붙은 것까지 막는다
  return words.some((w) => (n.length > 2 ? w.includes(n) : main && n.length === 2 ? w.startsWith(n) || w.endsWith(n) : new RegExp(`^${n}${JOSA}$`).test(w)));
}

// 넣으면 안 되는 까닭을 돌려준다. 괜찮으면 빈 글. names 는 정답과 별명, 회사, 주소까지 가린 말 모두(첫째가 정답). 까닭은 문제를 내는 사람만 본다
export function hintProblem(text, names) {
  const h = cleanHint(text), core = flat(names[0].replace(/\([^)]*\)/g, ""));
  if ([...h].length > MAX_HINT) return `귀띔은 ${MAX_HINT}자까지 적을 수 있습니다.`;
  const hit = names.find((n, i) => holds(h, n, i === 0 || flat(n) === core));
  return hit ? `맞힐 이름을 알려 주는 말(${hit})이 들어 있습니다. 앞부분이나 첫소리만 적어도 막힙니다. 다른 말로 적어 주세요.` : "";
}

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
// 주소가 메신저에서 잘렸는지 알아보는 두 글자
const sum = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 4096; return B64[h >> 6] + B64[h & 63]; };
export function pack({ first, hint }) {
  const bytes = new TextEncoder().encode(`${first}${cleanHint(hint)}`), s = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `f${sum(s)}${s}`;
}
// 손으로 고친 주소도 들어오므로 낼 때와 같은 검사를 다시 한다. 못 읽으면 broken, 주소에 아무것도 없으면 null.
export function unpack(hash, { cards, names }) {
  const s = hash.replace(/^#/, "");
  if (!/^f/.test(s)) return null;
  try {
    const b = s.slice(3);
    if (s.length > 700 || sum(b) !== s.slice(1, 3)) throw new Error("잘림");
    const t = new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(b.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
    const first = Number(t[0]), hint = cleanHint(t.slice(1));
    if (!/^\d$/.test(t[0]) || !cards[first]?.parts || hintProblem(hint, names)) throw new Error("틀림");
    return { first, hint };
  } catch { return { first: null, hint: "", broken: true }; }
}
// 친구가 고른 장을 맨 앞에 두고 나머지는 차례대로
export const order = (n, first) => { const all = Array.from({ length: n }, (_, i) => i); return Number.isInteger(first) && first > 0 && first < n ? [first, ...all.filter((i) => i !== first)] : all; };
