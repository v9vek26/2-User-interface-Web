export type RelationshipDuration = { years: number; months: number; days: number; totalDays: number };

function utcDay(date: Date): Date { return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())); }
function addYears(date: Date, years: number): Date { const result = new Date(date); result.setUTCFullYear(result.getUTCFullYear() + years); return result; }
function addMonths(date: Date, months: number): Date { const result = new Date(date); result.setUTCMonth(result.getUTCMonth() + months); return result; }

export function getRelationshipDuration(startDate: string, now = new Date()): RelationshipDuration | null {
  const start = utcDay(new Date(startDate)); const today = utcDay(now);
  if (Number.isNaN(start.getTime()) || start > today) return null;
  let years = today.getUTCFullYear() - start.getUTCFullYear(); if (addYears(start, years) > today) years -= 1;
  const afterYears = addYears(start, years);
  let months = (today.getUTCFullYear() - afterYears.getUTCFullYear()) * 12 + today.getUTCMonth() - afterYears.getUTCMonth(); if (addMonths(afterYears, months) > today) months -= 1;
  const afterMonths = addMonths(afterYears, months);
  return { years, months, days: Math.round((today.getTime() - afterMonths.getTime()) / 86_400_000), totalDays: Math.floor((today.getTime() - start.getTime()) / 86_400_000) };
}

export function formatRelationshipDate(value: string): string { return new Intl.DateTimeFormat(undefined, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value)); }
