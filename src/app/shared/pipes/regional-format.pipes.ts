import { DatePipe, DecimalPipe, getCurrencySymbol, registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import { Pipe, PipeTransform, inject } from '@angular/core';
import { RegionalPreferencesService } from '../../services/regional-preferences.service';

registerLocaleData(localeDe);

function localeFor(numberFormat: string): string {
  return numberFormat === '1.234,56' ? 'de-DE' : 'en-US';
}

function offsetFor(timeZone: string): string {
  return timeZone.replace('UTC', '').replace('−', '-').replace('±', '+');
}

export function formatRegionalCurrency(
  value: number | string,
  preferences: RegionalPreferencesService,
  minimumFractionDigits = 2,
  maximumFractionDigits = 2,
): string {
  return new Intl.NumberFormat(localeFor(preferences.numberFormat), {
    style: 'currency',
    currency: preferences.currency,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(Number(value));
}

export function formatRegionalTime(value: Date | string | number, preferences: RegionalPreferencesService): string | null {
  const pattern = preferences.timeFormat === '12h' ? 'h:mm a' : 'HH:mm';
  return new DatePipe('en-US').transform(value, pattern, offsetFor(preferences.timeZone));
}

@Pipe({ name: 'regionalNumber', standalone: true, pure: false })
export class RegionalNumberPipe implements PipeTransform {
  private readonly preferences = inject(RegionalPreferencesService);
  private readonly pipe = new DecimalPipe('en-US');

  transform(value: number | string | null | undefined, digitsInfo = '1.0-3'): string | null {
    return this.pipe.transform(value, digitsInfo, localeFor(this.preferences.numberFormat));
  }
}

@Pipe({ name: 'regionalCurrency', standalone: true, pure: false })
export class RegionalCurrencyPipe implements PipeTransform {
  private readonly preferences = inject(RegionalPreferencesService);

  transform(value: number | string | null | undefined, digitsInfo = '1.2-2', currency = this.preferences.currency): string | null {
    if (value === null || value === undefined || value === '') return null;
    const [, fractionSpec] = digitsInfo.split('.');
    const [minimumFractionDigits, maximumFractionDigits] = (fractionSpec ?? '2-2').split('-').map(Number);
    return new Intl.NumberFormat(localeFor(this.preferences.numberFormat), {
      style: 'currency', currency,
      minimumFractionDigits: Number.isFinite(minimumFractionDigits) ? minimumFractionDigits : 2,
      maximumFractionDigits: Number.isFinite(maximumFractionDigits) ? maximumFractionDigits : 2,
    }).format(Number(value));
  }
}

@Pipe({ name: 'regionalCurrencySymbol', standalone: true, pure: false })
export class RegionalCurrencySymbolPipe implements PipeTransform {
  private readonly preferences = inject(RegionalPreferencesService);

  transform(_value?: unknown): string {
    return getCurrencySymbol(this.preferences.currency, 'narrow', localeFor(this.preferences.numberFormat));
  }
}

@Pipe({ name: 'regionalDate', standalone: true, pure: false })
export class RegionalDatePipe implements PipeTransform {
  private readonly preferences = inject(RegionalPreferencesService);
  private readonly pipe = new DatePipe('en-US');

  transform(value: Date | string | number | null | undefined, format?: string): string | null {
    const timePattern = this.preferences.timeFormat === '12h' ? 'h:mm a' : 'HH:mm';
    // Keep weekday-only labels (for example EEE), but use the configured date
    // pattern for every date display and the configured clock for datetime displays.
    const isWeekdayOnly = !!format && /^E+$/.test(format);
    const includesWeekday = !!format && /E/.test(format) && !isWeekdayOnly;
    const includesTime = !!format && (format === 'short' || /[hH]/.test(format));
    const pattern = isWeekdayOnly ? format! : `${this.preferences.dateFormat}${includesWeekday ? ' (EEEE)' : ''}${includesTime ? ` ${timePattern}` : ''}`;
    return this.pipe.transform(value, pattern, offsetFor(this.preferences.timeZone), localeFor(this.preferences.numberFormat));
  }
}

@Pipe({ name: 'regionalTime', standalone: true, pure: false })
export class RegionalTimePipe implements PipeTransform {
  private readonly preferences = inject(RegionalPreferencesService);
  private readonly pipe = new DatePipe('en-US');

  transform(value: Date | string | number | null | undefined, format?: string): string | null {
    const pattern = this.preferences.timeFormat === '12h' ? 'h:mm a' : 'HH:mm';
    return this.pipe.transform(value, pattern, offsetFor(this.preferences.timeZone), localeFor(this.preferences.numberFormat));
  }
}
