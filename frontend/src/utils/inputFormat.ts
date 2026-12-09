// Input helpers for the registration form and the profile page.
// Phone numbers: typed with or without the country code, shown spaced as you type, stored as "+260 97 123 4567".
// NRC numbers: digits only are typed, the slashes are added automatically: 123456/78/1.

const digitsOf = (s: string) => s.replace(/\D/g, '');

/** Spaces a Zambian number as the person types. Accepts "097...", "97...", "+260 97..." and "260 97...". */
export function formatPhoneInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const d = digitsOf(trimmed);
  const international = trimmed.startsWith('+') || d.startsWith('260');

  if (international) {
    if (!d.startsWith('260') && d.length > 3) {
      // Another country (diaspora members): keep it simple, no Zambian spacing.
      return `+${d.slice(0, 15)}`;
    }
    const national = d.slice(3, 12);
    const parts = [national.slice(0, 2), national.slice(2, 5), national.slice(5, 9)].filter(Boolean);
    return ['+' + d.slice(0, 3), ...parts].join(' ');
  }
  if (d.startsWith('0')) {
    // Local style: 097 123 4567
    return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 10)].filter(Boolean).join(' ');
  }
  // Local without the leading 0: 97 123 4567
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 9)].filter(Boolean).join(' ');
}

/** The 9 digits after the country code, or null if this is not a complete Zambian number. */
function zambianNational(raw: string): string | null {
  const d = digitsOf(raw);
  if (d.startsWith('260') && d.length === 12) return d.slice(3);
  if (d.startsWith('0') && d.length === 10) return d.slice(1);
  if (!d.startsWith('0') && !d.startsWith('260') && d.length === 9) return d;
  return null;
}

export function isValidPhone(raw: string): boolean {
  const t = raw.trim();
  if (zambianNational(t)) return true;
  // Other countries: "+" and 8 to 15 digits
  return t.startsWith('+') && !digitsOf(t).startsWith('260') && digitsOf(t).length >= 8 && digitsOf(t).length <= 15;
}

/** What gets saved: "+260 97 123 4567". Numbers that are not Zambian are saved as typed (digits with a +). */
export function normalizePhone(raw: string): string {
  const t = raw.trim();
  if (!t) return '';
  const n = zambianNational(t);
  if (n) return `+260 ${n.slice(0, 2)} ${n.slice(2, 5)} ${n.slice(5)}`;
  return t.startsWith('+') ? `+${digitsOf(t)}` : t;
}

/** NRC: 6 digits / 2 digits / 1 digit. Pass deleting=true when the person is pressing backspace so the slash does not trap them. */
export function formatNrcInput(raw: string, deleting = false): string {
  const d = digitsOf(raw).slice(0, 9);
  let out = d.slice(0, 6);
  if (d.length > 6) out += '/' + d.slice(6, 8);
  if (d.length > 8) out += '/' + d.slice(8, 9);
  if (!deleting && (d.length === 6 || d.length === 8)) out += '/';
  return out;
}

export const isValidNrc = (raw: string) => /^\d{6}\/\d{2}\/\d$/.test(raw.trim());
