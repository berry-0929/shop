export function toggleFavorite(favoriteIds, productId) {
  const updatedFavoriteIds = new Set(favoriteIds);

  if (updatedFavoriteIds.has(productId)) {
    updatedFavoriteIds.delete(productId);
  } else {
    updatedFavoriteIds.add(productId);
  }

  return updatedFavoriteIds;
}
