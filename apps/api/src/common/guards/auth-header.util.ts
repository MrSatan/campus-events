export interface ExtractedBearerHeader {
  headerPresent: boolean;
  token?: string;
}

/**
 * Parses an HTTP `Authorization: Bearer <token>` header without throwing.
 */
export function extractBearerHeader(
  rawHeader: string | string[] | undefined,
): ExtractedBearerHeader {
  if (rawHeader === undefined) {
    return { headerPresent: false };
  }
  if (typeof rawHeader !== 'string') {
    return { headerPresent: true };
  }

  const trimmed = rawHeader.trim();
  const spaceIndex = trimmed.indexOf(' ');
  if (spaceIndex <= 0) {
    return { headerPresent: true };
  }

  const scheme = trimmed.slice(0, spaceIndex);
  const token = trimmed.slice(spaceIndex + 1).trim();
  if (scheme.toLowerCase() !== 'bearer' || token.length === 0) {
    return { headerPresent: true };
  }

  return { headerPresent: true, token };
}
