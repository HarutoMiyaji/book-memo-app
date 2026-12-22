import * as Notifications from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';

import { PRACTICE_REMINDER_ENABLED } from '@/constants/features';
import { listUpcomingPracticeTimes } from '@/db/queries';

/** 実践カードの通知に付ける識別子の頭（毎日の復習通知と見分けるため） */
export const PRACTICE_NOTIFICATION_PREFIX = 'practice-';

/**
 * 通知を許可してもらう（すでに許可されていれば何もしない）。
 * 許可されなくても、「試してみた？」は復習タブに出るので、実践の機能は使える。
 */
export async function ensureNotificationPermission() {
  const current = await Notifications.getPermissionsAsync();
  return current.granted || (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * 「試す日」を決めた実践カードの通知を、いまの DB の内容に合わせて入れ直す。
 * 通知が許可されていなければ何もしない。
 */
export async function syncPracticeNotifications(db: SQLiteDatabase) {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      if (n.identifier.startsWith(PRACTICE_NOTIFICATION_PREFIX)) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
    // 機能を止めているあいだは、すでに入れてあった通知を消すだけにする
    if (!PRACTICE_REMINDER_ENABLED) return;
    if (!(await Notifications.getPermissionsAsync()).granted) return;

    for (const { id, practice_at } of await listUpcomingPracticeTimes(db)) {
      await Notifications.scheduleNotificationAsync({
        identifier: `${PRACTICE_NOTIFICATION_PREFIX}${id}`,
        content: {
          title: '試してみた？',
          body: '「実践」カードを試す日です。やってみた結果を書き留めましょう。',
          data: { url: '/review' },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(practice_at) },
      });
    }
  } catch {
    // 通知が入れられなくても、アプリの動作には影響させない
  }
}
