import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { decodeHtmlResponse, detectCharset, looksGarbled } from '../scripts/lib/decodeHtml.mjs';
import { fetchArticleText } from '../scripts/lib/fetchArticle.mjs';
import { mechanicalGate } from '../scripts/lib/pipeline.mjs';

// 「選挙の指針案」を Shift_JIS にしたバイト列（Node は Shift_JIS への変換を持たないので直接書く）
const SJIS_WORD = Buffer.from([0x91, 0x49, 0x8b, 0x93, 0x82, 0xcc, 0x8e, 0x77, 0x90, 0x6a, 0x88, 0xc4]);
const sjisPage = (times = 1) =>
  Buffer.concat([
    Buffer.from('<html><head><meta http-equiv="Content-Type" content="text/html; charset=Shift_JIS"></head><body><p>AI '),
    ...Array.from({ length: times }, () => SJIS_WORD),
    Buffer.from('</p></body></html>'),
  ]);
const response = (body, contentType = 'text/html') => new Response(body, { status: 200, headers: { 'content-type': contentType } });

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('文字コードの判定', () => {
  it('HTTPヘッダを優先し、無ければ meta、どちらも無ければ utf-8', () => {
    assert.equal(detectCharset('text/html; charset=EUC-JP', sjisPage()), 'euc-jp');
    assert.equal(detectCharset('text/html', sjisPage()), 'shift_jis');
    assert.equal(detectCharset('text/html', Buffer.from('<html></html>')), 'utf-8');
  });
  it('Shift_JIS・UTF-8・未知の charset を読める', async () => {
    assert.ok((await decodeHtmlResponse(response(sjisPage()))).includes('選挙の指針案'));
    assert.equal(await decodeHtmlResponse(response(Buffer.from('選挙'), 'text/html; charset=utf-8')), '選挙');
    assert.equal(await decodeHtmlResponse(response(Buffer.from('選挙'), 'text/html; charset=no-such')), '選挙');
  });
});

describe('出典本文の取得', () => {
  it('Shift_JIS のページを文字化けさせずに返す（2026-12-15-jp-001 の再発防止）', async () => {
    globalThis.fetch = async () => response(sjisPage());
    assert.equal(await fetchArticleText('https://www.soumu.go.jp/example.html'), 'AI 選挙の指針案');
  });
});

describe('文字化けの検知', () => {
  const garbled = new TextDecoder('utf-8').decode(sjisPage(200)); // 直す前と同じ読み方

  it('UTF-8 と決めつけて読んだ Shift_JIS を検知する', () => {
    assert.equal(looksGarbled(garbled), true);
  });
  it('正しく読めた本文と、数文字だけの欠けは通す', () => {
    assert.equal(looksGarbled('選挙の指針案'.repeat(200)), false);
    assert.equal(looksGarbled(`${'選挙の指針案'.repeat(200)}\uFFFD\uFFFD`), false);
    assert.equal(looksGarbled(''), false);
    assert.equal(looksGarbled(undefined), false);
  });
  it('要約の前のゲートで garbled-text として止める', () => {
    const item = { url: 'https://www.soumu.go.jp/example.html' };
    assert.deepEqual(mechanicalGate(item, garbled), { ok: false, reason: 'garbled-text' });
    assert.equal(mechanicalGate(item, `AI ${'選挙の指針案'.repeat(200)}`).ok, true);
  });
});
