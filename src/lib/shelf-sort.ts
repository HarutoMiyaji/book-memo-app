import Storage from 'expo-sqlite/kv-store';

import { SHELF_SORTS, type ShelfSort } from '@/domain/bookshelf';

const KEY = 'shelf-sort';

export function getShelfSort(): ShelfSort {
  const value = Storage.getItemSync(KEY);
  return SHELF_SORTS.some((s) => s.value === value) ? (value as ShelfSort) : 'updated';
}

export function setShelfSort(sort: ShelfSort) {
  Storage.setItemSync(KEY, sort);
}
