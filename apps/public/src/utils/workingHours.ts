const WORK_START = 9;
const WORK_END = 18;
export const MIN_DELAY_HOURS = 12;
export const URGENT_THRESHOLD_HOURS = 10;
export const NIGHT_SERVICE_SLUGS = ["urgences-24-7", "gardes-de-nuit-urgence", "courses-urgentes-nuit"];

const parisParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23"
});
function localParts(date: Date) {
  const parts = Object.fromEntries(parisParts.formatToParts(date).map(p => [p.type, p.value]));
  return [Number(parts.year), Number(parts.month), Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second)];
}
export function parisDateTime(day: string, time: string): Date {
  const wanted = Date.parse(day + "T" + time + ":00Z");
  if (!Number.isFinite(wanted)) return new Date(NaN);
  let timestamp = wanted;
  for (let i=0;i<3;i++) {
    const [y,m,d,h,min,sec] = localParts(new Date(timestamp));
    timestamp += wanted - Date.UTC(y,m-1,d,h,min,sec);
  }
  const [y,m,d,h,min,sec] = localParts(new Date(timestamp));
  return Date.UTC(y,m-1,d,h,min,sec) === wanted ? new Date(timestamp) : new Date(NaN);
}
// Count only the portion of each Paris working-hour interval actually elapsed.
export function calculateWorkingHours(fromDate: Date, toDate: Date): number {
  let cursor = fromDate.getTime(), end = toDate.getTime(), result = 0;
  if (!Number.isFinite(cursor) || !Number.isFinite(end) || end <= cursor) return 0;
  while (cursor < end) {
    const next = Math.min(end, (Math.floor(cursor/3600000)+1)*3600000);
    const hour = localParts(new Date(cursor))[3];
    if (hour >= WORK_START && hour < WORK_END) result += (next-cursor)/3600000;
    cursor = next;
  }
  return result;
}

const MAX_ADVANCE_DAYS = 90;
const SERVICE_HOURS_START = 7;
const SERVICE_HOURS_END = 21;

export function bookingCalendarDay(date: Date): string {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}

export interface BookingValidationResult {
  isValid: boolean;
  isUrgent: boolean;
  errorMessage?: string;
}

export function getBookingValidation(
  serviceDate: Date,
  serviceStartTime: string
): BookingValidationResult {
  const [hours, minutes] = serviceStartTime.split(':').map(Number);
  const day = bookingCalendarDay(serviceDate);
  const serviceDateTime = parisDateTime(day,serviceStartTime);

  const now = new Date();
  const workingHoursUntilService = calculateWorkingHours(now, serviceDateTime);

  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + MAX_ADVANCE_DAYS);
  if (serviceDateTime > maxDate) {
    return {
      isValid: false,
      isUrgent: false,
      errorMessage: "Réservation possible jusqu'à 90 jours à l'avance",
    };
  }

  if (hours < SERVICE_HOURS_START || hours >= SERVICE_HOURS_END) {
    return {
      isValid: false,
      isUrgent: false,
      errorMessage: "Les prestations sont disponibles de 7h à 21h",
    };
  }

  if (!Number.isFinite(serviceDateTime.getTime()) || workingHoursUntilService < MIN_DELAY_HOURS) {
    return {
      isValid: false,
      isUrgent: false,
      errorMessage: "Réservez au moins 12 heures ouvrées avant la prestation (9 h–18 h, heure de Paris).",
    };
  }

  return {
    isValid: true,
    isUrgent: workingHoursUntilService < URGENT_THRESHOLD_HOURS,
    errorMessage: undefined,
  };
}
