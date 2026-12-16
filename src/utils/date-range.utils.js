import { z } from 'zod';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_TIME_ZONE = 'Asia/Karachi';

function toUtcTimestamp(year, month, day, hour = 0, minute = 0, second = 0) {
  const date = new Date(0);
  date.setUTCHours(hour, minute, second, 0);
  date.setUTCFullYear(year, month - 1, day);

  return date.getTime();
}

function isCalendarDate(value) {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(toUtcTimestamp(year, month, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const dateOnlySchema = z
  .string()
  .regex(DATE_PATTERN, 'Date must use YYYY-MM-DD format')
  .refine(isCalendarDate, 'Date must be a valid calendar date');

const dateRangeQueryFields = {
  min_date: dateOnlySchema.optional(),
  max_date: dateOnlySchema.optional(),
};

const previousQueryField = z.preprocess(
  (value) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  },
  z.boolean().default(false)
);

function isValidDateRange({ min_date, max_date }) {
  return !min_date || !max_date || min_date <= max_date;
}

function getDateKey(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return `${values.year}-${values.month}-${values.day}`;
}

function getTimeZoneOffset(utcTimestamp, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utcTimestamp));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const localAsUtc = toUtcTimestamp(
    Number(values.year),
    Number(values.month),
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second)
  );

  return localAsUtc - utcTimestamp;
}

function getDateStart(dateKey, timeZone = DEFAULT_TIME_ZONE) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const targetUtc = toUtcTimestamp(year, month, day);
  let timestamp = targetUtc;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const adjustedTimestamp =
      targetUtc - getTimeZoneOffset(timestamp, timeZone);
    if (adjustedTimestamp === timestamp) {
      break;
    }

    timestamp = adjustedTimestamp;
  }

  return new Date(timestamp);
}

function addCalendarDays(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day + days);

  return date.toISOString().slice(0, 10);
}

function createDateRangeFilter(
  { min_date, max_date },
  now = new Date(),
  timeZone = DEFAULT_TIME_ZONE
) {
  const minDate = min_date || getDateKey(now, timeZone);
  const range = { $gte: getDateStart(minDate, timeZone) };

  if (max_date) {
    range.$lt = getDateStart(addCalendarDays(max_date, 1), timeZone);
  }

  return range;
}

function createDateRangeFilterWithPrevious(
  { min_date, max_date, previous = false },
  now = new Date(),
  timeZone = DEFAULT_TIME_ZONE
) {
  if (!min_date && !max_date && previous) {
    return undefined;
  }

  return createDateRangeFilter({ min_date, max_date }, now, timeZone);
}

function getCalendarDayBounds(now = new Date(), timeZone = DEFAULT_TIME_ZONE) {
  const today = getDateKey(now, timeZone);
  const tomorrow = addCalendarDays(today, 1);
  const dayAfterTomorrow = addCalendarDays(today, 2);

  return {
    todayStart: getDateStart(today, timeZone),
    tomorrowStart: getDateStart(tomorrow, timeZone),
    dayAfterTomorrowStart: getDateStart(dayAfterTomorrow, timeZone),
  };
}

export {
  dateRangeQueryFields,
  previousQueryField,
  isValidDateRange,
  createDateRangeFilter,
  createDateRangeFilterWithPrevious,
  getCalendarDayBounds,
};
