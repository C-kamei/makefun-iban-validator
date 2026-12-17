// Fastest Bulk IBAN Checksum Validator — entry for make.fun
// u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9
//
// Reads the single <id>.in file in MAKEFUN_INPUT_DIR (default /input),
// writes one "<CC> VALID|INVALID" line per input line to <id>.out in
// MAKEFUN_OUTPUT_DIR (default /output). Node 22, stdlib only.
//
// Final design (improvement-flow rounds 0-3, gated by hold-out timing):
// single pass over the input bytes; per line, the first four cleaned
// characters are consumed in phase A, the rest folds into a mod-97
// remainder (reduced only past 10^7) in phase B. The rearranged number is
// tail + first-four, and the first four always contribute exactly six
// digits, so total mod 97 = (tailRem * 27 + firstFour) mod 97.
// Output strings are precomputed per country code and concatenated.
// Byte-level classification (a lookup table) handles spaces, case,
// non-ASCII bytes and punctuation exactly as the brief requires:
// non-ASCII bytes are never ASCII letters, digits, or spaces.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const names = readdirSync(inDir);
let inName = '';
for (const n of names) {
  if (n.endsWith('.in')) { inName = n; break; }
}
const id = inName.slice(0, -3);
const buf = readFileSync(`${inDir}/${inName}`);

// Byte classification tables. CLS: 0 = space (skip), 1 = digit, 2 = letter,
// 3 = anything else (non-ASCII bytes land here too: a UTF-8 multi-byte
// letter is never an ASCII letter, a digit, or a space, which is exactly
// how the brief treats it). VAL: digit value 0..9, letter value 10..35.
const CLS = new Uint8Array(256);
const VAL = new Uint8Array(256);
for (let b = 0; b < 256; b++) {
  if (b === 32) CLS[b] = 0;
  else if (b >= 48 && b <= 57) { CLS[b] = 1; VAL[b] = b - 48; }
  else if (b >= 65 && b <= 90) { CLS[b] = 2; VAL[b] = b - 55; }
  else if (b >= 97 && b <= 122) { CLS[b] = 2; VAL[b] = b - 87; }
  else CLS[b] = 3;
}

// Precomputed answer strings: "CC VALID\n" / "CC INVALID\n" for every CC.
const VALID: string[] = new Array(676);
const INVALID: string[] = new Array(676);
for (let a = 0; a < 26; a++) {
  for (let b = 0; b < 26; b++) {
    const cc = String.fromCharCode(65 + a, 65 + b);
    VALID[a * 26 + b] = cc + ' VALID\n';
    INVALID[a * 26 + b] = cc + ' INVALID\n';
  }
}
const XX_INVALID = 'XX INVALID\n';

// Single pass, two phases per line. Phase A consumes the first four
// cleaned characters (the country letters, the check digits). Phase B
// folds the rest into the mod-97 remainder of the rearranged number's
// tail. The rearranged number is tail + first-four; the first four always
// contribute exactly six digits (2 letters x 2 + 2 digits x 1), so with
// rem = tail mod 97 and val4 = the first four as a number:
//   total mod 97 = (rem * 10^6 + val4) mod 97 = (rem * 27 + val4) mod 97
// because 10^6 mod 97 = 27.
let outStr = '';
const len = buf.length;
let pos = 0;
while (pos < len) {
  let eol = buf.indexOf(10, pos);
  if (eol === -1) eol = len;
  let l0 = -1, l1 = -1, d2 = 0, d3 = 0;
  let n = 0;
  let ok = 1;
  let j = pos;
  // Phase A: first four cleaned characters.
  while (j < eol && n < 4) {
    const b = buf[j++];
    const cl = CLS[b];
    if (cl === 0) continue;
    if (n === 0) {
      if (cl === 2) l0 = VAL[b] - 10; else { l0 = -1; ok = 0; }
    } else if (n === 1) {
      if (cl === 2) l1 = VAL[b] - 10; else { l1 = -1; ok = 0; }
    } else if (n === 2) {
      if (cl === 1) d2 = VAL[b]; else ok = 0;
    } else {
      if (cl === 1) d3 = VAL[b]; else ok = 0;
    }
    n++;
  }
  // Phase B: the rest; fold into the remainder, count cleaned length.
  // The remainder is reduced only when it passes 10^7, so the hot loop
  // pays a compare instead of a modulo per character; the accumulator
  // stays below 10^9, inside a 31-bit smi.
  let rem = 0;
  for (; j < eol; j++) {
    const b = buf[j];
    const cl = CLS[b];
    if (cl === 0) continue;
    n++;
    if (cl === 1) { rem = rem * 10 + VAL[b]; if (rem > 10000000) rem %= 97; }
    else if (cl === 2) { rem = rem * 100 + VAL[b]; if (rem > 10000000) rem %= 97; }
    else ok = 0;
  }
  let valid = false;
  if (ok === 1 && n >= 15 && n <= 34) {
    const val4 = (((l0 + 10) * 100 + (l1 + 10)) * 10 + d2) * 10 + d3;
    valid = ((rem % 97) * 27 + val4) % 97 === 1;
  }
  if (l0 >= 0 && l1 >= 0) outStr += valid ? VALID[l0 * 26 + l1] : INVALID[l0 * 26 + l1];
  else outStr += XX_INVALID;
  pos = eol + 1;
}
writeFileSync(`${outDir}/${id}.out`, outStr);
