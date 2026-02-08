// ── Print modes ──────────────────────────────────────────────────────

export const PRINT_MODES = ['document', 'photo'] as const;
export type PrintMode = (typeof PRINT_MODES)[number];

// ── Media sizes ─────────────────────────────────────────────────────

export const MEDIA_SIZES = [
  'ms_a3',
  'ms_a4',
  'ms_a5',
  'ms_a6',
  'ms_b5',
  'ms_tabloid',
  'ms_letter',
  'ms_legal',
  'ms_halfletter',
  'ms_kg',
  'ms_l',
  'ms_2l',
  'ms_10x12',
  'ms_8x10',
  'ms_hivision',
  'ms_5x8',
  'ms_postcard',
] as const;
export type MediaSize = (typeof MEDIA_SIZES)[number];

// ── Media types ─────────────────────────────────────────────────────

export const MEDIA_TYPES = [
  'mt_plainpaper',
  'mt_photopaper',
  'mt_hagaki',
  'mt_hagakiphoto',
  'mt_hagakiinkjet',
] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

// ── Print qualities ─────────────────────────────────────────────────

export const PRINT_QUALITIES = ['high', 'normal', 'draft'] as const;
export type PrintQuality = (typeof PRINT_QUALITIES)[number];

// ── Paper sources ───────────────────────────────────────────────────

export const PAPER_SOURCES = ['auto', 'rear', 'front1', 'front2', 'front3', 'front4'] as const;
export type PaperSource = (typeof PAPER_SOURCES)[number];

// ── Color modes ─────────────────────────────────────────────────────

export const COLOR_MODES = ['color', 'mono'] as const;
export type ColorMode = (typeof COLOR_MODES)[number];

// ── Two-sided ───────────────────────────────────────────────────────

export const TWO_SIDED_VALUES = ['none', 'long', 'short'] as const;
export type TwoSided = (typeof TWO_SIDED_VALUES)[number];

// ── Operated by ─────────────────────────────────────────────────────

export const OPERATED_BY_VALUES = ['user', 'operator'] as const;
export type OperatedBy = (typeof OPERATED_BY_VALUES)[number];

// ── Scan destination types ──────────────────────────────────────────

export const DESTINATION_TYPES = ['mail', 'url'] as const;
export type DestinationType = (typeof DESTINATION_TYPES)[number];

// ── Valid file extensions ───────────────────────────────────────────

export const VALID_EXTENSIONS = [
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'pdf',
  'jpeg',
  'jpg',
  'bmp',
  'gif',
  'png',
  'tiff',
] as const;
export type FileExtension = (typeof VALID_EXTENSIONS)[number];

// ── Print setting (fully resolved) ──────────────────────────────────

export interface PrintSetting {
  media_size: MediaSize;
  media_type: MediaType;
  borderless: boolean;
  print_quality: PrintQuality;
  source: PaperSource;
  color_mode: ColorMode;
  two_sided: TwoSided;
  reverse_order: boolean;
  copies: number;
  collate: boolean;
}

// ── Print job settings (fully resolved) ─────────────────────────────

export interface PrintJobSettings {
  job_name: string;
  print_mode: PrintMode;
  print_setting: PrintSetting;
}

// ── User-facing input types (all fields optional) ───────────────────

export interface PrintSettingInput {
  media_size?: MediaSize;
  media_type?: MediaType;
  borderless?: boolean;
  print_quality?: PrintQuality;
  source?: PaperSource;
  color_mode?: ColorMode;
  two_sided?: TwoSided;
  reverse_order?: boolean;
  copies?: number;
  collate?: boolean;
}

export interface PrintJobSettingsInput {
  job_name?: string;
  print_mode?: PrintMode;
  print_setting?: PrintSettingInput;
}

// ── API response types ──────────────────────────────────────────────

export interface PrintJobResponse {
  id: string;
  upload_uri: string;
}

export interface JobInfo {
  status: string;
  [key: string]: unknown;
}

export interface PrinterInfo {
  [key: string]: unknown;
}

export interface PrinterCapabilities {
  [key: string]: unknown;
}

export interface ScanDestination {
  id: string;
  alias_name: string;
  destination: string;
  type: DestinationType;
}

export interface ScanDestinationList {
  destinations: ScanDestination[];
}

// ── Client config ───────────────────────────────────────────────────

export interface ClientConfig {
  printerEmail?: string;
  clientId?: string;
  clientSecret?: string;
  baseUrl?: string;
}
