/**
 * Universal Link the iOS shell will open inside the WebView.
 * Host and path match the AASA file. Other site URLs stay in Safari.
 */
const AUTH_HOST = 'your-habits-calendar.vercel.app';
const CONFIRM_PATH = '/auth/confirm';

function isAuthConfirmUrl(raw) {
  if (typeof raw !== 'string') return false;
  const value = raw.trim();
  if (!value) return false;
  let url;
  try {
    url = new URL(value);
  } catch (e) {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.hostname !== AUTH_HOST) return false;
  let path = url.pathname || '/';
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return path === CONFIRM_PATH;
}

module.exports = { AUTH_HOST, CONFIRM_PATH, isAuthConfirmUrl };
