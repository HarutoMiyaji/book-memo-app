import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { coverColor } from '@/lib/cover';
import { coverUri } from '@/lib/cover-image';

/** 表紙画像。なければ（読み込めなければ）タイトルから決まる色の表紙を出す */
export function BookCover({
  book,
  width,
  height,
  showTitle = false,
}: {
  book: { title: string; cover: string | null };
  width: number;
  height: number;
  showTitle?: boolean;
}) {
  const [failedFile, setFailedFile] = useState<string | null>(null);
  const radius = width >= 80 ? 8 : 6;

  if (book.cover && failedFile !== book.cover) {
    const file = book.cover;
    return (
      <Image
        source={{ uri: coverUri(file) }}
        style={[styles.image, { width, height, borderRadius: radius }]}
        contentFit="cover"
        transition={150}
        onError={() => setFailedFile(file)}
        accessibilityLabel={`${book.title}の表紙`}
      />
    );
  }

  return (
    <View style={[styles.color, { width, height, borderRadius: radius, backgroundColor: coverColor(book.title) }]}>
      {showTitle ? (
        <ThemedText style={styles.title} numberOfLines={3}>
          {book.title}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  image: { backgroundColor: '#8884' },
  color: { padding: 8, justifyContent: 'flex-end' },
  title: { color: '#ffffff', fontSize: 12, lineHeight: 16, fontWeight: 700 },
});
