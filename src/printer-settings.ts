import { PrintSettingError } from './errors';
import {
  PRINT_MODES,
  MEDIA_SIZES,
  MEDIA_TYPES,
  PRINT_QUALITIES,
  PAPER_SOURCES,
  COLOR_MODES,
  TWO_SIDED_VALUES,
} from './types';
import type { PrintJobSettings, PrintJobSettingsInput } from './types';

function generateRandomString(length: number): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function mergeWithDefaultSettings(input?: PrintJobSettingsInput): PrintJobSettings {
  const ps = input?.print_setting;

  return {
    job_name: input?.job_name ?? `job-${generateRandomString(8)}`,
    print_mode: input?.print_mode ?? 'document',
    print_setting: {
      media_size: ps?.media_size ?? 'ms_a4',
      media_type: ps?.media_type ?? 'mt_plainpaper',
      borderless: ps?.borderless ?? false,
      print_quality: ps?.print_quality ?? 'normal',
      source: ps?.source ?? 'auto',
      color_mode: ps?.color_mode ?? 'color',
      two_sided: ps?.two_sided ?? 'none',
      reverse_order: ps?.reverse_order ?? false,
      copies: ps?.copies ?? 1,
      collate: ps?.collate ?? true,
    },
  };
}

export function validateSettings(settings: PrintJobSettings): void {
  const allowedKeys = new Set(['job_name', 'print_mode', 'print_setting']);
  const extraKeys = Object.keys(settings).filter((k) => !allowedKeys.has(k));
  if (extraKeys.length > 0) {
    throw new PrintSettingError(`Invalid settings keys: ${extraKeys.join(', ')}`);
  }

  if (settings.job_name.length > 256) {
    throw new PrintSettingError(`Job name exceeds 256 characters: ${settings.job_name}`);
  }

  if (!(PRINT_MODES as readonly string[]).includes(settings.print_mode)) {
    throw new PrintSettingError(`Invalid print mode: ${settings.print_mode}`);
  }

  const ps = settings.print_setting;
  if (!ps) return;

  if (!(MEDIA_SIZES as readonly string[]).includes(ps.media_size)) {
    throw new PrintSettingError(`Invalid media size: ${ps.media_size}`);
  }

  if (!(MEDIA_TYPES as readonly string[]).includes(ps.media_type)) {
    throw new PrintSettingError(`Invalid media type: ${ps.media_type}`);
  }

  if (typeof ps.borderless !== 'boolean') {
    throw new PrintSettingError('borderless must be a boolean');
  }

  if (!(PRINT_QUALITIES as readonly string[]).includes(ps.print_quality)) {
    throw new PrintSettingError(`Invalid print quality: ${ps.print_quality}`);
  }

  if (!(PAPER_SOURCES as readonly string[]).includes(ps.source)) {
    throw new PrintSettingError(`Invalid paper source: ${ps.source}`);
  }

  if (!(COLOR_MODES as readonly string[]).includes(ps.color_mode)) {
    throw new PrintSettingError(`Invalid color mode: ${ps.color_mode}`);
  }

  if (!(TWO_SIDED_VALUES as readonly string[]).includes(ps.two_sided)) {
    throw new PrintSettingError(`Invalid two-sided value: ${ps.two_sided}`);
  }

  if (typeof ps.reverse_order !== 'boolean') {
    throw new PrintSettingError('reverse_order must be a boolean');
  }

  if (ps.two_sided !== 'none' && ps.reverse_order) {
    throw new PrintSettingError('Cannot use reverse order with two-sided printing.');
  }

  if (ps.copies < 1 || ps.copies > 99) {
    throw new PrintSettingError(`Invalid number of copies: ${ps.copies}`);
  }

  if (typeof ps.collate !== 'boolean') {
    throw new PrintSettingError('collate must be a boolean');
  }

  if (ps.two_sided !== 'none' && !ps.collate) {
    throw new PrintSettingError('Must collate when using two-sided printing.');
  }
}
