// サイトの部品 build/rooms.js のうち、事例の一覧（const C=[…]）の所だけを読み書きする
const START = 'const C=[';
const END = '].sort((a,b)=>a.y<b.y?1:-1);';

function span(js) {
  const i = js.indexOf(START);
  const j = js.indexOf(END, i);
  if (i < 0 || j < 0 || js.indexOf(START, i + 1) >= 0) throw new Error('rooms.js の事例の一覧が見つからない（サイトの作りが変わった）');
  return [i + START.length, j];
}
/** 自分たちで書いたサイトの部品から取り出す。外から来た文には使わない */
export function extractCases(js) {
  const [i, j] = span(js);
  return Function(`"use strict";return [${js.slice(i, j)}]`)().filter(Boolean);
}
export function injectCases(js, cases) {
  const [i, j] = span(js);
  // < を逃がして、文の中の文字でページの部品が閉じないようにする
  const body = cases.map((c) => JSON.stringify(c).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')).join(',\n');
  return `${js.slice(0, i)}\n${body}\n${js.slice(j)}`;
}
