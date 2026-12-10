import test from 'node:test';
import assert from 'node:assert/strict';
import HabitsAuthLink from './auth-link.js';
import { isAuthConfirmUrl } from '../mobile/lib/auth-link.js';

const TOKEN = 'pkce_exampletoken';
const PROD = 'https://your-habits-calendar.vercel.app/auth/confirm?token_hash=' + TOKEN + '&type=recovery';

test('page reads a GAME-style recovery link', () => {
  assert.deepEqual(HabitsAuthLink.parseAuthConfirm(PROD), { tokenHash: TOKEN, type: 'recovery' });
});

test('page reads a magic link on any origin that served the app', () => {
  const local = 'http://127.0.0.1:8765/auth/confirm/?token_hash=' + TOKEN + '&type=MagicLink';
  assert.deepEqual(HabitsAuthLink.parseAuthConfirm(local), { tokenHash: TOKEN, type: 'magiclink' });
});

test('page ignores the old supabase verify hop and other paths', () => {
  assert.equal(HabitsAuthLink.parseAuthConfirm(
    'https://zwucnogryxntjypbfpwe.supabase.co/auth/v1/verify?token=' + TOKEN + '&type=recovery&redirect_to=https://your-habits-calendar.vercel.app'
  ), null);
  assert.equal(HabitsAuthLink.parseAuthConfirm('https://your-habits-calendar.vercel.app/'), null);
  assert.equal(HabitsAuthLink.parseAuthConfirm('https://your-habits-calendar.vercel.app/auth/confirm?type=recovery'), null);
  assert.equal(HabitsAuthLink.parseAuthConfirm('https://your-habits-calendar.vercel.app/auth/confirm?token_hash=' + TOKEN + '&type=other'), null);
});

test('shell accepts only the production confirm link', () => {
  assert.equal(isAuthConfirmUrl(PROD), true);
  assert.equal(isAuthConfirmUrl(PROD.replace('/auth/confirm?', '/auth/confirm/?')), true);
  assert.equal(isAuthConfirmUrl('http://127.0.0.1:8765/auth/confirm?token_hash=' + TOKEN + '&type=recovery'), false);
  assert.equal(isAuthConfirmUrl('https://zwucnogryxntjypbfpwe.supabase.co/auth/v1/verify?token=' + TOKEN + '&type=recovery'), false);
  assert.equal(isAuthConfirmUrl('https://your-habits-calendar.vercel.app/'), false);
  assert.equal(isAuthConfirmUrl('https://example.com/auth/confirm?token_hash=' + TOKEN + '&type=recovery'), false);
  assert.equal(isAuthConfirmUrl(''), false);
});
