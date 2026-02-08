// ── Classes ──────────────────────────────────────────────────────────
export { Client } from './client';
export { Printer } from './printer';
export { Scanner } from './scanner';
export { AuthContext } from './auth';

// ── Errors ──────────────────────────────────────────────────────────
export {
  ClientError,
  AuthenticationError,
  ApiError,
  PrinterError,
  PrintSettingError,
  ScannerError,
} from './errors';

// ── Settings utilities ──────────────────────────────────────────────
export { mergeWithDefaultSettings, validateSettings } from './printer-settings';

// ── Types ───────────────────────────────────────────────────────────
export type {
  PrintMode,
  MediaSize,
  MediaType,
  PrintQuality,
  PaperSource,
  ColorMode,
  TwoSided,
  OperatedBy,
  DestinationType,
  FileExtension,
  PrintSetting,
  PrintJobSettings,
  PrintSettingInput,
  PrintJobSettingsInput,
  PrintJobResponse,
  JobInfo,
  PrinterInfo,
  PrinterCapabilities,
  ScanDestination,
  ScanDestinationList,
  ClientConfig,
} from './types';

// ── Constants ───────────────────────────────────────────────────────
export {
  PRINT_MODES,
  MEDIA_SIZES,
  MEDIA_TYPES,
  PRINT_QUALITIES,
  PAPER_SOURCES,
  COLOR_MODES,
  TWO_SIDED_VALUES,
  OPERATED_BY_VALUES,
  DESTINATION_TYPES,
  VALID_EXTENSIONS,
} from './types';
