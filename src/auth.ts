import { AuthenticationError, ApiError } from './errors';

interface AuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  subject_id: string;
  error?: string;
}

export class AuthContext {
  readonly baseUrl: string;
  readonly printerEmail: string;
  private readonly clientId: string;
  private readonly clientSecret: string;

  private accessToken = '';
  private refreshToken = '';
  private expiresAt = 0;
  private subjectId = '';

  constructor(baseUrl: string, printerEmail: string, clientId: string, clientSecret: string) {
    this.baseUrl = baseUrl;
    this.printerEmail = printerEmail;
    this.clientId = clientId;
    this.clientSecret = clientSecret;
  }

  async initialize(): Promise<void> {
    await this.authenticate();
  }

  async deauthenticate(): Promise<void> {
    await this.send('DELETE', `/api/1/printing/printers/${this.subjectId}`);
  }

  get deviceId(): string {
    return this.subjectId;
  }

  get defaultHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.accessToken}`,
      'Content-Type': 'application/json',
    };
  }

  private async authenticate(): Promise<void> {
    if (this.expiresAt > Date.now()) return;

    const basicAuth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');

    const body =
      this.accessToken === ''
        ? new URLSearchParams({ grant_type: 'password', username: this.printerEmail, password: '' })
        : new URLSearchParams({ grant_type: 'refresh_token', refresh_token: this.refreshToken });

    const url = `${this.baseUrl}/api/1/printing/oauth2/auth/token?subject=printer`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${basicAuth}`,
        },
        body,
      });

      const data = (await response.json()) as AuthTokenResponse;

      if (data.error) throw new AuthenticationError(data.error);
      if (!response.ok) throw new AuthenticationError(`Authentication failed: ${response.status}`);

      if (this.accessToken === '') {
        this.refreshToken = data.refresh_token ?? '';
      }

      this.expiresAt = Date.now() + data.expires_in * 1000;
      this.accessToken = data.access_token;
      this.subjectId = data.subject_id;
    } catch (error) {
      if (error instanceof AuthenticationError) throw error;
      throw new AuthenticationError(error instanceof Error ? error.message : String(error));
    }
  }

  async send<T = any>(
    method: string,
    path: string,
    data?: unknown,
    headers?: Record<string, string>,
  ): Promise<T> {
    await this.authenticate();

    const requestHeaders = headers ?? this.defaultHeaders;
    const url = `${this.baseUrl}${path}`;

    const fetchOptions: RequestInit = { method, headers: requestHeaders };

    if (data !== undefined && data !== null) {
      if (Buffer.isBuffer(data) || data instanceof Uint8Array) {
        fetchOptions.body = data as unknown as BodyInit;
      } else {
        fetchOptions.body = JSON.stringify(data);
      }
    }

    try {
      const response = await fetch(url, fetchOptions);
      const contentType = response.headers.get('content-type') ?? '';
      let respData: any;

      if (contentType.includes('application/json')) {
        respData = await response.json();
      } else {
        const text = await response.text();
        if (text) {
          try {
            respData = JSON.parse(text);
          } catch {
            respData = { code: text };
          }
        }
      }

      if (respData?.code) throw new ApiError(respData.code);
      if (!response.ok) {
        throw new ApiError(`Request failed: ${response.status} ${response.statusText}`);
      }

      if (!respData || (typeof respData === 'object' && Object.keys(respData).length === 0)) {
        return { message: 'Request was successful, but no data was returned.' } as T;
      }

      return respData as T;
    } catch (error) {
      if (error instanceof ApiError || error instanceof AuthenticationError) throw error;
      throw new ApiError(error instanceof Error ? error.message : String(error));
    }
  }
}
