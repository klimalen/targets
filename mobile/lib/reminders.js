import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

/**
 * Local daily reminders. Fixed clock times belong on the phone, not on a
 * server cron: iOS fires a daily trigger from the device clock even when the
 * app is closed, and the time follows the phone's timezone.
 *
 * The expo-notifications config plugin is intentionally not added. That plugin
 * writes the aps-environment entitlement and would require the Push
 * Notifications capability (and often an APNs key) even though nothing here
 * calls getExpoPushTokenAsync. Autolinking still compiles the native module.
 *
 * GAME. (klimalen/tennis) uses the same WebView bridge for permission, but
 * sends remote Expo pushes because those notifications are events. This file
 * is the local-schedule half of that bridge.
 */

const PREFIX = 'habits-daily-';
const ALLOWED = new Set(['morning', 'day', 'evening']);
const CHANNEL = 'habits-reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Reminders',
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function getPushStatus() {
  try {
    const current = await Notifications.getPermissionsAsync();
    const status = current.status === 'granted' || current.status === 'denied'
      ? current.status
      : 'undetermined';
    return {
      status,
      canAskAgain: current.canAskAgain !== false,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    };
  } catch (error) {
    return { status: 'unavailable', canAskAgain: false, message: errorMessage(error) };
  }
}

/** Shows the iOS permission dialog only when the system has not answered yet. */
export async function requestPushPermission() {
  try {
    const current = await Notifications.getPermissionsAsync();
    let status = current.status;
    let canAskAgain = current.canAskAgain !== false;
    if (status !== 'granted') {
      const asked = await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowBadge: false, allowSound: true },
      });
      status = asked.status;
      canAskAgain = asked.canAskAgain !== false;
    }
    if (status !== 'granted') return { status: 'denied', canAskAgain };
    return {
      status: 'granted',
      canAskAgain: true,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
    };
  } catch (error) {
    return { status: 'error', canAskAgain: false, message: errorMessage(error) };
  }
}

/**
 * Replaces the three daily triggers. Disabled or empty slots are cancelled.
 * Daily triggers do not include a weekday, so they repeat every day.
 */
export async function syncReminders(reminders) {
  await ensureAndroidChannel();
  for (const id of ALLOWED) {
    await Notifications.cancelScheduledNotificationAsync(PREFIX + id).catch(() => {});
  }
  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== 'granted') {
    return { ok: true, scheduled: 0, status: perm.status === 'denied' ? 'denied' : 'undetermined' };
  }
  let scheduled = 0;
  const list = Array.isArray(reminders) ? reminders : [];
  for (const item of list) {
    if (!item || !item.enabled || !ALLOWED.has(item.id)) continue;
    const title = clip(item.title, 42);
    if (!title) continue;
    const hour = Number(item.hour);
    const minute = Number(item.minute);
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) continue;
    const subtitle = clip(item.subtitle, 50);
    await Notifications.scheduleNotificationAsync({
      identifier: PREFIX + item.id,
      content: {
        title,
        subtitle: subtitle || undefined,
        sound: true,
        data: { slot: item.id },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: CHANNEL,
      },
    });
    scheduled += 1;
  }
  return { ok: true, scheduled, status: 'granted' };
}

function clip(value, max) {
  const text = String(value == null ? '' : value).replace(/[\r\n]+/g, ' ').trim();
  return text.length <= max ? text : text.slice(0, max);
}

function errorMessage(error) {
  return error instanceof Error ? error.message : 'notification failed';
}
