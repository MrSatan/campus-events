import { ErrorCode } from '@campus-events/shared';
import { describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError } from './api-client';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('ApiClient', () => {
  it('injects Authorization Bearer and auto-generates UUIDv4 Idempotency-Key only on mutating requests', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ items: [] }, 200))
      .mockResolvedValueOnce(jsonResponse({ id: 'reg-1', status: 'CONFIRMED' }, 201));

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    client.setAccessToken('access-token-1');

    await client.request('/events', { method: 'GET' });
    await client.request('/events/evt-1/registrations', {
      method: 'POST',
      body: {},
    });

    const getHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(getHeaders['Authorization']).toBe('Bearer access-token-1');
    expect(getHeaders['Idempotency-Key']).toBeUndefined();

    const postHeaders = fetchMock.mock.calls[1]?.[1]?.headers as Record<string, string>;
    expect(postHeaders['Authorization']).toBe('Bearer access-token-1');
    expect(postHeaders['Idempotency-Key']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('performs single-flight 401 refresh and replays concurrent mutations with the exact same Idempotency-Key', async () => {
    let refreshCalls = 0;
    const postIdempotencyKeys: string[] = [];

    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;

      if (url === '/api/auth/refresh') {
        refreshCalls += 1;
        return jsonResponse({
          accessToken: 'fresh-access-token',
          user: {
            id: 'u-1',
            email: 'student@campus.local',
            fullName: 'دانشجو',
            role: 'STUDENT',
            createdAt: new Date().toISOString(),
          },
        });
      }

      if (url === '/api/events/evt-1/registrations') {
        postIdempotencyKeys.push(headers['Idempotency-Key'] ?? '');
        if (headers['Authorization'] === 'Bearer expired-token') {
          return jsonResponse(
            {
              error: {
                code: ErrorCode.UNAUTHORIZED,
                message: 'توکن منقضی شده است.',
                statusCode: 401,
                timestamp: new Date().toISOString(),
                path: url,
              },
            },
            401,
          );
        }
        return jsonResponse({ status: 'CONFIRMED' }, 201);
      }

      if (url === '/api/registrations/me') {
        if (headers['Authorization'] === 'Bearer expired-token') {
          return jsonResponse(
            { error: { code: ErrorCode.UNAUTHORIZED, message: 'Unauthorized', statusCode: 401 } },
            401,
          );
        }
        return jsonResponse({ items: [] }, 200);
      }

      throw new Error(`Unexpected URL: ${url}`);
    });

    const onRefreshed = vi.fn();
    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    client.setAccessToken('expired-token');
    client.setSessionCallbacks({ onRefreshed });

    const [regRes, myRes] = await Promise.all([
      client.request<{ status: string }>('/events/evt-1/registrations', { method: 'POST' }),
      client.request<{ items: unknown[] }>('/registrations/me', { method: 'GET' }),
    ]);

    expect(regRes.status).toBe('CONFIRMED');
    expect(myRes.items).toEqual([]);
    expect(refreshCalls).toBe(1);
    expect(onRefreshed).toHaveBeenCalledTimes(1);
    expect(client.getAccessToken()).toBe('fresh-access-token');
    expect(postIdempotencyKeys).toHaveLength(2);
    expect(postIdempotencyKeys[0]).toBe(postIdempotencyKeys[1]);
  });

  it('clears session on failed refresh and parses structured Persian API and network errors', async () => {
    const onExpired = vi.fn();
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: {
              code: ErrorCode.CAPACITY_BELOW_CONFIRMED,
              message: 'ظرفیت جدید نمی‌تواند کمتر از ثبت‌نام قطعی باشد.',
              statusCode: 409,
              details: { fieldErrors: { capacity: ['حداقل ظرفیت مجاز ۵ است.'] } },
              timestamp: new Date().toISOString(),
              path: '/api/events/1',
            },
          },
          409,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockRejectedValueOnce(new TypeError('Network failure'));

    const client = new ApiClient({ baseUrl: '/api', fetchImpl: fetchMock });
    client.setAccessToken('token-1');
    client.setSessionCallbacks({ onExpired });

    await expect(
      client.request('/events/1', { method: 'PATCH', body: { capacity: 1 } }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: ErrorCode.CAPACITY_BELOW_CONFIRMED,
      statusCode: 409,
      fieldErrors: { capacity: ['حداقل ظرفیت مجاز ۵ است.'] },
    });

    await expect(client.request('/registrations/me')).rejects.toBeInstanceOf(ApiError);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(client.getAccessToken()).toBeNull();

    await expect(client.request('/events')).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
      isNetworkError: true,
      message: 'ارتباط با سرور برقرار نشد. لطفاً اتصال اینترنت خود را بررسی کنید.',
    });
  });
});
