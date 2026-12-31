// Sequence votes and undo without blocking the next card or changing watchlist writes.
export function tasteQueue(send) {
  let tail = Promise.resolve();
  const enqueue = task => {
    const pending = tail.then(task);
    tail = pending.catch(() => {});
    return pending;
  };
  return {
    vote(enabled, movie, direction) {
      const saved = enqueue(async () => {
        if (!await enabled) return null;
        return (await send('vote',{movie,positive:direction === 1})).receipt;
      });
      return { saved, undo: () => enqueue(async () => {
        const receipt = await saved;
        if (receipt) await send('undo',{movie,receipt});
      }) };
    },
    flush: () => tail,
  };
}
