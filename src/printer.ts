import { readFile } from 'node:fs/promises';
import { AuthContext } from './auth';
import { PrinterError } from './errors';
import { mergeWithDefaultSettings, validateSettings } from './printer-settings';
import { VALID_EXTENSIONS, OPERATED_BY_VALUES } from './types';
import type {
  PrintMode,
  OperatedBy,
  PrintJobSettingsInput,
  PrintJobSettings,
  PrintJobResponse,
  JobInfo,
  PrinterInfo,
  PrinterCapabilities,
} from './types';

export class Printer {
  private readonly authContext: AuthContext;

  private static readonly validExtensions = new Set<string>(VALID_EXTENSIONS);
  private static readonly validOperators = new Set<string>(OPERATED_BY_VALUES);

  constructor(authContext: AuthContext) {
    this.authContext = authContext;
  }

  get deviceId(): string {
    return this.authContext.deviceId;
  }

  async capabilities(mode: PrintMode): Promise<PrinterCapabilities> {
    const path = `/api/1/printing/printers/${this.deviceId}/capability/${mode}`;
    return this.authContext.send('GET', path);
  }

  async printSetting(
    settings?: PrintJobSettingsInput,
  ): Promise<PrintJobResponse & { settings: PrintJobSettings }> {
    const merged = mergeWithDefaultSettings(settings);
    validateSettings(merged);
    const path = `/api/1/printing/printers/${this.deviceId}/jobs`;
    const response = await this.authContext.send<PrintJobResponse>('POST', path, merged);
    return { ...response, settings: merged };
  }

  async uploadFile(uploadUri: string, filePath: string, printMode: PrintMode): Promise<unknown> {
    const extension = filePath.split('.').pop()?.toLowerCase() ?? '';
    if (!Printer.validExtensions.has(extension)) {
      throw new PrinterError(`"${extension}" is not a valid printing file extension.`);
    }

    const url = new URL(uploadUri);
    url.searchParams.set('File', `1.${extension}`);
    const path = url.pathname + url.search;

    const contentType = printMode === 'photo' ? 'image/jpeg' : 'application/octet-stream';

    let data: Buffer;

    if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
      const response = await fetch(filePath);
      data = Buffer.from(await response.arrayBuffer());
    } else {
      data = await readFile(filePath);
    }

    return this.authContext.send('POST', path, data, {
      'Content-Type': contentType,
      'Content-Length': data.length.toString(),
    });
  }

  async executePrint(jobId: string): Promise<unknown> {
    const path = `/api/1/printing/printers/${this.deviceId}/jobs/${jobId}/print`;
    return this.authContext.send('POST', path);
  }

  async print(filePath: string, settings?: PrintJobSettingsInput): Promise<string> {
    const jobData = await this.printSetting(settings);
    await this.uploadFile(jobData.upload_uri, filePath, jobData.settings.print_mode);
    await this.executePrint(jobData.id);
    return jobData.id;
  }

  async cancelPrint(jobId: string, operatedBy: OperatedBy = 'user'): Promise<unknown> {
    if (!Printer.validOperators.has(operatedBy)) {
      throw new PrinterError(`Invalid "operated_by" value: ${operatedBy}`);
    }

    const info = await this.jobInfo(jobId);
    if (!['pending', 'pending_held'].includes(info.status)) {
      throw new PrinterError(`Cannot cancel job with status "${info.status}".`);
    }

    const path = `/api/1/printing/printers/${this.deviceId}/jobs/${jobId}/cancel`;
    return this.authContext.send('POST', path, { operated_by: operatedBy });
  }

  async jobInfo(jobId: string): Promise<JobInfo> {
    const path = `/api/1/printing/printers/${this.deviceId}/jobs/${jobId}`;
    return this.authContext.send('GET', path);
  }

  async info(): Promise<PrinterInfo> {
    const path = `/api/1/printing/printers/${this.deviceId}`;
    return this.authContext.send('GET', path);
  }

  async notification(callbackUri: string, enabled = true): Promise<unknown> {
    const path = `/api/1/printing/printers/${this.deviceId}/settings/notifications`;
    return this.authContext.send('POST', path, {
      notification: enabled,
      callback_uri: callbackUri,
    });
  }
}
