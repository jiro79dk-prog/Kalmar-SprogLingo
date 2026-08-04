/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Returns a new array containing the same elements as `items`, shuffled with the
 * Fisher–Yates algorithm.
 *
 * This replaces the `array.sort(() => Math.random() - 0.5)` pattern used previously in a
 * couple of places (content selection, the Memory game's card layout). That pattern is a
 * well-known non-uniform shuffle: because `sort`'s comparator isn't a fair coin flip across
 * all pairs, some orderings end up meaningfully more likely than others. It's not something
 * a player would necessarily notice consciously, but it does mean the "random" question order
 * and Memory card layout are subtly biased rather than genuinely uniform.
 */
export function shuffleArray<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
