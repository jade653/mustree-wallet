import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRecipientQr } from '../src/validate.ts';

const A = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed';
const T = '0xdAC17F958D2ee523a2206206994597C13D831ec7';

test('a bare address, as our receive screen shows it', () => {
  assert.deepEqual(parseRecipientQr(A), { address: A });
  assert.deepEqual(parseRecipientQr(`  ${A}\n`), { address: A });
});

test('EIP-681 links to an address', () => {
  assert.deepEqual(parseRecipientQr(`ethereum:${A}`), { address: A });
  assert.deepEqual(parseRecipientQr(`ethereum:pay-${A}`), { address: A });
  assert.deepEqual(parseRecipientQr(`ethereum:${A}@7601`), { address: A, chainId: 7601 });
  assert.deepEqual(parseRecipientQr(`ETHEREUM:${A}?value=1e18`), { address: A });
});

test('EIP-681 ERC-20 transfer links give the recipient, not the token', () => {
  assert.deepEqual(parseRecipientQr(`ethereum:${T}@1/transfer?address=${A}&uint256=1`), { address: A, chainId: 1, tokenAddress: T });
  assert.equal(parseRecipientQr(`ethereum:${T}/transfer?uint256=1`), null);
  assert.equal(parseRecipientQr(`ethereum:${T}/approve?address=${A}`), null);
});

test('anything else is not a recipient', () => {
  for (const text of ['', 'hello', A.slice(0, 41), `${A}0`, `https://example.com/?to=${A}`, `bitcoin:${A}`, `ethereum:${A}@0`, 'ethereum:vitalik.eth']) {
    assert.equal(parseRecipientQr(text), null, text);
  }
});
