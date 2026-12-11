/** Expected, user-facing failure (bad input, refused fetch). Message is safe to print. */
export class FreeTwinError extends Error {
  override name = 'FreeTwinError';
}
