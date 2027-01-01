/**
 * Runs the steps one after the other, each after the one before has finished.
 * For writes whose order is part of the result, where `Promise.all` would not do.
 */
export async function inOrder<T>(
  items: readonly T[],
  step: (item: T, index: number) => Promise<unknown>,
): Promise<void> {
  await items.reduce<Promise<unknown>>((done, item, index) => done.then(() => step(item, index)), Promise.resolve());
}
