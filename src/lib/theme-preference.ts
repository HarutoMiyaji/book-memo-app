import Storage from 'expo-sqlite/kv-store';
import { Appearance } from 'react-native';

export type ThemePreference = 'auto' | 'light' | 'dark';

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'auto', label: '自動' },
  { value: 'light', label: 'ライト' },
  { value: 'dark', label: 'ダーク' },
];

const KEY = 'theme-preference';

export function getThemePreference(): ThemePreference {
  const value = Storage.getItemSync(KEY);
  return value === 'light' || value === 'dark' ? value : 'auto';
}

/**
 * アプリ全体の外観を切り替える。useColorScheme() やヘッダーなどのネイティブ部分もこれに従う。
 * 「自動」は iPhone の設定に合わせる。
 */
export function applyThemePreference(preference: ThemePreference) {
  Appearance.setColorScheme(preference === 'auto' ? 'unspecified' : preference);
}

export function setThemePreference(preference: ThemePreference) {
  Storage.setItemSync(KEY, preference);
  applyThemePreference(preference);
}
