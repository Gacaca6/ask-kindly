// code, dialling code, money sign
export const PLACES = 'AR 54 $|AU 61 $|AT 43 €|BD 880 ৳|BE 32 €|BR 55 R$|CA 1 $|CL 56 $|CO 57 $|EG 20 E£|FR 33 €|DE 49 €|GH 233 GH₵|GR 30 €|HK 852 HK$|IN 91 ₹|ID 62 Rp|IE 353 €|IT 39 €|JP 81 ¥|KE 254 KSh|MY 60 RM|MX 52 $|NP 977 Rs|NL 31 €|NZ 64 $|NG 234 ₦|PK 92 Rs|PE 51 S/|PH 63 ₱|PL 48 zł|PT 351 €|RO 40 lei|RW 250 RWF|SG 65 $|ZA 27 R|KR 82 ₩|ES 34 €|LK 94 Rs|SE 46 kr|CH 41 CHF|TW 886 NT$|TZ 255 TSh|TH 66 ฿|TR 90 ₺|UG 256 USh|AE 971 AED|GB 44 £|US 1 $|VN 84 ₫'.split('|').map(s => { const [code, dial, money] = s.split(' '); return { code, dial, money }; });
/** Mobile numbers people write without a leading 0 or +, by dialling code. */
export const LOCAL = { 1: /^1?[2-9]\d\d[2-9]\d{6}$/, 30: /^69\d{8}$/, 34: /^[67]\d{8}$/, 39: /^3\d{8,9}$/, 48: /^[4-8]\d{8}$/, 51: /^9\d{8}$/, 52: /^[1-9]\d{9}$/, 55: /^[1-9]\d9\d{8}$/, 56: /^9\d{8}$/, 57: /^3\d{9}$/, 65: /^[689]\d{7}$/, 91: /^[6-9]\d{9}$/, 351: /^9\d{8}$/, 852: /^[4-9]\d{7}$/, 977: /^9[78]\d{8}$/ };
/** A number WhatsApp accepts: country code first, digits only. Empty if it cannot be one. */
export function waNumber(phone, dial) {
  const raw = String(phone || '').trim(); let n = raw.replace(/\D/g, ''); dial = String(dial || '').replace(/\D/g, '');
  if (!n) return '';
  if (raw.startsWith('+')) { /* already complete */ } else if (LOCAL[dial]?.test(n)) { if (!(dial === '1' && n.length === 11)) n = dial + n; } else if (n.startsWith('00')) n = n.slice(2);
  else if (n.startsWith('0')) { if (!dial) return ''; n = dial + n.replace(/^0+/, ''); }
  else if (!(dial && n.startsWith(dial) && n.length >= dial.length + 7)) { if (!dial) return ''; n = dial + n; }
  if (dial && n.startsWith(dial + '0') && dial !== '39') n = dial + n.slice(dial.length + 1);
  return n.length >= 8 && n.length <= 15 ? n : '';
}
