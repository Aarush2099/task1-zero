export interface ResolvedDateRange {
  startDate: string;
  endDate: string;
  isPartialPeriod: boolean;
}

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function shiftDays(date: Date, days: number): Date {
  const shifted = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

export function resolveDateRange(
  phrase: string,
  referenceDate: Date,
): ResolvedDateRange {
  if (Number.isNaN(referenceDate.getTime())) {
    throw new RangeError("referenceDate must be a valid date");
  }

  const normalizedPhrase = phrase.trim().toLowerCase();
  const referenceDay = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );

  if (normalizedPhrase === "last week") {
    const daysSinceMonday = (referenceDay.getDay() + 6) % 7;
    const end = shiftDays(referenceDay, -daysSinceMonday - 1);
    const start = shiftDays(end, -6);
    return {
      startDate: toDateKey(start),
      endDate: toDateKey(end),
      isPartialPeriod: false,
    };
  }

  if (normalizedPhrase === "this month") {
    const start = new Date(
      referenceDay.getFullYear(),
      referenceDay.getMonth(),
      1,
    );
    const lastDayOfMonth = new Date(
      referenceDay.getFullYear(),
      referenceDay.getMonth() + 1,
      0,
    ).getDate();
    return {
      startDate: toDateKey(start),
      endDate: toDateKey(referenceDay),
      isPartialPeriod: referenceDay.getDate() < lastDayOfMonth,
    };
  }

  if (normalizedPhrase === "last month") {
    const start = new Date(
      referenceDay.getFullYear(),
      referenceDay.getMonth() - 1,
      1,
    );
    const end = new Date(
      referenceDay.getFullYear(),
      referenceDay.getMonth(),
      0,
    );
    return {
      startDate: toDateKey(start),
      endDate: toDateKey(end),
      isPartialPeriod: false,
    };
  }

  throw new RangeError(`Unsupported date range phrase: "${phrase}"`);
}
