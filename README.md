# Fastest Bulk IBAN Checksum Validator in Node

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/C-kamei/makefun-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/C-kamei/makefun-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

Bulk IBAN checksum validation for the make.fun bounty: the fastest correct
Node 22 program wins. It reads the single `<id>.in` file from `/input`
(or `$MAKEFUN_INPUT_DIR`) — one candidate IBAN per line — and writes one
`<CC> VALID` / `<CC> INVALID` line per input line to `/output/<id>.out`
(or `$MAKEFUN_OUTPUT_DIR`).

Per line: strip spaces, upper-case, then the IBAN is valid iff it is 15–34
characters, matches `^[A-Z]{2}\d{2}[A-Z0-9]+$`, and moving the first four
characters to the end and replacing A–Z with 10–35 gives an integer
congruent to 1 mod 97. If the first two cleaned characters are not both
ASCII letters, the country code is `XX`.

Method: one pass over the input bytes with a byte-classification table
(space / digit / letter / other — non-ASCII bytes are never ASCII letters,
digits, or spaces, exactly as the brief requires). Each line is processed
in two phases: the first four cleaned characters are consumed first, the
rest folds into a mod-97 remainder that is reduced only when it passes
10^7. The rearranged number is tail + first-four, and the first four
always contribute exactly six digits, so total mod 97 =
(tailRem × 27 + firstFour) mod 97, since 10^6 mod 97 = 27. Answer strings
are precomputed per country code; no BigInt, no regex, no per-line
allocation. Node standard library only, no network.

Checked against the kit's three public examples (byte-identical to the
reference outputs) and two generated 100,000-line sets covering valid,
one-error, wrong-length, edge check-digit, non-ASCII, punctuation, junk,
and long lines — verified against an independent BigInt oracle with zero
mismatches. Locally about 65–70 ms of own work per ~100k lines (plus Node
startup), versus ~135 ms for a reference-style implementation measured on
the same machine.

Try make.fun: https://make.fun/r/fk5m5avs
