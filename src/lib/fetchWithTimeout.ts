/**
 * Wraps fetch() with an AbortController timeout so hung requests fail gracefully
 * with a friendly message instead of stalling the UI forever.
 */
export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 35_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

export function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}
