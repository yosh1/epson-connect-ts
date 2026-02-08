import { describe, it, expect } from 'vitest';
import { mergeWithDefaultSettings, validateSettings } from '../src/printer-settings';
import { PrintSettingError } from '../src/errors';

describe('mergeWithDefaultSettings', () => {
  it('should return all defaults when called with no arguments', () => {
    const result = mergeWithDefaultSettings();
    expect(result.job_name).toMatch(/^job-[a-zA-Z]{8}$/);
    expect(result.print_mode).toBe('document');
    expect(result.print_setting).toEqual({
      media_size: 'ms_a4',
      media_type: 'mt_plainpaper',
      borderless: false,
      print_quality: 'normal',
      source: 'auto',
      color_mode: 'color',
      two_sided: 'none',
      reverse_order: false,
      copies: 1,
      collate: true,
    });
  });

  it('should preserve user-provided values', () => {
    const result = mergeWithDefaultSettings({
      job_name: 'my-job',
      print_mode: 'photo',
      print_setting: { copies: 3, media_size: 'ms_a3' },
    });
    expect(result.job_name).toBe('my-job');
    expect(result.print_mode).toBe('photo');
    expect(result.print_setting.copies).toBe(3);
    expect(result.print_setting.media_size).toBe('ms_a3');
    expect(result.print_setting.media_type).toBe('mt_plainpaper');
  });

  it('should handle boolean false values correctly (no falsy override)', () => {
    const result = mergeWithDefaultSettings({
      print_setting: { collate: false, borderless: true },
    });
    expect(result.print_setting.collate).toBe(false);
    expect(result.print_setting.borderless).toBe(true);
  });

  it('should handle empty print_setting', () => {
    const result = mergeWithDefaultSettings({ print_setting: {} });
    expect(result.print_setting.media_size).toBe('ms_a4');
    expect(result.print_setting.copies).toBe(1);
  });
});

describe('validateSettings', () => {
  it('should pass with valid default settings', () => {
    const settings = mergeWithDefaultSettings();
    expect(() => validateSettings(settings)).not.toThrow();
  });

  it('should pass with all valid options', () => {
    const settings = mergeWithDefaultSettings({
      print_mode: 'photo',
      print_setting: {
        media_size: 'ms_letter',
        media_type: 'mt_photopaper',
        borderless: true,
        print_quality: 'high',
        source: 'rear',
        color_mode: 'mono',
        two_sided: 'none',
        reverse_order: true,
        copies: 5,
        collate: false,
      },
    });
    expect(() => validateSettings(settings)).not.toThrow();
  });

  it('should throw for invalid print mode', () => {
    const settings = mergeWithDefaultSettings({ print_mode: 'invalid' as any });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
    expect(() => validateSettings(settings)).toThrow(/Invalid print mode/);
  });

  it('should throw for job name exceeding 256 chars', () => {
    const settings = mergeWithDefaultSettings({ job_name: 'a'.repeat(257) });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
    expect(() => validateSettings(settings)).toThrow(/exceeds 256/);
  });

  it('should throw for invalid media size', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { media_size: 'ms_invalid' as any } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for invalid media type', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { media_type: 'mt_invalid' as any } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for invalid print quality', () => {
    const settings = mergeWithDefaultSettings({
      print_setting: { print_quality: 'ultra' as any },
    });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for invalid paper source', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { source: 'side' as any } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for invalid color mode', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { color_mode: 'sepia' as any } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for invalid two-sided value', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { two_sided: 'both' as any } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for copies < 1', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { copies: 0 } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for copies > 99', () => {
    const settings = mergeWithDefaultSettings({ print_setting: { copies: 100 } });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for reverse_order with two-sided long', () => {
    const settings = mergeWithDefaultSettings({
      print_setting: { two_sided: 'long', reverse_order: true },
    });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
    expect(() => validateSettings(settings)).toThrow(/reverse order/);
  });

  it('should throw for reverse_order with two-sided short', () => {
    const settings = mergeWithDefaultSettings({
      print_setting: { two_sided: 'short', reverse_order: true },
    });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
  });

  it('should throw for collate false with two-sided', () => {
    const settings = mergeWithDefaultSettings({
      print_setting: { two_sided: 'long', collate: false },
    });
    expect(() => validateSettings(settings)).toThrow(PrintSettingError);
    expect(() => validateSettings(settings)).toThrow(/Must collate/);
  });

  it('should throw for extra top-level keys', () => {
    const settings = { ...mergeWithDefaultSettings(), unknown_key: 'val' };
    expect(() => validateSettings(settings as any)).toThrow(PrintSettingError);
    expect(() => validateSettings(settings as any)).toThrow(/Invalid settings keys/);
  });
});
