#!/usr/bin/env node
/* PLC 닥터 값 변환기·통신 점검 회귀 시험 — 외부 패키지 없이 node만으로 실행
   사용: node siemens/tests/conv-regression.cjs */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'conv.js'), 'utf8');
const ctx = { window: {}, document: { readyState: 'loading', addEventListener() {} }, console };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const C = ctx.window.PDConv;

let pass = 0, fail = 0;
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++; else { fail++; console.log('FAIL', name, 'got', JSON.stringify(got), 'want', JSON.stringify(want)); }
}
function truthy(name, v) { eq(name, !!v, true); }

/* ① 정수 */
eq('hex FFFE word', C.parseInt32('FFFE', 'hex', 16).u, 0xFFFE);
eq('signed FFFE = -2', C.signedOf(0xFFFE, 16), -2);
eq('W#16# prefix', C.parseInt32('W#16#7FFF', 'hex', 16).u, 32767);
eq('DW#16# prefix', C.parseInt32('DW#16#FFFFFFFF', 'hex', 32).u, 4294967295);
eq('signed DINT -1', C.signedOf(4294967295, 32), -1);
eq('0x prefix', C.parseInt32('0x1A', 'hex', 8).u, 26);
truthy('hex too long rejected', C.parseInt32('12345', 'hex', 16).err);
truthy('hex bad char rejected', C.parseInt32('00G8', 'hex', 16).err);
eq('dec -1 word', C.parseInt32('-1', 'dec', 16).u, 65535);
eq('dec -32768', C.parseInt32('-32768', 'dec', 16).u, 32768);
truthy('dec -32769 rejected', C.parseInt32('-32769', 'dec', 16).err);
truthy('dec 65536 rejected', C.parseInt32('65536', 'dec', 16).err);
truthy('dec 1.5 rejected', C.parseInt32('1.5', 'dec', 16).err);
eq('bin grouped', C.parseInt32('1000 0000 0000 0001', 'bin', 16).u, 0x8001);
truthy('bin 102 rejected', C.parseInt32('102', 'bin', 16).err);
truthy('bin 17 digits rejected', C.parseInt32('1'.repeat(17), 'bin', 16).err);
eq('bcd 1234', C.bcdOf(0x1234, 16), { ok: true, v: 1234 });
eq('bcd negative F123', C.bcdOf(0xF123, 16), { ok: true, v: -123, neg: true });
eq('bcd invalid 12A4', C.bcdOf(0x12A4, 16).ok, false);
eq('swap word', C.swapBytes(0x1234, 16), 0x3412);
eq('swap dword', C.swapBytes(0x12345678, 32), 0x78563412);
// 16비트 전체 왕복
let roundOk = true;
for (let v = 0; v < 65536; v++) {
  const h = v.toString(16);
  const r = C.parseInt32(h, 'hex', 16);
  const d = C.parseInt32(String(C.signedOf(v, 16)), 'dec', 16);
  if (r.u !== v || d.u !== v) { roundOk = false; break; }
}
truthy('16-bit hex/dec round trip (65,536)', roundOk);

/* ② REAL */
const hx = b => b.map(x => x.toString(16).padStart(2, '0').toUpperCase()).join('');
eq('100.0 = 42C80000', hx(C.realBytes(100)), '42C80000');
eq('1.0 = 3F800000', hx(C.realBytes(1)), '3F800000');
eq('-2.5 = C0200000', hx(C.realBytes(-2.5)), 'C0200000');
eq('0.1 = 3DCCCCCD', hx(C.realBytes(0.1)), '3DCCCCCD');

/* ④ PROFINET 이름 */
const ok = n => C.checkPnName(n).errs.length === 0;
truthy('ok simple', ok('g120-conveyor-1'));
truthy('ok dotted', ok('line1.plc-1'));
eq('uppercase rejected', ok('G120'), false);
eq('underscore rejected', ok('g120_1'), false);
eq('space rejected', ok('g120 1'), false);
eq('korean rejected', ok('컨베이어'), false);
eq('leading hyphen', ok('-abc'), false);
eq('trailing dot', ok('abc.'), false);
eq('double dot', ok('a..b'), false);
eq('label trailing hyphen', ok('abc-.def'), false);
eq('ip-like', ok('192.168.0.1'), false);
eq('ip-like 999', ok('999.1.1.1'), false);
truthy('1000.1.1.1 is not ip-like', ok('1000.1.1.1'));
eq('port-123', ok('port-123'), false);
eq('port-123-45678', ok('port-123-45678'), false);
truthy('port-12 allowed', ok('port-12'));
truthy('portal allowed', ok('portal-1'));
eq('64-char label', ok('a'.repeat(64)), false);
truthy('63-char label', ok('a'.repeat(63)));
truthy('63+ warns', C.checkPnName('a'.repeat(60) + '.' + 'b'.repeat(10)).warns.length === 1);
eq('241 chars', ok(('a'.repeat(59) + '.').repeat(4) + 'a'), false);
eq('empty', ok(''), false);
eq('suggest', C.suggestPn('G120_Conveyor 1'), 'g120-conveyor-1');
truthy('suggest valid', ok(C.suggestPn('Port-123_Drive')));
truthy('suggest ip valid', ok(C.suggestPn('192.168.0.1')));

/* ⑤ IP */
eq('parse ip', C.parseIp('192.168.0.1'), 3232235521);
eq('bad ip 256', C.parseIp('192.168.0.256'), null);
eq('bad ip short', C.parseIp('192.168.0'), null);
eq('mask /24', C.parseMask('24').m, 0xFFFFFF00);
eq('mask dotted', C.parseMask('255.255.254.0').p, 23);
truthy('mask non-contiguous', C.parseMask('255.0.255.0').err);
eq('mask /0', C.parseMask('/0').m, 0);
eq('mask /32', C.parseMask('32').m, 0xFFFFFFFF);

console.log(`conv-regression: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
