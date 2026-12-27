// Daftar 4 tim/pelari tetap Balapan Lari Jalanan Kota Malam & helper deteksi dukungan penonton.
export const TEAMS = [
  {
    id: 'merah',
    num: 1,
    name: 'Mas Cilok',
    short: 'Merah',
    emoji: '🔴',
    color: '#ff3b5c',
    hex: 0xff3b5c,
    accentHex: 0xffd166,
    gear: 'headband',
    tagline: 'Pelari jalanan ikat kepala merah',
    keywords: ['1', 'merah', 'red', 'cilok', 'mas cilok', 'tim 1', 'tim merah', 'no 1', 'nomor 1', 'satu'],
  },
  {
    id: 'biru',
    num: 2,
    name: 'Bang Ojol',
    short: 'Biru',
    emoji: '🔵',
    color: '#2596ff',
    hex: 0x2596ff,
    accentHex: 0x06d6a0,
    gear: 'helmet',
    tagline: 'Driver ngebut pantang macet',
    keywords: ['2', 'biru', 'blue', 'ojol', 'bang ojol', 'tim 2', 'tim biru', 'no 2', 'nomor 2', 'dua'],
  },
  {
    id: 'kuning',
    num: 3,
    name: 'Mbak Jamu',
    short: 'Kuning',
    emoji: '🟡',
    color: '#ffbe0b',
    hex: 0xffbe0b,
    accentHex: 0xff5400,
    gear: 'cap',
    tagline: 'Stamina kuat anti kram',
    keywords: ['3', 'kuning', 'yellow', 'jamu', 'mbak jamu', 'tim 3', 'tim kuning', 'no 3', 'nomor 3', 'tiga'],
  },
  {
    id: 'hijau',
    num: 4,
    name: 'Bocil Turbo',
    short: 'Hijau',
    emoji: '🟢',
    color: '#06d6a0',
    hex: 0x06d6a0,
    accentHex: 0x8338ec,
    gear: 'backcap',
    tagline: 'Bocil lincah gesit di tikungan',
    keywords: ['4', 'hijau', 'ijo', 'green', 'bocil', 'bocil turbo', 'tim 4', 'tim hijau', 'tim ijo', 'no 4', 'nomor 4', 'empat'],
  },
];

const TEAM_MAP = new Map(TEAMS.map((t) => [t.id, t]));
export const getTeam = (id) => TEAM_MAP.get(id) || null;

/** Cari tim yang didukung dari komentar penonton (misal "gas 2", "dukung biru", "mas cilok semangat"). */
export function detectTeam(text) {
  const s = ' ' + String(text || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  if (s.trim() === '') return null;
  let best = null;
  let bestIdx = Infinity;
  for (const t of TEAMS) {
    for (const kw of t.keywords) {
      const idx = s.indexOf(' ' + kw + ' ');
      if (idx !== -1 && idx < bestIdx) {
        best = t;
        bestIdx = idx;
      }
    }
  }
  return best;
}

/** Cek apakah komentar bersifat menyemangati pelari ("gas", "lari", "ayo", dll). */
export function isCheerComment(text) {
  return /\b(gas|gaskan|lari|ngebut|sprint|semangat|ayo|ayok|maju|salip|kejar|bisa|menang|juara|turbo|cus|gass|go)\b/i.test(String(text || ''));
}

/** Tentukan item gift berdasarkan jumlah diamond atau itemType manual dari panel kontrol. */
export function resolveGiftItem(diamonds = 1, itemType = '') {
  if (itemType === 'rocket' || itemType === 'banana' || itemType === 'lightning') {
    return itemType;
  }
  if (diamonds >= 30) return 'lightning';
  if (diamonds >= 10) return 'banana';
  return 'rocket';
}
