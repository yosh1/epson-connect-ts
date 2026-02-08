import { AuthContext } from './auth';
import { ScannerError } from './errors';
import { DESTINATION_TYPES } from './types';
import type { DestinationType, ScanDestination, ScanDestinationList } from './types';

export class Scanner {
  private readonly authContext: AuthContext;
  private readonly path: string;
  private cache = new Map<string, ScanDestination>();
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  constructor(authContext: AuthContext) {
    this.authContext = authContext;
    this.path = `/api/1/scanning/scanners/${authContext.deviceId}/destinations`;
  }

  private async ensureInitialized(): Promise<void> {
    if (this.initialized) return;
    if (!this.initPromise) {
      this.initPromise = this.refresh().then(() => {
        this.initialized = true;
      });
    }
    await this.initPromise;
  }

  private async refresh(): Promise<ScanDestinationList> {
    const resp = await this.authContext.send<ScanDestinationList>('GET', this.path);
    this.cache.clear();
    for (const dest of resp.destinations) {
      this.cache.set(dest.id, dest);
    }
    this.initialized = true;
    return resp;
  }

  async list(useCache = false): Promise<ScanDestinationList> {
    if (useCache) {
      await this.ensureInitialized();
      return { destinations: [...this.cache.values()] };
    }
    return this.refresh();
  }

  async add(
    aliasName: string,
    destination: string,
    type: DestinationType = 'mail',
  ): Promise<ScanDestination> {
    await this.ensureInitialized();
    this.validateDestination(aliasName, destination, type);

    await this.authContext.send('POST', this.path, {
      alias_name: aliasName,
      destination,
      type,
    });

    const updated = await this.refresh();
    const added = updated.destinations.find((d) => d.alias_name === aliasName);
    if (!added) throw new ScannerError('Failed to add scanner destination.');
    return added;
  }

  async update(
    id: string,
    aliasName?: string,
    destination?: string,
    type?: DestinationType,
  ): Promise<ScanDestination> {
    await this.ensureInitialized();
    const cached = this.cache.get(id);
    if (!cached) throw new ScannerError('Scan destination is not yet registered.');

    const data: ScanDestination = {
      id,
      alias_name: aliasName ?? cached.alias_name,
      destination: destination ?? cached.destination,
      type: type ?? cached.type,
    };

    this.validateDestination(data.alias_name, data.destination, data.type);
    await this.authContext.send('PUT', this.path, data);
    this.cache.set(id, data);
    return data;
  }

  async remove(id: string): Promise<void> {
    await this.ensureInitialized();
    await this.authContext.send('DELETE', this.path, { id });
    this.cache.delete(id);
  }

  private validateDestination(
    aliasName: string,
    destination: string,
    type: DestinationType,
  ): void {
    if (aliasName.length < 1 || aliasName.length > 32) {
      throw new ScannerError('Alias name must be between 1 and 32 characters.');
    }
    if (destination.length < 4 || destination.length > 544) {
      throw new ScannerError('Destination must be between 4 and 544 characters.');
    }
    if (!(DESTINATION_TYPES as readonly string[]).includes(type)) {
      throw new ScannerError(`Invalid destination type: ${type}`);
    }
  }
}
