"use strict";
/**
 * Robust date-of-birth parsing / age calculation.
 *
 * The member records in the database contain a couple of malformed dates
 * (for example `0072-05-10T00:00:00.000Z` instead of `1972-05-10...`).
 * A naive `new Date(dob).getFullYear()` turns those into year 72 and
 * therefore into an age of ~1954 years. Every age shown in the UI goes
 * through this module so that such records degrade gracefully instead of
 * displaying nonsense.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.MIN_PLAUSIBLE_YEAR = exports.MAX_PLAUSIBLE_AGE = void 0;
exports.parseDateOfBirth = parseDateOfBirth;
exports.calculateAge = calculateAge;
exports.formatDateOfBirth = formatDateOfBirth;
/** Oldest age we are willing to believe (guards against garbage data). */
exports.MAX_PLAUSIBLE_AGE = 125;
/** Birth years before this are treated as invalid data. */
exports.MIN_PLAUSIBLE_YEAR = 1850;
const ISO_DATE = /^(\d{4})-(\d{1,2})-(\d{1,2})/;
const SLASH_DATE = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/;
const YEAR_ONLY = /^(\d{4})$/;
const SHORT_YEAR = /^(\d{1,2})$/;
const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
const daysInMonth = (year, month) => {
    const days = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    return days[month - 1] ?? 0;
};
const normaliseYear = (year) => {
    // `0072` (and any other two digit year) is a truncated `1972`.
    if (year >= 0 && year < 100)
        return year + 1900;
    return year;
};
const build = (year, month, day) => {
    const y = normaliseYear(year);
    const m = month;
    const d = day;
    if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d))
        return null;
    if (y < exports.MIN_PLAUSIBLE_YEAR || y > 2200)
        return null;
    if (m < 1 || m > 12)
        return null;
    if (d < 1 || d > daysInMonth(y, m))
        return null;
    return { year: y, month: m, day: d };
};
/**
 * Parses any of the date shapes the API can return:
 * ISO strings, `YYYY-MM-DD`, `DD/MM/YYYY`, a plain year, a `Date` instance
 * or a numeric timestamp.
 */
function parseDateOfBirth(value) {
    if (value === null || value === undefined || value === '')
        return null;
    if (value instanceof Date) {
        if (Number.isNaN(value.getTime()))
            return null;
        // The API stores dates at UTC midnight - read the UTC parts so the
        // result does not depend on the timezone of the browser.
        return build(value.getUTCFullYear(), value.getUTCMonth() + 1, value.getUTCDate());
    }
    if (typeof value === 'number') {
        if (!Number.isFinite(value))
            return null;
        // A small number is a year, a large one is a timestamp.
        if (value > 0 && value < 10000)
            return build(value, 1, 1);
        const date = new Date(value);
        if (Number.isNaN(date.getTime()))
            return null;
        return build(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    }
    if (typeof value !== 'string')
        return null;
    const raw = value.trim();
    if (!raw)
        return null;
    const iso = ISO_DATE.exec(raw);
    if (iso) {
        return build(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    }
    const slash = SLASH_DATE.exec(raw);
    if (slash) {
        // The application uses a `DD/MM/YYYY` date picker format.
        return build(Number(slash[3]), Number(slash[2]), Number(slash[1]));
    }
    const yearOnly = YEAR_ONLY.exec(raw);
    if (yearOnly) {
        return build(Number(yearOnly[1]), 1, 1);
    }
    const shortYear = SHORT_YEAR.exec(raw);
    if (shortYear) {
        return build(Number(shortYear[1]), 1, 1);
    }
    const fallback = new Date(raw);
    if (Number.isNaN(fallback.getTime()))
        return null;
    return build(fallback.getUTCFullYear(), fallback.getUTCMonth() + 1, fallback.getUTCDate());
}
/**
 * Calculates the age of a person from their date of birth.
 * Returns `null` for missing, malformed or impossible dates.
 */
function calculateAge(value, now = new Date()) {
    const parsed = parseDateOfBirth(value);
    if (!parsed)
        return null;
    const today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    let age = today.getUTCFullYear() - parsed.year;
    const monthDelta = today.getUTCMonth() + 1 - parsed.month;
    if (monthDelta < 0 || (monthDelta === 0 && today.getUTCDate() < parsed.day)) {
        age -= 1;
    }
    if (age < 0 || age > exports.MAX_PLAUSIBLE_AGE)
        return null;
    return age;
}
/** `1990-04-04` -> `04 Apr 1990` (returns `null` for invalid dates). */
function formatDateOfBirth(value) {
    const parsed = parseDateOfBirth(value);
    if (!parsed)
        return null;
    const months = [
        'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    const day = String(parsed.day).padStart(2, '0');
    return `${day} ${months[parsed.month - 1]} ${parsed.year}`;
}
