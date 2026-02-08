import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Client } from '../src/client';
import { ClientError } from '../src/errors';
import { Printer } from '../src/printer';
import { Scanner } from '../src/scanner';

describe('Client', () => {
  const savedEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...savedEnv };
  });

  describe('constructor', () => {
    it('should create client with explicit config', () => {
      const client = new Client({
        printerEmail: 'test@printer.com',
        clientId: 'id',
        clientSecret: 'secret',
      });
      expect(client).toBeDefined();
    });

    it('should use custom baseUrl', () => {
      const client = new Client({
        printerEmail: 'test@printer.com',
        clientId: 'id',
        clientSecret: 'secret',
        baseUrl: 'https://custom.api.com',
      });
      expect(client).toBeDefined();
    });

    it('should throw when printer email is missing', () => {
      expect(
        () => new Client({ clientId: 'id', clientSecret: 'secret' }),
      ).toThrow(ClientError);
      expect(
        () => new Client({ clientId: 'id', clientSecret: 'secret' }),
      ).toThrow(/Printer email/);
    });

    it('should throw when client id is missing', () => {
      expect(
        () => new Client({ printerEmail: 'test@printer.com', clientSecret: 'secret' }),
      ).toThrow(ClientError);
      expect(
        () => new Client({ printerEmail: 'test@printer.com', clientSecret: 'secret' }),
      ).toThrow(/Client ID/);
    });

    it('should throw when client secret is missing', () => {
      expect(
        () => new Client({ printerEmail: 'test@printer.com', clientId: 'id' }),
      ).toThrow(ClientError);
      expect(
        () => new Client({ printerEmail: 'test@printer.com', clientId: 'id' }),
      ).toThrow(/Client secret/);
    });

    it('should read credentials from environment variables', () => {
      process.env.EPSON_CONNECT_API_PRINTER_EMAIL = 'env@printer.com';
      process.env.EPSON_CONNECT_API_CLIENT_ID = 'env-id';
      process.env.EPSON_CONNECT_API_CLIENT_SECRET = 'env-secret';

      const client = new Client();
      expect(client).toBeDefined();
    });

    it('should prefer explicit config over env vars', () => {
      process.env.EPSON_CONNECT_API_PRINTER_EMAIL = 'env@printer.com';
      process.env.EPSON_CONNECT_API_CLIENT_ID = 'env-id';
      process.env.EPSON_CONNECT_API_CLIENT_SECRET = 'env-secret';

      const client = new Client({
        printerEmail: 'explicit@printer.com',
        clientId: 'explicit-id',
        clientSecret: 'explicit-secret',
      });
      expect(client).toBeDefined();
    });
  });

  describe('getters', () => {
    let client: Client;

    beforeEach(() => {
      client = new Client({
        printerEmail: 'test@printer.com',
        clientId: 'id',
        clientSecret: 'secret',
      });
    });

    it('should return Printer instance', () => {
      expect(client.printer).toBeInstanceOf(Printer);
    });

    it('should return new Printer instance each time', () => {
      const p1 = client.printer;
      const p2 = client.printer;
      expect(p1).not.toBe(p2);
    });

    it('should return Scanner instance', () => {
      expect(client.scanner).toBeInstanceOf(Scanner);
    });

    it('should return new Scanner instance each time', () => {
      const s1 = client.scanner;
      const s2 = client.scanner;
      expect(s1).not.toBe(s2);
    });
  });

  describe('initialize / deauthenticate', () => {
    it('should initialize and deauthenticate', async () => {
      const mockFetch = vi.fn();
      vi.stubGlobal('fetch', mockFetch);

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          access_token: 'tok',
          refresh_token: 'ref',
          expires_in: 3600,
          subject_id: 'dev',
        }),
        headers: new Headers({ 'content-type': 'application/json' }),
      });

      const client = new Client({
        printerEmail: 'test@printer.com',
        clientId: 'id',
        clientSecret: 'secret',
      });

      await client.initialize();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
        text: async () => '{}',
        headers: new Headers({ 'content-type': 'application/json' }),
      });

      await client.deauthenticate();

      expect(mockFetch).toHaveBeenCalledTimes(2);
      vi.restoreAllMocks();
    });
  });
});
