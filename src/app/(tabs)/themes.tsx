import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button, EmptyState, Panel, TabScreen } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { listThemes } from '@/db/themes';
import { useDbQuery } from '@/hooks/use-db-query';

/** テーマ: 本をまたいでカードを集め、「この2つの主張は同じ？違う？」を考える */
export default function ThemesScreen() {
  const { data: themes } = useDbQuery(listThemes);

  return (
    <TabScreen title="テーマ" right={<Button small label="＋ 作る" onPress={() => router.push('/theme/new')} />}>
      {themes && themes.length === 0 ? (
        <EmptyState
          title="最初のテーマを作ろう"
          description="「習慣化」のように、複数の本に出てくる話をテーマにして、カードを集めます。"
        />
      ) : null}
      <View style={styles.list}>
        {themes?.map((theme) => (
          <Link key={theme.id} href={{ pathname: '/theme/[id]', params: { id: String(theme.id) } }} asChild>
            <Pressable accessibilityRole="button" style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
              <Panel>
                <ThemedText type="smallBold">{theme.name}</ThemedText>
                {theme.summary ? (
                  <ThemedText type="small" numberOfLines={2}>
                    {theme.summary}
                  </ThemedText>
                ) : null}
                <ThemedText type="small" themeColor="textSecondary">
                  {theme.card_count === 0 ? 'カードはまだありません' : `${theme.book_count}冊・${theme.card_count}枚`}
                </ThemedText>
              </Panel>
            </Pressable>
          </Link>
        ))}
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  list: { gap: Spacing.two },
});
