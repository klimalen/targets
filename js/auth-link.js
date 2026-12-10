/**
 * Email links for password reset and magic sign-in.
 *
 * Same shape as GAME. (klimalen/tennis): the message links to this site,
 * /auth/confirm?token_hash=…&type=recovery, and the page calls verifyOtp.
 * That token does not need the browser that asked for the email, so the
 * installed app can finish the link. A supabase.co/auth/v1/verify URL is the
 * old hop and is intentionally not treated as an app link.
 *
 * The iOS shell only accepts this host. The page accepts the path on whatever
 * origin served it (production, a preview, or a local check).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.HabitsAuthLink = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const AUTH_HOST = 'your-habits-calendar.vercel.app';
  const CONFIRM_PATH = '/auth/confirm';
  const EMAIL_OTP_TYPES = {
    recovery: true,
    magiclink: true,
    signup: true,
    invite: true,
    email_change: true,
    email: true,
  };

  function confirmUrl(raw) {
    if (typeof raw !== 'string') return null;
    const value = raw.trim();
    if (!value) return null;
    let url;
    try {
      url = new URL(value);
    } catch (e) {
      return null;
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    let path = url.pathname || '/';
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    if (path !== CONFIRM_PATH) return null;
    return url;
  }

  function parseAuthConfirm(raw) {
    const url = confirmUrl(raw);
    if (!url) return null;
    const tokenHash = url.searchParams.get('token_hash') || '';
    const type = (url.searchParams.get('type') || '').toLowerCase();
    if (!tokenHash || !EMAIL_OTP_TYPES[type]) return null;
    return { tokenHash: tokenHash, type: type };
  }

  return {
    AUTH_HOST: AUTH_HOST,
    CONFIRM_PATH: CONFIRM_PATH,
    parseAuthConfirm: parseAuthConfirm,
  };
});
