// 답이 「소스 보기」에 바로 보이지 않게 접어 둔다. 비밀을 지키는 암호가 아니라 스포일러 가리개다.
const mix = (bytes, n) => bytes.map((b, i) => b ^ ((n * 31 + i * 17 + (i >> 3) * 7) & 255));
export function seal(value, n) { return btoa(Array.from(mix(new TextEncoder().encode(JSON.stringify(value)), n), (b) => String.fromCharCode(b)).join("")); }
// 만든 날 아직 열리지 않은 문제는 자료 파일을 통째로 접어 둔다
export const readPlay = (file, n) => (file.shut ? unseal(file.shut, n) : file);
export function unseal(text, n) { return JSON.parse(new TextDecoder().decode(mix(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), n))); }
