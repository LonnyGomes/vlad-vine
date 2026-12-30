/** Counts items by name, most frequent first. */
export function countBy<T>(
  items: readonly T[],
  nameOf: (item: T) => string,
): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(nameOf(item), (counts.get(nameOf(item)) ?? 0) + 1);
  }
  return Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

export function photos(count: number): string {
  return `${count} ${count === 1 ? 'photo' : 'photos'}`;
}
