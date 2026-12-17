import assert from 'node:assert/strict';
import test from 'node:test';
import { toggleFavorite } from '../frontend/favorites.js';

test('찜 목록에 상품을 추가하거나 해제하고 원래 목록은 유지', () => {
  const original = new Set(['P01']);
  const added = toggleFavorite(original, 'P02');
  const removed = toggleFavorite(added, 'P01');

  assert.deepEqual(added, new Set(['P01', 'P02']));
  assert.deepEqual(removed, new Set(['P02']));
  assert.deepEqual(original, new Set(['P01']));
});
