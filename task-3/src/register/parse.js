// Reading the messy cells of the desk register. Rules: docs/register-import-rules.md, section 3.
// Every function returns null (or false) when the text cannot be read. None of them throw.
export { normalisePhone } from '../phone.js';
import { isValidDate } from '../ist.js';

const MONTHS = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

const pad2 = (n) => String(n).padStart(2, '0');
const normYear = (y) => (y.length === 2 ? `20${y}` : y);
const inferYear = (mm) => (mm === '01' || mm === '02' ? '2027' : '2026');

/**
 * Rule 3.1. Returns 'YYYY-MM-DD' or null.
 * '19/12/2026', '19/12/26', '19-12-2026', '2026-12-19', '19 Dec', 'Dec 19', '19-Dec-26' -> '2026-12-19'
 * The day always comes first in number dates. No year: December is 2026, January is 2027.
 */
export function parseDate(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;

  let m;
  // YYYY-MM-DD or YYYY/MM/DD
  if ((m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(s))) {
    const out = `${m[1]}-${pad2(m[2])}-${pad2(m[3])}`;
    return isValidDate(out) ? out : null;
  }
  // DD/MM/YYYY, DD-MM-YYYY, DD/MM/YY, DD-MM-YY
  if ((m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{2}|\d{4})$/.exec(s))) {
    const out = `${normYear(m[3])}-${pad2(m[2])}-${pad2(m[1])}`;
    return isValidDate(out) ? out : null;
  }
  // 19 Dec, 19-Dec-26, 19 Dec 2026
  if ((m = /^(\d{1,2})[\s-]+([A-Za-z]+)(?:[\s-]+(\d{2}|\d{4}))?$/.exec(s))) {
    const mm = MONTHS[m[2].toLowerCase()];
    if (!mm) return null;
    const yyyy = m[3] ? normYear(m[3]) : inferYear(mm);
    const out = `${yyyy}-${mm}-${pad2(m[1])}`;
    return isValidDate(out) ? out : null;
  }
  // Dec 19, Dec 19 2026
  if ((m = /^([A-Za-z]+)[\s-]+(\d{1,2})(?:[\s,]+(\d{2}|\d{4}))?$/.exec(s))) {
    const mm = MONTHS[m[1].toLowerCase()];
    if (!mm) return null;
    const yyyy = m[3] ? normYear(m[3]) : inferYear(mm);
    const out = `${yyyy}-${mm}-${pad2(m[2])}`;
    return isValidDate(out) ? out : null;
  }
  return null;
}

function toHour24(hNum, meridiem) {
  if (!Number.isInteger(hNum)) return null;
  if (!meridiem) return hNum >= 0 && hNum <= 24 ? hNum : null;
  const ap = meridiem.toLowerCase();
  if (hNum < 1 || hNum > 12) return null;
  if (ap === 'am') return hNum === 12 ? 0 : hNum;
  if (ap === 'pm') return hNum === 12 ? 12 : hNum + 12;
  return null;
}

/**
 * Rule 3.2. Returns the start hours of the one-hour slots, or null.
 * '6-7 pm' -> [18], '7 to 9 PM' -> [19, 20], '11pm-12am' -> [23], '18:00-20:00' -> [18, 19],
 * '7-8' -> [7] (no am/pm means the 24-hour clock), '6 pm' -> [18] (one hour).
 */
export function parseTimeRange(text) {
  const s = String(text ?? '').trim().toLowerCase();
  if (!s) return null;

  // Reject non-hour times like 6:30
  if (/:(?!00\b)\d{2}/.test(s)) return null;

  // Range: e.g. '6-7 pm', '7 to 9 pm', '11pm-12am', '18:00-20:00', '7-8'
  const rangeRe = /^(\d{1,2})(?::00)?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::00)?\s*(am|pm)?$/;
  const m = rangeRe.exec(s);
  if (m) {
    const startRaw = Number(m[1]);
    const endRaw = Number(m[3]);
    let startAp = m[2] || '';
    const endAp = m[4] || '';
    if (!startAp && endAp) startAp = endAp;

    const startH = toHour24(startRaw, startAp);
    let endH = toHour24(endRaw, endAp);
    if (startH === null || endH === null) return null;
    // Midnight end (12am) means 24:00 when start >= 12
    if (endH === 0 && endAp === 'am' && startH >= 12) endH = 24;
    if (endH <= startH || endH > 24) return null;

    const hours = [];
    for (let h = startH; h < endH; h++) hours.push(h);
    return hours.length ? hours : null;
  }

  // Single hour: e.g. '6 pm', '18:00'
  const singleRe = /^(\d{1,2})(?::00)?\s*(am|pm)?$/;
  const sm = singleRe.exec(s);
  if (sm) {
    const startH = toHour24(Number(sm[1]), sm[2] || '');
    if (startH === null || startH >= 24) return null;
    return [startH];
  }
  return null;
}

/** Rule 3.3. ('Vijay Nagar', 'box-1') -> 'VN-C1'. Null for an unknown venue or court. */
export function parsePitch(venueText, courtText) {
  const v = String(venueText ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  const c = String(courtText ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '');

  let venueId = null;
  if (v === 'vn' || v === 'vijay nagar' || v === 'vijaynagar') venueId = 'VN';
  else if (v === 'rau') venueId = 'RAU';
  else if (v === 'pl' || v === 'palasia') venueId = 'PL';
  if (!venueId) return null;

  if (venueId === 'VN') {
    if (c === 'box1' || c === 'b1' || c === 'c1' || c === '1' || c === 'cricketbox1') return 'VN-C1';
    if (c === 'box2' || c === 'b2' || c === 'c2' || c === '2' || c === 'cricketbox2') return 'VN-C2';
    return null;
  }
  if (venueId === 'RAU') {
    if (c === 'cricket' || c === 'box' || c === 'c1' || c === 'box1' || c === 'cricketbox') return 'RAU-C1';
    if (c === 'football' || c === 'fb' || c === 'f1' || c === 'turf' || c === '5asidefootball') return 'RAU-F1';
    return null;
  }
  if (venueId === 'PL') {
    if (c === '' || c === 'rooftop' || c === 'terrace' || c === 'f1' || c === 'football' || c === 'fb') return 'PL-F1';
    return null;
  }
  return null;
}

/** Rule 3.5. True for 'cancelled', 'CXL', 'shifted to 24 Dec'. False for 'shifted from 19th'. */
export function isCancelled(notes) {
  const s = String(notes ?? '').toLowerCase();
  if (!s) return false;
  return /\b(cancel+ed|cxl)\b/.test(s) || /\bshifted\s+to\b/.test(s);
}

const WEEKDAY_MAP = {
  sun: 'Sun', sunday: 'Sun',
  mon: 'Mon', monday: 'Mon',
  tue: 'Tue', tues: 'Tue', tuesday: 'Tue',
  wed: 'Wed', wednesday: 'Wed',
  thu: 'Thu', thur: 'Thu', thurs: 'Thu', thursday: 'Thu',
  fri: 'Fri', friday: 'Fri',
  sat: 'Sat', saturday: 'Sat',
};

/**
 * Rule 3.6. 'every Tue & Thu till 28 Jan' -> { days: ['Tue', 'Thu'], until: '2027-01-28' }.
 * null when the note has no every/weekly phrase; the text 'BAD' when it has one that cannot be read.
 */
export function parseRecurrence(notes) {
  const s = String(notes ?? '').trim();
  if (!s || !/\b(every|weekly)\b/i.test(s)) return null;

  const m = /\b(?:every|weekly)\s+([A-Za-z,\s&/]+?)\s+(?:till|until|to)\s+([0-9A-Za-z\s/-]+?)(?:\s+and\s*$|$)/i.exec(s);
  if (!m) return 'BAD';
  if (/\band\s*$/i.test(s)) return 'BAD';

  const dayTokens = m[1].split(/[,&/\s]+/).map((t) => t.trim().toLowerCase()).filter(Boolean);
  const days = [];
  for (const tok of dayTokens) {
    const wd = WEEKDAY_MAP[tok];
    if (!wd) return 'BAD';
    if (!days.includes(wd)) days.push(wd);
  }
  const until = parseDate(m[2].trim());
  if (!days.length || !until) return 'BAD';
  return { days, until };
}

/**
 * Rule 3.7. Returns { kind: 'full' | 'advance' | 'none', paise }.
 * 'Y', 'paid', 'PAID (UPI)' -> full; 'adv 500', '₹300 adv' -> advance (50000 / 30000 paise); anything else -> none.
 */
export function parsePaid(text) {
  const s = String(text ?? '').trim().toLowerCase();
  if (!s) return { kind: 'none', paise: 0 };
  if (/^(y|yes|paid)\b/.test(s)) return { kind: 'full', paise: 0 };
  if (/\b(adv|advance)\b/.test(s)) {
    const num = /(\d+(?:\.\d+)?)/.exec(s.replace(/,/g, ''));
    if (num) return { kind: 'advance', paise: Math.round(Number(num[1]) * 100) };
  }
  return { kind: 'none', paise: 0 };
}
