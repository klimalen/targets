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
  const ready = insets.top > 0 || insets.bottom > 0;
  return (
    <View style={styles.root}>
      <StatusBar style="light" translucent />
      {ready ? (
        <WebView
          source={{ uri: APP_URL }}
          style={styles.web}
          applicationNameForUserAgent="HabitsApp"
          allowsBackForwardNavigationGestures
          setSupportMultipleWindows={false}
          sharedCookiesEnabled
          automaticallyAdjustContentInsets={false}
          contentInsetAdjustmentBehavior="never"
          injectedJavaScriptBeforeContentLoaded={safeAreaScript(insets.top, insets.bottom)}
          injectedJavaScript={safeAreaScript(insets.top, insets.bottom)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f0f13' },
  web: { flex: 1, backgroundColor: '#0f0f13' },
});
