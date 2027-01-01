// 取り下げ：node contests/scripts/undo.mjs <コンテストのid>（id は public/contests.json にある）
// 一覧から消し、config.json の never に入れて、もう一度のせないようにする。main に入れると、公開ページからも消える
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function undo(root, id) {
  const f = (p) => path.join(root, p); const read = (p) => JSON.parse(fs.readFileSync(f(p), 'utf8')); const write = (p, d) => fs.writeFileSync(f(p), `${JSON.stringify(d, null, 1)}\n`);
  const d = read('public/contests.json'); const c = d.contests.find((x) => x.id === id); if (!c) throw new Error(`見つからない：${id}`);
  d.contests = d.contests.filter((x) => x !== c); const conf = read('config.json'); conf.never = [...new Set([...conf.never, id, c.url])];
  write('public/contests.json', d); write('config.json', conf); return c;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) console.log(`取り下げた：${undo(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), process.argv[2]).name}`);
