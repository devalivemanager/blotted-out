// 말마디의 뿌리를 짐작한다. 형태소 분석기 없이 말끝만 떼므로 후보를 여럿 돌려주고, 견주는 쪽에서 가장 널리 쓰인 것을 고른다.
// 「뛰어난 · 뛰어나고 · 뛰어납니다」를 한 말로 보려는 것이라, 조금 거칠어도 양쪽을 같은 자로 재면 된다
const JOSA = /(?:에서[는도의만]?|에게[는도]?|으로[는도만서써]?|까지[는도]?|부터[는도]?|보다[는도]?|이라[는서면도고]?|이?지만|이면서|이기[도에]|입니다|이에요|예요|이었습니다|였습니다|이[며고나다]|인데|이던|인|일|임|에[는도만]?|께서|께|한테|로[는도만서써]?|처럼|만큼|마다|마저|조차|밖에|대로|뿐만?|[과와][는도의]?|이?랑|[은는이가을를도만의나며고]|라[는서면도고며])$/;
const EOMI = /(?:(?:으?시|으?셨|[았었였겠])*(?:습니다|[어아여네지고]요|죠|거든요|는데요?|은데요?|다[고는면며]?|고도?|으?며|으?면서?|지만|으?니까?|[어아여]서?도?|게|기[에도]?|음|지|[는은을던]|도록|으?려[고면]?|으?러|자|거나|든지?))$/;
const HADA = /^(.{2,}?)(?:하|한|할|함|합|해|했|하여|되|된|될|됨|됩|돼|됐|스러운|스럽|스러워|롭|로운|로워|적인|적으로|적이|히)(?:[가-힣]{0,5})$/;
// 한 글자라도 뜻이 뚜렷한 이름씨. 이것을 버리면 「쑥 향」과 「귤 향」이 같은 말이 된다
export const ONE = /^[숲털문물길꽃책맛향면빵차집밤봄숨흙돌별달비눈닭소콩팥게굴파쑥귤무배감밀쌀김깨꿀잣밥국죽떡회탕찜알잎발손몸키땀짐벽방창침금은철산강역섬절탑뜰논밭곰새용검활공팀층칸끈솔컵캔병팩양값단신짠쓴]$/;
const SHORT = /^[좋많크높낮넓좁깊맑밝짧길작싸쉽맵편보먹찾받같맛]$/; // 한 글자로도 뜻이 서는 풀이말
const at = (c) => c.charCodeAt(0) - 0xac00, tail = (c) => at(c) % 28, open = (c) => String.fromCharCode(c.charCodeAt(0) - tail(c));
// 「느껴져 · 보여 · 나와 · 해」처럼 줄어든 끝 글자를 편다
const LONG = { 6: 20, 9: 8, 14: 13, 10: 11 };
const spread = (c) => { if (!c || !/[가-힣]/.test(c)) return ""; if (/[해했]/.test(c)) return "하"; const k = at(c), v = Math.floor((k % 588) / 28), t = k % 28; return (t === 0 || t === 20) && v in LONG ? String.fromCharCode(0xac00 + Math.floor(k / 588) * 588 + LONG[v] * 28) : ""; };

export function roots(word) {
  const w = word.normalize("NFC"), latin = /^([A-Za-z][A-Za-z0-9&.'+/-]*)([가-힣]*)$/.exec(w);
  if (latin) return [...new Set([latin[2] ? w.replace(JOSA, "") : w, latin[1]])].filter((x) => x.length > 1).map((x) => x.toLowerCase()); // 「PC로」 「OLED가」 「C타입으로」
  if (!/^[가-힣]+$/.test(w)) return [];
  const out = new Set([w]), add = (r) => { if (r.length > 1 || SHORT.test(r)) out.add(r); };
  const bare = w.replace(JOSA, ""), stem = w.replace(EOMI, ""), h = HADA.exec(w), last = w.at(-1);
  if (bare !== w) { add(bare); if (ONE.test(bare)) out.add(bare); } if (stem !== w) add(stem); if (h) add(h[1]);
  if (/니다$/.test(w) && w.length > 3 && tail(w.at(-3)) === 17) add(w.slice(0, -3) + open(w.at(-3))); // 뛰어납니다 → 뛰어나
  if (w.length > 1 && [4, 8, 16].includes(tail(last))) add(w.slice(0, -1) + open(last)); // 뛰어난 · 어울릴 · 비움
  for (const r of [w, stem, w.replace(/요$/, "")]) { const s = spread(r.at(-1)); if (s) add(r.slice(0, -1) + s); }
  return [...out];
}
