import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Scanner } from '../src/scanner';
import { ScannerError } from '../src/errors';
import type { AuthContext } from '../src/auth';

function createMockAuth() {
  return {
    deviceId: 'test-device',
    send: vi.fn(),
  } as unknown as AuthContext & { send: ReturnType<typeof vi.fn> };
}

describe('Scanner', () => {
  let mockAuth: ReturnType<typeof createMockAuth>;
  let scanner: Scanner;

  beforeEach(() => {
    mockAuth = createMockAuth();
    scanner = new Scanner(mockAuth);
    vi.clearAllMocks();
  });

  describe('list', () => {
    it('should list destinations from API', async () => {
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '1', alias_name: 'Home', destination: 'home@test.com', type: 'mail' },
          { id: '2', alias_name: 'Work', destination: 'work@test.com', type: 'mail' },
        ],
      });

      const result = await scanner.list();

      expect(result.destinations).toHaveLength(2);
      expect(mockAuth.send).toHaveBeenCalledWith(
        'GET',
        '/api/1/scanning/scanners/test-device/destinations',
      );
    });

    it('should return cached destinations', async () => {
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '1', alias_name: 'Home', destination: 'home@test.com', type: 'mail' },
        ],
      });

      await scanner.list();
      const cached = await scanner.list(true);

      expect(cached.destinations).toHaveLength(1);
      expect(cached.destinations[0].alias_name).toBe('Home');
      expect(mockAuth.send).toHaveBeenCalledTimes(1); // Only one API call
    });

    it('should refresh cache on non-cached list', async () => {
      mockAuth.send
        .mockResolvedValueOnce({ destinations: [{ id: '1', alias_name: 'A', destination: 'a@a.com', type: 'mail' }] })
        .mockResolvedValueOnce({ destinations: [{ id: '2', alias_name: 'B', destination: 'b@b.com', type: 'mail' }] });

      await scanner.list();
      const result = await scanner.list(false);

      expect(result.destinations).toHaveLength(1);
      expect(result.destinations[0].alias_name).toBe('B');
      expect(mockAuth.send).toHaveBeenCalledTimes(2);
    });
  });

  describe('add', () => {
    it('should add a new destination', async () => {
      // ensureInitialized -> refresh
      mockAuth.send.mockResolvedValueOnce({ destinations: [] });
      // add call
      mockAuth.send.mockResolvedValueOnce({ message: 'success' });
      // refresh after add
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '10', alias_name: 'New', destination: 'new@test.com', type: 'mail' },
        ],
      });

      const result = await scanner.add('New', 'new@test.com');

      expect(result.id).toBe('10');
      expect(result.alias_name).toBe('New');
      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        expect.stringContaining('destinations'),
        { alias_name: 'New', destination: 'new@test.com', type: 'mail' },
      );
    });

    it('should add a URL-type destination', async () => {
      mockAuth.send.mockResolvedValueOnce({ destinations: [] });
      mockAuth.send.mockResolvedValueOnce({ message: 'success' });
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '11', alias_name: 'Server', destination: 'https://example.com/scan', type: 'url' },
        ],
      });

      const result = await scanner.add('Server', 'https://example.com/scan', 'url');
      expect(result.type).toBe('url');
    });

    it('should throw if destination not found after add', async () => {
      mockAuth.send.mockResolvedValueOnce({ destinations: [] });
      mockAuth.send.mockResolvedValueOnce({ message: 'success' });
      mockAuth.send.mockResolvedValueOnce({ destinations: [] }); // empty after refresh

      await expect(scanner.add('Ghost', 'ghost@test.com')).rejects.toThrow(ScannerError);
    });
  });

  describe('update', () => {
    it('should update an existing destination', async () => {
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '1', alias_name: 'Old', destination: 'old@test.com', type: 'mail' },
        ],
      });
      await scanner.list();

      mockAuth.send.mockResolvedValueOnce({ message: 'success' });
      const result = await scanner.update('1', 'Updated');

      expect(result.alias_name).toBe('Updated');
      expect(result.destination).toBe('old@test.com'); // preserved from cache
      expect(result.type).toBe('mail');
    });

    it('should update only specified fields', async () => {
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '1', alias_name: 'Name', destination: 'a@a.com', type: 'mail' },
        ],
      });
      await scanner.list();

      mockAuth.send.mockResolvedValueOnce({ message: 'success' });
      const result = await scanner.update('1', undefined, 'b@b.com');

      expect(result.alias_name).toBe('Name');
      expect(result.destination).toBe('b@b.com');
    });

    it('should throw for non-existent destination', async () => {
      mockAuth.send.mockResolvedValueOnce({ destinations: [] });
      await scanner.list();

      await expect(scanner.update('999')).rejects.toThrow(ScannerError);
      await expect(scanner.update('999')).rejects.toThrow(/not yet registered/);
    });
  });

  describe('remove', () => {
    it('should remove a destination and update cache', async () => {
      mockAuth.send.mockResolvedValueOnce({
        destinations: [
          { id: '1', alias_name: 'Test', destination: 'test@test.com', type: 'mail' },
        ],
      });
      await scanner.list();

      mockAuth.send.mockResolvedValueOnce({});
      await scanner.remove('1');

      const cached = await scanner.list(true);
      expect(cached.destinations).toHaveLength(0);
    });
  });

  describe('validation', () => {
    beforeEach(async () => {
      mockAuth.send.mockResolvedValueOnce({ destinations: [] });
    });

    it('should reject empty alias name', async () => {
      await expect(scanner.add('', 'test@test.com')).rejects.toThrow(ScannerError);
      await expect(scanner.add('', 'test@test.com')).rejects.toThrow(/1 and 32/);
    });

    it('should reject alias name > 32 characters', async () => {
      await expect(scanner.add('a'.repeat(33), 'test@test.com')).rejects.toThrow(ScannerError);
    });

    it('should reject destination < 4 characters', async () => {
      await expect(scanner.add('test', 'ab')).rejects.toThrow(ScannerError);
      await expect(scanner.add('test', 'ab')).rejects.toThrow(/4 and 544/);
    });

    it('should reject destination > 544 characters', async () => {
      await expect(scanner.add('test', 'a'.repeat(545))).rejects.toThrow(ScannerError);
    });

    it('should reject invalid destination type', async () => {
      await expect(scanner.add('test', 'test@test.com', 'ftp' as any)).rejects.toThrow(
        ScannerError,
      );
      await expect(scanner.add('test', 'test@test.com', 'ftp' as any)).rejects.toThrow(
        /Invalid destination type/,
      );
    });
  });
});
