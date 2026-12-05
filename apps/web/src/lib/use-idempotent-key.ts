import { useCallback, useRef } from 'react';
import { ApiError, generateUuidV4 } from './api-client';

/**
 * Maintains a UUIDv4 `Idempotency-Key` per user intent:
 * - Generates a fresh key on the first attempt of an intent.
 * - Reuses the same key if the user retries after a transient network error (`isNetworkError`).
 * - Clears the stored key on completion or deterministic HTTP rejection so the next click starts fresh.
 */
export function useIdempotentKey() {
  const activeIntentRef = useRef<{ signature: string; key: string } | null>(null);

  const getKeyForIntent = useCallback((signature: string): string => {
    const current = activeIntentRef.current;
    if (current && current.signature === signature) {
      return current.key;
    }

    const nextKey = generateUuidV4();
    activeIntentRef.current = { signature, key: nextKey };
    return nextKey;
  }, []);

  const settleIntent = useCallback((error?: unknown) => {
    if (error instanceof ApiError && error.isNetworkError) {
      return;
    }
    activeIntentRef.current = null;
  }, []);

  return { getKeyForIntent, settleIntent };
}
