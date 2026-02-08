import { AuthContext } from './auth';
import { Printer } from './printer';
import { Scanner } from './scanner';
import { ClientError } from './errors';
import type { ClientConfig } from './types';

export class Client {
  private readonly authContext: AuthContext;

  constructor(config: ClientConfig = {}) {
    const printerEmail = config.printerEmail || process.env.EPSON_CONNECT_API_PRINTER_EMAIL;
    if (!printerEmail) throw new ClientError('Printer email is required.');

    const clientId = config.clientId || process.env.EPSON_CONNECT_API_CLIENT_ID;
    if (!clientId) throw new ClientError('Client ID is required.');

    const clientSecret = config.clientSecret || process.env.EPSON_CONNECT_API_CLIENT_SECRET;
    if (!clientSecret) throw new ClientError('Client secret is required.');

    const baseUrl = config.baseUrl ?? 'https://api.epsonconnect.com';

    this.authContext = new AuthContext(baseUrl, printerEmail, clientId, clientSecret);
  }

  async initialize(): Promise<void> {
    await this.authContext.initialize();
  }

  async deauthenticate(): Promise<void> {
    await this.authContext.deauthenticate();
  }

  get printer(): Printer {
    return new Printer(this.authContext);
  }

  get scanner(): Scanner {
    return new Scanner(this.authContext);
  }
}
