import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Printer } from '../src/printer';
import { PrinterError } from '../src/errors';
import type { AuthContext } from '../src/auth';

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn().mockResolvedValue(Buffer.from('file-content')),
}));

function createMockAuth() {
  return {
    deviceId: 'test-device',
    baseUrl: 'https://api.epsonconnect.com',
    send: vi.fn(),
  } as unknown as AuthContext & { send: ReturnType<typeof vi.fn> };
}

describe('Printer', () => {
  let mockAuth: ReturnType<typeof createMockAuth>;
  let printer: Printer;

  beforeEach(() => {
    mockAuth = createMockAuth();
    printer = new Printer(mockAuth);
    vi.clearAllMocks();
  });

  it('should return device id', () => {
    expect(printer.deviceId).toBe('test-device');
  });

  describe('capabilities', () => {
    it('should fetch document capabilities', async () => {
      mockAuth.send.mockResolvedValueOnce({ color_modes: ['color', 'mono'] });
      const result = await printer.capabilities('document');

      expect(result).toEqual({ color_modes: ['color', 'mono'] });
      expect(mockAuth.send).toHaveBeenCalledWith(
        'GET',
        '/api/1/printing/printers/test-device/capability/document',
      );
    });

    it('should fetch photo capabilities', async () => {
      mockAuth.send.mockResolvedValueOnce({ sizes: ['ms_l'] });
      await printer.capabilities('photo');

      expect(mockAuth.send).toHaveBeenCalledWith(
        'GET',
        '/api/1/printing/printers/test-device/capability/photo',
      );
    });
  });

  describe('printSetting', () => {
    it('should create print job with default settings', async () => {
      mockAuth.send.mockResolvedValueOnce({
        id: 'job-1',
        upload_uri: 'https://api.epsonconnect.com/upload?Key=abc',
      });

      const result = await printer.printSetting();

      expect(result.id).toBe('job-1');
      expect(result.settings.print_mode).toBe('document');
      expect(result.settings.print_setting.media_size).toBe('ms_a4');
      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        '/api/1/printing/printers/test-device/jobs',
        expect.objectContaining({ print_mode: 'document' }),
      );
    });

    it('should create print job with custom settings', async () => {
      mockAuth.send.mockResolvedValueOnce({
        id: 'job-2',
        upload_uri: 'https://api.epsonconnect.com/upload?Key=def',
      });

      const result = await printer.printSetting({
        print_mode: 'photo',
        print_setting: { copies: 5 },
      });

      expect(result.settings.print_mode).toBe('photo');
      expect(result.settings.print_setting.copies).toBe(5);
    });
  });

  describe('uploadFile', () => {
    it('should upload a local PDF file', async () => {
      mockAuth.send.mockResolvedValueOnce({ message: 'uploaded' });

      await printer.uploadFile(
        'https://api.epsonconnect.com/upload?Key=abc',
        '/path/to/file.pdf',
        'document',
      );

      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        expect.stringContaining('File=1.pdf'),
        expect.any(Buffer),
        expect.objectContaining({ 'Content-Type': 'application/octet-stream' }),
      );
    });

    it('should set image/jpeg content type for photo mode', async () => {
      mockAuth.send.mockResolvedValueOnce({ message: 'uploaded' });

      await printer.uploadFile(
        'https://api.epsonconnect.com/upload?Key=abc',
        '/path/to/file.jpg',
        'photo',
      );

      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        expect.stringContaining('File=1.jpg'),
        expect.any(Buffer),
        expect.objectContaining({ 'Content-Type': 'image/jpeg' }),
      );
    });

    it('should reject invalid file extension', async () => {
      await expect(
        printer.uploadFile('https://example.com/upload?Key=abc', 'test.xyz', 'document'),
      ).rejects.toThrow(PrinterError);
      await expect(
        printer.uploadFile('https://example.com/upload?Key=abc', 'test.xyz', 'document'),
      ).rejects.toThrow(/not a valid/);
    });

    it('should accept all valid extensions', async () => {
      const extensions = [
        'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
        'pdf', 'jpeg', 'jpg', 'bmp', 'gif', 'png', 'tiff',
      ];

      for (const ext of extensions) {
        mockAuth.send.mockResolvedValueOnce({ message: 'ok' });
        await expect(
          printer.uploadFile(`https://example.com/upload?Key=k`, `file.${ext}`, 'document'),
        ).resolves.toBeDefined();
      }
    });
  });

  describe('executePrint', () => {
    it('should execute a print job', async () => {
      mockAuth.send.mockResolvedValueOnce({ message: 'printing' });
      await printer.executePrint('job-1');

      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        '/api/1/printing/printers/test-device/jobs/job-1/print',
      );
    });
  });

  describe('print (full workflow)', () => {
    it('should run the full print flow and return job id', async () => {
      mockAuth.send
        .mockResolvedValueOnce({
          id: 'job-99',
          upload_uri: 'https://api.epsonconnect.com/upload?Key=xyz',
        })
        .mockResolvedValueOnce({ message: 'uploaded' })
        .mockResolvedValueOnce({ message: 'printing' });

      const jobId = await printer.print('/docs/report.pdf');

      expect(jobId).toBe('job-99');
      expect(mockAuth.send).toHaveBeenCalledTimes(3);
    });
  });

  describe('cancelPrint', () => {
    it('should cancel a pending job', async () => {
      mockAuth.send
        .mockResolvedValueOnce({ status: 'pending' })
        .mockResolvedValueOnce({ message: 'cancelled' });

      await printer.cancelPrint('job-1');

      expect(mockAuth.send).toHaveBeenCalledTimes(2);
      expect(mockAuth.send).toHaveBeenLastCalledWith(
        'POST',
        '/api/1/printing/printers/test-device/jobs/job-1/cancel',
        { operated_by: 'user' },
      );
    });

    it('should cancel with operator role', async () => {
      mockAuth.send
        .mockResolvedValueOnce({ status: 'pending_held' })
        .mockResolvedValueOnce({ message: 'cancelled' });

      await printer.cancelPrint('job-1', 'operator');

      expect(mockAuth.send).toHaveBeenLastCalledWith(
        'POST',
        expect.any(String),
        { operated_by: 'operator' },
      );
    });

    it('should reject cancel for non-pending job', async () => {
      mockAuth.send.mockResolvedValueOnce({ status: 'printing' });
      const err = await printer.cancelPrint('job-1').catch((e: Error) => e);
      expect(err).toBeInstanceOf(PrinterError);
      expect(err.message).toMatch(/Cannot cancel/);
    });

    it('should reject invalid operatedBy value', async () => {
      await expect(printer.cancelPrint('job-1', 'admin' as any)).rejects.toThrow(PrinterError);
    });
  });

  describe('jobInfo', () => {
    it('should return job info', async () => {
      mockAuth.send.mockResolvedValueOnce({ status: 'completed', pages: 2 });
      const info = await printer.jobInfo('job-1');

      expect(info.status).toBe('completed');
      expect(mockAuth.send).toHaveBeenCalledWith(
        'GET',
        '/api/1/printing/printers/test-device/jobs/job-1',
      );
    });
  });

  describe('info', () => {
    it('should return printer info', async () => {
      mockAuth.send.mockResolvedValueOnce({ model: 'ET-4850', serial: 'XYZ' });
      const info = await printer.info();

      expect(info).toEqual({ model: 'ET-4850', serial: 'XYZ' });
    });
  });

  describe('notification', () => {
    it('should enable notification', async () => {
      mockAuth.send.mockResolvedValueOnce({});
      await printer.notification('https://webhook.example.com/cb');

      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        '/api/1/printing/printers/test-device/settings/notifications',
        { notification: true, callback_uri: 'https://webhook.example.com/cb' },
      );
    });

    it('should disable notification', async () => {
      mockAuth.send.mockResolvedValueOnce({});
      await printer.notification('https://webhook.example.com/cb', false);

      expect(mockAuth.send).toHaveBeenCalledWith(
        'POST',
        expect.any(String),
        { notification: false, callback_uri: 'https://webhook.example.com/cb' },
      );
    });
  });
});
