import { useLocalSearchParams } from 'expo-router';

import { LinkPicker } from '@/components/link-picker';
import { StackScreen } from '@/components/ui';

/** このカードとつなげるカードを選ぶ専用画面（つながっているカードを上に、おすすめ・最近のカードをその下に） */
export default function LinkCardsScreen() {
  const cardId = Number(useLocalSearchParams<{ id: string }>().id);
  return (
    <StackScreen>
      <LinkPicker cardId={cardId} />
    </StackScreen>
  );
}
