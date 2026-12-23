// 붓 자국 · 한지 결 · 찢긴 종이 가장자리 · 붓을 코드로 그린다. 남의 그림은 쓰지 않는다. 씨앗이 같으면 늘 같은 모양이 나온다.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const f = (n) => String(Math.round(n * 10) / 10);

// 붓털 여러 가닥이 나란히 지나간 자국. 앞은 먹이 뭉치고 뒤로 갈수록 가닥이 갈라진다(갈필).
export function stroke({ seed = 1, w = 400, h = 100, hairs = 32, dry = 0.5, tail = 0.5, vertical = false } = {}) {
  const r = rng(seed), out = [];
  const sway = [r() * 6, r() * 6], amp = h * 0.035;
  const wave = (x) => amp * (Math.sin((x / w) * 4 + sway[0]) + 0.6 * Math.sin((x / w) * 9 + sway[1]));
  const lane = (h * 0.84) / hairs;
  for (let i = 0; i < hairs; i++) {
    const u = (i / (hairs - 1)) * 2 - 1, y = h * 0.08 + lane * (i + 0.5);
    const from = w * (0.012 + 0.03 * u * u * (0.6 + r()) + 0.012 * r()), to = w * (0.995 - 0.05 * u * u - 0.09 * r() * r() - (r() < 0.25 ? 0.1 * r() : 0));
    const cuts = [];
    if (r() < dry) { const a = w * (tail + (0.9 - tail) * r()); cuts.push([a, a + w * (0.03 + 0.12 * r())]); }
    if (tail < 0.7 && r() < dry * 0.35) { const a = w * (0.25 + 0.4 * r()); cuts.push([a, a + w * (0.02 + 0.05 * r())]); }
    let x = from; const runs = [];
    for (const [a, b] of cuts.sort((p, q) => p[0] - q[0])) { if (a > x && a < to) runs.push([x, a]); x = Math.max(x, b); }
    if (x < to) runs.push([x, to]);
    const thick = lane * (1.25 + 0.5 * r());
    for (const [a, b] of runs) {
      const n = Math.max(2, Math.round(((b - a) / w) * 9)), top = [], low = [];
      for (let k = 0; k <= n; k++) {
        const px = a + ((b - a) * k) / n, t = px / w, end = k === 0 || k === n ? 0.25 : 1;
        const half = (thick / 2) * end * (1 - 0.35 * Math.max(0, t - 0.55)), cy = y + wave(px) + (r() - 0.5) * lane * 0.5;
        top.push([px, cy - half]); low.unshift([px, cy + half]);
      }
      const pts = [...top, ...low].map(([p, q]) => (vertical ? `${f(q)} ${f(p)}` : `${f(p)} ${f(q)}`));
      out.push(`M${pts.join("L")}Z`);
    }
  }
  const [vw, vh] = vertical ? [h, w] : [w, h];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}" preserveAspectRatio="none"><path fill="#1a2023" d="${out.join("")}"/></svg>`;
}

// 닥나무 섬유가 비치는 종이 결. 가장자리를 넘는 가닥은 반대쪽에도 그려 이음매가 보이지 않는다.
export function hanji({ seed = 7, size = 460, fibers = 46 } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < fibers; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI * 2, len = 22 + r() * 90, bend = (r() - 0.5) * 60;
    const dx = Math.cos(a) * len, dy = Math.sin(a) * len, light = r() < 0.55;
    const d = (ox, oy) => `M${f(x + ox)} ${f(y + oy)}q${f(dx / 2 - (dy / len) * bend)} ${f(dy / 2 + (dx / len) * bend)} ${f(dx)} ${f(dy)}`;
    let p = ""; for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) if (x + ox > -120 && x + ox < size + 120 && y + oy > -120 && y + oy < size + 120) p += d(ox, oy);
    out.push(`<path d="${p}" stroke="${light ? "#fff" : "#5d6b60"}" stroke-opacity="${f(light ? 0.3 + r() * 0.2 : 0.1)}" stroke-width="${f(0.4 + r() * 0.6)}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" stroke-linecap="round">${out.join("")}</svg>`;
}

// 손으로 찢은 종이의 위아래 가장자리(가로로 되풀이). up 이면 위쪽 가장자리.
export function torn({ seed = 3, up = true, w = 640, h = 9, fill = "#f2f4ed" } = {}) {
  const r = rng(seed), n = 80, ys = Array.from({ length: n }, () => 2 + r() * r() * (h - 3)); ys.push(ys[0]);
  let p = `M0 ${up ? h : 0}`;
  ys.forEach((y, i) => { p += `L${f((i / n) * w)} ${f(up ? y : h - y)}`; });
  p += `L${w} ${up ? h : 0}Z`;
  let hair = ""; for (let i = 0; i < 46; i++) { const x = r() * w; hair += `M${f(x)} ${f(up ? h * 0.7 : h * 0.3)}l${f((r() - 0.5) * 9)} ${f((up ? -1 : 1) * h * 0.65)}`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path fill="${fill}" d="${p}"/><path d="${hair}" stroke="${fill}" stroke-width=".7" fill="none"/></svg>`;
}

// 먹 한 방울(근거 표의 표시)
export function drop({ seed = 5 } = {}) {
  const r = rng(seed), n = 9, pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, q = 15 + r() * 4; pts.push([20 + Math.cos(a) * q, 20 + Math.sin(a) * q]); }
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = mid(pts[n - 1], pts[0]);
  let p = `M${f(s[0])} ${f(s[1])}`; pts.forEach((q, i) => { const m = mid(q, pts[(i + 1) % n]); p += `Q${f(q[0])} ${f(q[1])} ${f(m[0])} ${f(m[1])}`; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><path fill="#1a2023" d="${p}Z"/></svg>`;
}

// 첫 화면에서 이름을 지우는 붓. 붓끝이 (0, 180) 근처에 온다.
export function brush() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="190" viewBox="0 0 120 190"><g transform="rotate(28 8 180)">
<path d="M8 182C1 168-3 150-2 132c1-9 4-15 10-15s9 6 10 15c1 18-3 36-10 50Z" fill="#1a2023"/>
<path d="M-1 128c1-7 4-12 9-12s8 5 9 12c-5 3-13 3-18 0Z" fill="#7f8a86"/>
<path d="M1 118 3 4c0-3 10-3 10 0l2 114c-4 2-10 2-14 0Z" fill="#8d8b62"/><path d="M4 116 6 5h2l-1 112Z" fill="#b9b68a"/>
<path d="M2.4 44h11.2M2 82h12.2" stroke="#5f5e3f" stroke-width="1.6"/></g></svg>`;
}
