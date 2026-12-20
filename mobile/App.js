import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, NativeModules, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import authLink from './lib/auth-link';
import { getPushStatus, requestPushPermission, syncReminders } from './lib/reminders';

const APP_URL = 'https://your-habits-calendar.vercel.app/';

function deviceLocale() {
  try {
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager && NativeModules.SettingsManager.settings;
      const languages = settings && settings.AppleLanguages;
      if (languages && languages[0]) return String(languages[0]);
      if (settings && settings.AppleLocale) return String(settings.AppleLocale);
    }
    const androidLocale = NativeModules.I18nManager && NativeModules.I18nManager.localeIdentifier;
    if (androidLocale) return String(androidLocale);
  } catch (e) {}
  return '';
}

function safeAreaScript(top, bottom, locale) {
  const localeLiteral = JSON.stringify(locale || '');
  return `(function(){
    if (${localeLiteral}) window.__HABITS_NATIVE_LOCALE = ${localeLiteral};
    function apply(){
      var root = document.documentElement;
      if (!root) return;
      root.style.setProperty('--safe-top','${top}px');
      root.style.setProperty('--safe-bottom','${bottom}px');
    }
    function preventDoubleTapZoom(){
      var root = document.documentElement;
      if (!root || document.querySelector('style[data-habits-touch]')) return;
      root.style.touchAction = 'manipulation';
      var style = document.createElement('style');
      style.setAttribute('data-habits-touch','1');
      style.textContent = 'html{touch-action:manipulation}button,a,input,select,textarea,label,[role="button"]{touch-action:manipulation}';
      (document.head || root).appendChild(style);
    }
    apply();
    preventDoubleTapZoom();
    document.addEventListener('DOMContentLoaded', function(){
      apply();
      preventDoubleTapZoom();
    });
  })();
  true;`;
}

function replyToWeb(id, result) {
  const payload = JSON.stringify(result);
  const call = id
    ? `if (typeof window.__habitsBridgeReply === 'function') window.__habitsBridgeReply(${JSON.stringify(id)}, ${payload});`
    : '';
  return `(function(){ try { ${call} } catch (e) {} })(); true;`;
}

const APP_ACTIVE = `(function(){ try { window.dispatchEvent(new Event('habits-app-active')); } catch (e) {} })(); true;`;

export default function App() {
  const insets = useSafeAreaInsets();
  const webRef = useRef(null);
  // A normal launch stays on the site root. A password-reset or magic link
  // replaces it once iOS hands over the Universal Link.
  const [webUri, setWebUri] = useState(APP_URL);
  const insetsRef = useRef(insets);
  insetsRef.current = insets;
  const localeRef = useRef(deviceLocale());
  // Freeze the pre-load script. Updating that prop reloads the WebView,
  // and the first insets are often 0 even when the device has a notch.
  const initialScript = useRef(safeAreaScript(insets.top, insets.bottom, localeRef.current)).current;

  const applyInsets = () => {
    const { top, bottom } = insetsRef.current;
    webRef.current?.injectJavaScript(safeAreaScript(top, bottom, localeRef.current));
  };

  useEffect(() => {
    applyInsets();
  }, [insets.top, insets.bottom]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') webRef.current?.injectJavaScript(APP_ACTIVE);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    let live = true;
    function openAuthLink(url) {
      if (!live || !authLink.isAuthConfirmUrl(url)) return;
      setWebUri(url.trim());
    }
    Linking.getInitialURL().then(openAuthLink).catch(() => {});
    const sub = Linking.addEventListener('url', (event) => openAuthLink(event.url));
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  async function onMessage(event) {
    let message;
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch (e) {
      return;
    }
    if (!message || typeof message !== 'object') return;
    const id = typeof message.id === 'string' ? message.id : undefined;
    let result = null;
    if (message.type === 'push-status') result = await getPushStatus();
    else if (message.type === 'request-push') result = await requestPushPermission();
    else if (message.type === 'open-settings') {
      await Linking.openSettings();
      result = { ok: true };
    } else if (message.type === 'schedule-reminders') {
      result = await syncReminders(message.reminders);
    } else {
      return;
    }
    if (id) webRef.current?.injectJavaScript(replyToWeb(id, result));
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" translucent />
      <WebView
        ref={webRef}
        source={{ uri: webUri }}
        style={styles.web}
        applicationNameForUserAgent="HabitsApp"
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        sharedCookiesEnabled
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        injectedJavaScriptBeforeContentLoaded={initialScript}
        onLoadEnd={applyInsets}
        onMessage={(event) => {
          void onMessage(event);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f0f13' },
  web: { flex: 1, backgroundColor: '#0f0f13' },
});
