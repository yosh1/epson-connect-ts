import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AuthContext } from '../src/auth';
import { AuthenticationError, ApiError } from '../src/errors';

function mockFetchResponse(data: unknown, ok = true, contentType = 'application/json') {
  return {
    ok,
    status: ok ? 200 : 401,
    statusText: ok ? 'OK' : 'Unauthorized',
    json: async () => data,
    text: async () => JSON.stringify(data),
    headers: new Headers({ 'content-type': contentType }),
  };
}

describe('AuthContext', () => {
  let mockFetch: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockFetch = vi.fn();
    vi.stubGlobal('fetch', mockFetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const createCtx = () =>
    new AuthContext('https://api.epsonconnect.com', 'test@printer.com', 'client-id', 'client-secret');

  it('should initialize and set deviceId', async () => {
    mockFetch.mockResolvedValueOnce(
      mockFetchResponse({
        access_token: 'tok-1',
        refresh_token: 'ref-1',
        expires_in: 3600,
        subject_id: 'device-abc',
      }),
    );

    const ctx = createCtx();
    await ctx.initialize();

    expect(ctx.deviceId).toBe('device-abc');
    expect(mockFetch).toHaveBeenCalledOnce();

    const [url, opts] = mockFetch.mock.calls[0];
    expect(url).toContain('/oauth2/auth/token');
    expect(opts.method).toBe('POST');
    expect(opts.headers.Authorization).toMatch(/^Basic /);
  });

  it('should use password grant on first auth', async () => {
    mockFetch.mockResolvedValueOnce(
      mockFetchResponse({
        access_token: 'tok',
        refresh_token: 'ref',
        expires_in: 3600,
        subject_id: 'dev',
      }),
    );

    const ctx = createCtx();
    await ctx.initialize();

    const body: URLSearchParams = mockFetch.mock.calls[0][1].body;
    expect(body.get('grant_type')).toBe('password');
    expect(body.get('username')).toBe('test@printer.com');
  });

  it('should throw AuthenticationError on error field', async () => {
    mockFetch.mockResolvedValueOnce(
      mockFetchResponse({ error: 'invalid_grant' }),
    );

    const ctx = createCtx();
    const err = await ctx.initialize().catch((e: Error) => e);
    expect(err).toBeInstanceOf(AuthenticationError);
    expect(err.message).toBe('invalid_grant');
  });

  it('should throw AuthenticationError on non-ok response without error field', async () => {
    mockFetch.mockResolvedValueOnce(
      mockFetchResponse({ some: 'data' }, false),
    );

    const ctx = createCtx();
    await expect(ctx.initialize()).rejects.toThrow(AuthenticationError);
  });

  it('should send API requests with Bearer token', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'my-token',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev',
        }),
      )
      .mockResolvedValueOnce(mockFetchResponse({ info: 'printer-data' }));

    const ctx = createCtx();
    await ctx.initialize();
    const result = await ctx.send('GET', '/api/1/printing/printers/dev');

    expect(result).toEqual({ info: 'printer-data' });
    const [, sendOpts] = mockFetch.mock.calls[1];
    expect(sendOpts.headers.Authorization).toBe('Bearer my-token');
  });

  it('should use custom headers when provided (no Bearer added)', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'tok',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev',
        }),
      )
      .mockResolvedValueOnce(
        mockFetchResponse({ message: 'Request was successful, but no data was returned.' }),
      );

    const ctx = createCtx();
    await ctx.initialize();
    await ctx.send('POST', '/upload', Buffer.from('data'), {
      'Content-Type': 'application/octet-stream',
      'Content-Length': '4',
    });

    const [, sendOpts] = mockFetch.mock.calls[1];
    expect(sendOpts.headers['Content-Type']).toBe('application/octet-stream');
    expect(sendOpts.headers.Authorization).toBeUndefined();
  });

  it('should use refresh_token grant when token is expired', async () => {
    mockFetch.mockResolvedValueOnce(
      mockFetchResponse({
        access_token: 'tok-1',
        refresh_token: 'ref-1',
        expires_in: -10,
        subject_id: 'dev',
      }),
    );

    const ctx = createCtx();
    await ctx.initialize();

    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'tok-2',
          expires_in: 3600,
          subject_id: 'dev',
        }),
      )
      .mockResolvedValueOnce(mockFetchResponse({ data: 'ok' }));

    await ctx.send('GET', '/api/test');

    const refreshBody: URLSearchParams = mockFetch.mock.calls[1][1].body;
    expect(refreshBody.get('grant_type')).toBe('refresh_token');
    expect(refreshBody.get('refresh_token')).toBe('ref-1');
  });

  it('should skip auth when token is still valid', async () => {
    mockFetch.mockResolvedValueOnce(
      mockFetchResponse({
        access_token: 'tok',
        refresh_token: 'ref',
        expires_in: 3600,
        subject_id: 'dev',
      }),
    );

    const ctx = createCtx();
    await ctx.initialize();

    mockFetch.mockResolvedValueOnce(mockFetchResponse({ ok: true }));
    await ctx.send('GET', '/test');

    // Only 2 fetch calls: initial auth + send (no extra auth call)
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('should throw ApiError when response contains code field', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'tok',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev',
        }),
      )
      .mockResolvedValueOnce(mockFetchResponse({ code: 'SOME_ERROR' }));

    const ctx = createCtx();
    await ctx.initialize();

    const err = await ctx.send('GET', '/test').catch((e: Error) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe('SOME_ERROR');
  });

  it('should return success message for empty response', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'tok',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev',
        }),
      )
      .mockResolvedValueOnce(mockFetchResponse({}));

    const ctx = createCtx();
    await ctx.initialize();
    const result = await ctx.send('POST', '/test');

    expect(result.message).toContain('successful');
  });

  it('should handle non-JSON responses', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'tok',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev',
        }),
      )
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: async () => { throw new Error('not json'); },
        text: async () => 'Error text here',
        headers: new Headers({ 'content-type': 'text/plain' }),
      });

    const ctx = createCtx();
    await ctx.initialize();

    await expect(ctx.send('GET', '/test')).rejects.toThrow(ApiError);
  });

  it('should deauthenticate', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockFetchResponse({
          access_token: 'tok',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev-123',
        }),
      )
      .mockResolvedValueOnce(mockFetchResponse({}));

    const ctx = createCtx();
    await ctx.initialize();
    await ctx.deauthenticate();

    const [url, opts] = mockFetch.mock.calls[1];
    expect(url).toContain('/printers/dev-123');
    expect(opts.method).toBe('DELETE');
  });
});
