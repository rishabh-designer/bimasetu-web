/**
 * One shared "work moved forward" signal, so NetraBot (beside the Setu™ wordmark) can look pleased
 * without each page knowing about it. Pages call announceProgress after an action succeeds.
 * Usage: announceProgress('small') after a task is done; announceProgress('big') when an opportunity is won.
 */
export type ProgressSize = 'small' | 'big';

const EVENT = 'setu:progress';

/** Tells anything listening that work just moved forward. */
export function announceProgress(size: ProgressSize = 'small') {
  window.dispatchEvent(new CustomEvent<ProgressSize>(EVENT, { detail: size }));
}

/** Listens for progress; returns a function that stops listening. */
export function listenForProgress(onProgress: (size: ProgressSize) => void) {
  const handle = (e: Event) =>
    onProgress((e as CustomEvent<ProgressSize>).detail);
  window.addEventListener(EVENT, handle);
  return () => window.removeEventListener(EVENT, handle);
}
