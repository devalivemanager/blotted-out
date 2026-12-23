// 시험이 쓰는 임시 폴더. 시험 파일이 끝나면 여기서 만든 폴더만 스스로 치운다(그냥 두면 한 번 돌릴 때마다 수십 MB 가 쌓인다)
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after } from "node:test";

const tmpDirs = [];
after(() => Promise.all(tmpDirs.map((tmpDir) => rm(tmpDir, { recursive: true, force: true }))));

export async function tempDir() {
  const tmpDir = await mkdtemp(join(tmpdir(), "blotted-out-"));
  tmpDirs.push(tmpDir);
  return tmpDir;
}
