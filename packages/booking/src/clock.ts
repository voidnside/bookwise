/** Current epoch ms. Isolated from component files so render code stays pure. */
export function nowMs(): number {
  return Date.now();
}
