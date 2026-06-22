/**
 * Returns a promise that resolves after the given number of milliseconds.
 * Used to space out polling requests to the Mock API.
 *
 * @param {number} ms - milliseconds to wait
 * @returns {Promise<void>}
 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
