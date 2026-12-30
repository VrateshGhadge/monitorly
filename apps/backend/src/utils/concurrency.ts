// Runs `task` for every item, at most `limit` at a time. When one finishes the
// next one starts, so a single slow item doesn't hold up all the others.
export async function forEachWithLimit<T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  const queue = items.values(); // shared, so each item is taken only once

  const worker = async () => {
    for (const item of queue) {
      await task(item);
    }
  };

  await Promise.all(Array.from({ length: limit }, worker));
}
