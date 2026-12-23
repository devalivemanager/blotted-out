#!/usr/bin/env node
// 만든 사이트를 내 컴퓨터에서만 연다 : npm run serve → http://127.0.0.1:8779
// 휴대폰으로 보려면 npm run phone. 같은 공유기에 붙은 기기가 모두 열 수 있으니 다 보면 끈다.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { networkInterfaces } from "node:os";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
const type = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".png": "image/png", ".ics": "text/calendar; charset=utf-8" };

// 배포했을 때와 같은 보안 머리말로 열어야 막히는 것을 미리 안다
async function rules(root) {
  const text = await readFile(`${root}/_headers`, "utf8").catch(() => ""), out = {};
  let on = false; for (const l of text.split("\n")) { if (l && !/^\s/.test(l)) on = l === "/*"; else if (on && l.includes(":")) { const k = l.indexOf(":"); out[l.slice(0, k).trim()] = l.slice(k + 1).trim(); } }
  return out;
}
export async function serve({ dir = "dist", port = 0, host = "127.0.0.1" } = {}) {
  const root = resolve(dir);
  const server = createServer(async (q, s) => {
    const add = await rules(root); // 켜 둔 채 다시 만들면 첫 스크립트의 지문이 바뀐다. 처음에 읽은 것을 계속 쓰면 새 화면이 막힌다
    // 배포한 곳처럼 글은 눌러 담아 보낸다. 휴대폰으로 볼 때의 속도가 실제와 가깝다
    const send = (code, body, ext) => { const zip = /\.(?:html|js|css|json|svg|txt|xml|ics)$/.test(ext) && /gzip/.test(q.headers["accept-encoding"] ?? ""); s.writeHead(code, { ...add, "content-type": type[ext] ?? "application/octet-stream", "cache-control": "no-store", ...(zip ? { "content-encoding": "gzip" } : {}) }).end(zip ? gzipSync(body) : body); };
    try {
      const path = decodeURIComponent(new URL(q.url, "http://x").pathname); let f = resolve(root, "." + path);
      if (f !== root && !f.startsWith(root + sep)) return s.writeHead(403).end();
      if (!extname(f)) { if (!path.endsWith("/")) return s.writeHead(308, { location: encodeURI("/" + path.replace(/^\/+/, "")) + "/" }).end(); f += "/index.html"; }
      send(200, await readFile(f), extname(f));
    } catch { send(404, await readFile(`${root}/404.html`).catch(() => "없는 주소입니다"), ".html"); }
  });
  await new Promise((ok, no) => server.once("error", no).listen(port, host, ok));
  return server;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const phone = process.argv.includes("--phone"), port = Number(process.env.PORT ?? 8779);
  await serve({ port, host: phone ? "0.0.0.0" : "127.0.0.1" });
  console.log(`http://127.0.0.1:${port}`);
  if (phone) for (const list of Object.values(networkInterfaces())) for (const a of list) if (a.family === "IPv4" && !a.internal) console.log(`휴대폰 : http://${a.address}:${port}`);
}
