import { test } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { isBcryptHash, verifyPassword } from './passwords.js';

test('verifies bcrypt passwords and rejects mismatches', async () => {
  const hash = await bcrypt.hash('correct-password', 4);

  assert.equal(isBcryptHash(hash), true);
  assert.equal(await verifyPassword('correct-password', hash), true);
  assert.equal(await verifyPassword('wrong-password', hash), false);
});

test('matches legacy plain-text values exactly', async () => {
  assert.equal(isBcryptHash('legacy-pass'), false);
  assert.equal(await verifyPassword('legacy-pass', 'legacy-pass'), true);
  assert.equal(await verifyPassword('wrong-pass', 'legacy-pass'), false);
});
