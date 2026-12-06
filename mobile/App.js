import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

const APP_URL = 'https://your-habits-calendar.vercel.app/';

export default function App() {
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <WebView
        source={{ uri: APP_URL }}
        style={styles.web}
        applicationNameForUserAgent="HabitsApp"
        allowsBackForwardNavigationGestures
        setSupportMultipleWindows={false}
        sharedCookiesEnabled
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0f0f13' },
  web: { flex: 1, backgroundColor: '#0f0f13' },
});
