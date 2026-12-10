import { useEffect, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const APP_URL = 'https://your-habits-calendar.vercel.app/';

function safeAreaScript(top, bottom) {
  return `(function(){
    function apply(){
      var root = document.documentElement;
      if (!root) return;
      root.style.setProperty('--safe-top','${top}px');
      root.style.setProperty('--safe-bottom','${bottom}px');
    }
    apply();
    document.addEventListener('DOMContentLoaded', apply);
  })();
  true;`;
}

export default function App() {
  const insets = useSafeAreaInsets();
  const webRef = useRef(null);
  const insetsRef = useRef(insets);
  insetsRef.current = insets;
  // Freeze the pre-load script. Updating that prop reloads the WebView,
  // and the first insets are often 0 even when the device has a notch.
  const initialScript = useRef(safeAreaScript(insets.top, insets.bottom)).current;

  const applyInsets = () => {
    const { top, bottom } = insetsRef.current;
    webRef.current?.injectJavaScript(safeAreaScript(top, bottom));
  };

  useEffect(() => {
    applyInsets();
  }, [insets.top, insets.bottom]);

  return (
    <View style={styles.root}>
      <StatusBar style="light" translucent />
      <WebView
        ref={webRef}
        source={{ uri: APP_URL }}
        style={styles.web}
        applicationNameForUserAgent="HabitsApp"
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        sharedCookiesEnabled
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        injectedJavaScriptBeforeContentLoaded={initialScript}
        onLoadEnd={applyInsets}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f0f13' },
  web: { flex: 1, backgroundColor: '#0f0f13' },
});
