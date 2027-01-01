// 取り下げ：node kaizen/scripts/undo.mjs week 2027-01-04 ／ node kaizen/scripts/undo.mjs case <出典のURL>
// 終わったら git に入れて main へ。消した話と事例は、もう一度ひろわない
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from './lib/site.mjs';
import { load, save } from './lib/store.mjs';

export function undo(root, kind, id, today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)) {
  const seen = load(root, 'state/seen.json', {});
  const file = kind === 'week' ? 'weeks.json' : 'cases.json';
  const all = load(root, file, []);
  const hit = all.find((x) => (kind === 'week' ? x.start : x.u) === id);
  if (!hit) throw new Error(`見つからない：${kind} ${id}`);
  seen[kind === 'week' ? `story:${hit.source}` : id] = { on: today, why: '取り下げた' };
  save(root, file, all.filter((x) => x !== hit));
  save(root, 'state/seen.json', seen);
  build(root);
  return hit;
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const h = undo(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), process.argv[2], process.argv[3]);
  console.log(`取り下げた：${h.company ?? h.n}`);
}
