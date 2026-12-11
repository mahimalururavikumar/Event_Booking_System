import { Clock } from '../../src/utils/clock';

export class FakeClock implements Clock {
  private current: Date;

  constructor(initial: Date | string = '2026-06-01T10:00:00.000Z') {
    this.current = new Date(initial);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(date: Date | string): void {
    this.current = new Date(date);
  }

  advanceMs(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
