import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeAuth, validateAuth } from '../shared/auth.js';

const valid = { name: 'Jo', email: 'jo@example.com', password: ' abcdef ' };

test('missing and non-string fields produce field errors', () => {
  for (const body of [undefined, null, {}, { name: 42, email: [], password: {} }]) {
    assert.deepEqual(Object.keys(validateAuth(body, true)), ['name', 'email', 'password']);
    assert.deepEqual(Object.keys(validateAuth(body, false)), ['email', 'password']);
  }
});

test('normalization trims names and lowercases email while preserving password spaces', () => {
  assert.deepEqual(normalizeAuth({ ...valid, name: ' Jo ', email: ' Jo@Example.COM ' }), valid);
  assert.deepEqual(validateAuth(valid, true), {});
  assert.ok(validateAuth({ ...valid, name: ' J ' }, true).name);
  assert.ok(validateAuth({ ...valid, name: 'a'.repeat(81) }, true).name);
  assert.ok(validateAuth({ ...valid, email: 'jo@example..com' }, true).email);
  assert.ok(validateAuth({ ...valid, email: 'a'.repeat(250) + '@x.io' }, true).email);
});

test('only signup requires eight characters and both modes reject blank passwords', () => {
  const short = { ...valid, password: 'short' };
  assert.ok(validateAuth(short, true).password);
  assert.deepEqual(validateAuth(short, false), {});
  for (const signup of [true, false]) {
    assert.ok(validateAuth({ ...valid, password: '        ' }, signup).password);
  }
});

test('signup measures UTF-8 bytes and login defers the limit to the server', () => {
  const password = 'é'.repeat(36);
  assert.deepEqual(validateAuth({ ...valid, password }, true), {});
  const over = { ...valid, password: password + 'x' };
  assert.match(validateAuth(over, true).password, /72 bytes/);
  assert.deepEqual(validateAuth(over, false), {});
});
