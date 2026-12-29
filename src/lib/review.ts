import * as StoreReview from 'expo-store-review';
import { Linking, Platform } from 'react-native';

/** 達成した回数がこの値になったときに、レビューをお願いする。アプリに合わせて変える。 */
const MILESTONES = [3, 10, 20];

/**
 * 使って良かったと感じる区切り（記録の保存・目標の達成など）の直後に呼ぶ。
 * count はそれまでに達成した回数。起動直後・操作の途中・ボタンを押した反応としては呼ばない。
 * ダイアログを実際に出すかは OS が決めるので、出たかどうかはアプリからはわからない。
 */
export async function requestReviewAtMilestone(count: number) {
  if (!MILESTONES.includes(count)) return;
  try {
    if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview();
  } catch {
    // レビュー依頼の失敗で、本来の操作を止めない。
  }
}

/**
 * 設定画面の「レビューを書く」ボタン用。ストアのページを開く。
 * app.json の ios.appStoreUrl / android.playStoreUrl を入れるまでは null になるので、
 * null のときはボタンを出さない。
 */
export function reviewPageUrl() {
  const url = StoreReview.storeUrl();
  if (!url) return null;
  if (Platform.OS !== 'ios') return url;
  return `${url}${url.includes('?') ? '&' : '?'}action=write-review`;
}

export async function openReviewPage() {
  const url = reviewPageUrl();
  if (url) await Linking.openURL(url);
}
