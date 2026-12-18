import dayjs, { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import mastersService, { Calendar } from '../services/masters';

let cached: Promise<Calendar> | null = null;

/** The working calendar (Masters · Working calendar), loaded once per session. */
function load() {
  if (!cached)
    cached = mastersService.calendar().catch((e) => {
      cached = null;
      throw e;
    });
  return cached;
}

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

/**
 * Date pickers that only offer working time (feedback #12): weekends, holidays and hours outside the working
 * day are greyed out, the way the server checks them. Before the calendar has loaded nothing is blocked
 * except the past — the server still rejects a non-working time.
 */
export function useWorkCalendar() {
  const [cal, setCal] = useState<Calendar | null>(null);
  useEffect(() => {
    let live = true;
    load()
      .then((c) => live && setCal(c))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const isWorkDay = (d: Dayjs) => {
    if (!cal) return true;
    const iso = d.day() === 0 ? 7 : d.day();
    return (
      cal.workDays.includes(iso) &&
      !cal.holidays.some((h) => dayjs(h.date).isSame(d, 'day'))
    );
  };
  const hm = (s: string) => s.split(':').map(Number) as [number, number];

  /** opts.after: 'today' allows today; 'tomorrow' starts tomorrow. */
  const disabledDate = (d: Dayjs, opts?: { from?: 'today' | 'tomorrow' }) => {
    if (!d) return false;
    const from = opts?.from === 'tomorrow' ? dayjs().add(1, 'day') : dayjs();
    return d.isBefore(from, 'day') || !isWorkDay(d);
  };

  /** For showTime pickers: hours and minutes outside the working day, and the past today. */
  const disabledTime = (d: Dayjs | null) => {
    if (!cal) return {};
    const [sh, sm] = hm(cal.workStart);
    const [eh, em] = hm(cal.workEnd);
    const now = dayjs();
    const today = !!d && d.isSame(now, 'day');
    return {
      disabledHours: () =>
        range(0, 24).filter(
          (h) =>
            h < sh ||
            h > eh ||
            (h === eh && em === 0) ||
            (today && h < now.hour()),
        ),
      disabledMinutes: (h: number) =>
        range(0, 60).filter(
          (m) =>
            (h === sh && m < sm) ||
            (h === eh && m >= em) ||
            (today && h === now.hour() && m <= now.minute()),
        ),
    };
  };

  const hint = cal
    ? `Working days only, ${cal.workStart}–${cal.workEnd}${cal.holidays.length ? ` · ${cal.holidays.length} holidays blocked` : ''}`
    : '';
  return { calendar: cal, isWorkDay, disabledDate, disabledTime, hint };
}
