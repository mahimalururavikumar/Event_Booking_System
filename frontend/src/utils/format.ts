const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatPrice(amount: number): string {
  return currencyFormatter.format(amount);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return dateTimeFormatter.format(date);
}

export function isEventStarted(dateTimeIso: string, nowMs: number = Date.now()): boolean {
  return new Date(dateTimeIso).getTime() <= nowMs;
}

export function isEventSoldOut(seatsAvailable: number): boolean {
  return seatsAvailable <= 0;
}
