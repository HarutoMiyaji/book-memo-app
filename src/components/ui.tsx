import { useHeaderHeight } from 'expo-router/react-navigation';
import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type PressableProps,
  type ScrollViewProps,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export const ACCENT = '#208AEF';

/** タブ画面の外枠（上に安全領域、下にタブバー分の余白） */
export function TabScreen({
  title,
  right,
  children,
  ...scrollProps
}: { title: string; right?: ReactNode; children: ReactNode } & ScrollViewProps) {
  return (
    <ThemedView style={styles.fill}>
      <SafeAreaView edges={['top']} style={styles.fill}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: BottomTabInset + Spacing.six }]}
          keyboardShouldPersistTaps="handled"
          {...scrollProps}>
          <View style={styles.titleRow}>
            <ThemedText type="subtitle">{title}</ThemedText>
            {right}
          </View>
          {children}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

/**
 * スタック画面（ヘッダーあり）の外枠。
 * footer を渡すと、スクロールしても画面下に固定で表示する（「記録」ボタンなど）。
 */
export function StackScreen({
  children,
  footer,
  ...scrollProps
}: { children: ReactNode; footer?: ReactNode } & ScrollViewProps) {
  const headerHeight = useHeaderHeight();
  // iOS のヘッダーは半透明で中身の上に重なるため、ヘッダーの高さ分を上に空ける。
  // contentInsetAdjustmentBehavior="automatic" だと、キーボードが出たときの自動スクロールで
  // 中身がヘッダーの裏に持ち上がってしまうので、余白として自前で入れる。
  const topInset = Platform.OS === 'ios' ? headerHeight : 0;
  return (
    <ThemedView style={styles.fill}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset + Spacing.three, paddingBottom: footer ? 120 : Spacing.six },
        ]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="never"
        scrollIndicatorInsets={{ top: topInset }}
        {...scrollProps}>
        {children}
      </ScrollView>
      {footer ? (
        <ThemedView style={styles.footer}>
          <SafeAreaView edges={['bottom']} style={styles.footerInner}>
            {footer}
          </SafeAreaView>
        </ThemedView>
      ) : null}
    </ThemedView>
  );
}

type ButtonProps = PressableProps & {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  color?: string;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

export function Button({ label, variant = 'primary', color, style, small, disabled, ...props }: ButtonProps) {
  const theme = useTheme();
  const bg =
    color ?? (variant === 'primary' ? ACCENT : variant === 'danger' ? '#d9534f' : theme.backgroundElement);
  const fg = variant === 'secondary' && !color ? theme.text : '#ffffff';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={small ? 6 : undefined}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.75 : 1 },
        style,
      ]}
      {...props}>
      <ThemedText type={small ? 'smallBold' : 'default'} style={{ color: fg, fontWeight: 700 }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  color = ACCENT,
  onPress,
}: {
  label: string;
  selected: boolean;
  color?: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? color : theme.backgroundElement,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <ThemedText type="smallBold" style={{ color: selected ? '#ffffff' : theme.textSecondary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function Field({ label, style, multiline, ...props }: TextInputProps & { label?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      {label ? (
        <ThemedText type="smallBold" themeColor="textSecondary">
          {label}
        </ThemedText>
      ) : null}
      <TextInput
        placeholderTextColor={theme.textSecondary}
        multiline={multiline}
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          { color: theme.text, backgroundColor: theme.backgroundElement },
          style,
        ]}
        {...props}
      />
    </View>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {title}
        </ThemedText>
        {right}
      </View>
      {children}
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ThemedView type="backgroundElement" style={[styles.panel, style]}>
      {children}
    </ThemedView>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <Panel style={styles.empty}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary" style={styles.center}>
        {description}
      </ThemedText>
    </Panel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  footerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.two,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.three,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  button: {
    paddingVertical: Spacing.three - 4,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSmall: {
    paddingVertical: Spacing.one + 2,
    paddingHorizontal: Spacing.three - 4,
    borderRadius: 10,
  },
  chip: {
    paddingVertical: Spacing.one + 2,
    paddingHorizontal: Spacing.three - 4,
    borderRadius: 999,
  },
  field: { gap: Spacing.one },
  input: {
    fontSize: 16,
    paddingHorizontal: Spacing.three - 4,
    paddingVertical: Spacing.two + 2,
    borderRadius: 10,
  },
  inputMultiline: {
    minHeight: 120,
    textAlignVertical: 'top',
  },
  section: { gap: Spacing.two },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panel: {
    borderRadius: 14,
    padding: Spacing.three - 4,
    gap: Spacing.two,
  },
  empty: {
    alignItems: 'center',
    paddingVertical: Spacing.four,
  },
  center: { textAlign: 'center' },
});
