import * as Notifications from 'expo-notifications';
import Storage from 'expo-sqlite/kv-store';

const KEY = 'review-reminder';

export type ReminderSetting = { enabled: boolean; hour: number; minute: number };

const DEFAULT: ReminderSetting = { enabled: false, hour: 21, minute: 0 };

/** 選べる時刻（朝・昼・夜） */
export const REMINDER_HOURS = [7, 8, 12, 19, 21, 22];

export function getReminderSetting(): ReminderSetting {
  try {
    const raw = Storage.getItemSync(KEY);
    return raw ? { ...DEFAULT, ...JSON.parse(raw) } : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

/**
 * 設定を保存して、毎日の通知を入れ直す。
 * 通知を許可されなかったら false を返す（設定はオフのまま）。
 */
export async function saveReminderSetting(setting: ReminderSetting) {
  await Notifications.cancelAllScheduledNotificationsAsync();

  if (setting.enabled) {
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) {
      Storage.setItemSync(KEY, JSON.stringify({ ...setting, enabled: false }));
      return false;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '今日の復習',
        body: '忘れかけたころのカードを、数枚だけ見返しましょう。',
        data: { url: '/review' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: setting.hour,
        minute: setting.minute,
      },
    });
  }

  Storage.setItemSync(KEY, JSON.stringify(setting));
  return true;
}

/** アプリを開いている間に届いた通知も表示する */
export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}
