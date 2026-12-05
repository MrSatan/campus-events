function normalizeForStableJson(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeForStableJson(item));
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, entryValue]) => entryValue !== undefined)
      .toSorted(([a], [b]) => a.localeCompare(b));
    const normalized: Record<string, unknown> = {};
    for (const [key, entryValue] of entries) {
      normalized[key] = normalizeForStableJson(entryValue);
    }
    return normalized;
  }
  return value;
}

/**
 * Deterministically serializes JSON-compatible values regardless of object key order.
 */
export function stableStringify(value: unknown): string {
  return JSON.stringify(normalizeForStableJson(value)) ?? '';
}
