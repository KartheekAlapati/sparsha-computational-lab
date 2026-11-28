export interface NumberParseResult {
  status: 'ok' | 'empty' | 'ambiguous';
  values: number[];
  ambiguousCandidates?: number[];
  reason?: string;
}

const TELUGU_DIGITS_MAP: Record<string, string> = {
  '౦': '0',
  '౧': '1',
  '౨': '2',
  '౩': '3',
  '౪': '4',
  '౫': '5',
  '౬': '6',
  '౭': '7',
  '౮': '8',
  '౯': '9',
};

const ONES: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  // Telugu transliterated
  sunna: 0,
  shoonya: 0,
  okati: 1,
  okkati: 1,
  rendu: 2,
  mudu: 3,
  moodu: 3,
  nalugu: 4,
  naalugu: 4,
  aidu: 5,
  ayidu: 5,
  aaru: 6,
  aru: 6,
  edu: 7,
  yedu: 7,
  enimidi: 8,
  tommidi: 9,
  padi: 10,
  padakondu: 11,
  pannendu: 12,
  padamudu: 13,
  padnalugu: 14,
  padihenu: 15,
  padaharu: 16,
  padihedu: 17,
  paddenimidi: 18,
  pandommidi: 19,
  // Telugu Unicode
  'సున్నా': 0,
  'ఒకటి': 1,
  'రెండు': 2,
  'మూడు': 3,
  'నాలుగు': 4,
  'ఐదు': 5,
  'ఆరు': 6,
  'ఏడు': 7,
  'ఎనిమిది': 8,
  'తొమ్మిది': 9,
  'పది': 10,
  'పదకొండు': 11,
  'పన్నెండు': 12,
  'పదమూడు': 13,
  'పద్నాలుగు': 14,
  'పదిహేను': 15,
  'పదహారు': 16,
  'పదిహేడు': 17,
  'పద్దెనిమిది': 18,
  'పందొమ్మిది': 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  // Telugu transliterated
  iravai: 20,
  muppai: 30,
  nalabhai: 40,
  nalabayi: 40,
  yabhai: 50,
  yabayi: 50,
  aravai: 60,
  debbai: 70,
  enabhai: 80,
  tombhai: 90,
  // Telugu Unicode
  'ఇరవై': 20,
  'ముప్పై': 30,
  'నలభై': 40,
  'యాభై': 50,
  'అరవై': 60,
  'డెబ్బై': 70,
  'ఎనభై': 80,
  'తొంభై': 90,
};

const SCALES: Record<string, number> = {
  hundred: 100,
  vanda: 100,
  nuru: 100,
  'వంద': 100,
  'నూరు': 100,
  thousand: 1000,
  veyyi: 1000,
  'వెయ్యి': 1000,
};

const AMBIGUITY_MARKERS = ['or', 'maybe', 'either', 'leda', 'లేదా', 'around', 'approximately'];

export function normalizeTeluguDigits(text: string): string {
  return text.replace(/[౦-౯]/g, (ch) => TELUGU_DIGITS_MAP[ch] ?? ch);
}

/**
 * Extracts a list of numbers from natural spoken text in English, Telugu, or mixed speech.
 * Detects explicit ambiguity markers (e.g., "forty or fifty") and never silently guesses.
 */
export function parseSpokenNumbers(rawText: string): NumberParseResult {
  const normalized = normalizeTeluguDigits(rawText)
    .toLowerCase()
    .replace(/,/g, ' , ')
    .replace(/\band\b/g, ' , ')
    .replace(/\bmariyu\b/g, ' , ')
    .replace(/\bమరియు\b/g, ' , ')
    .replace(/[.!?]/g, ' ');

  const tokens = normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);

  const hasAmbiguityMarker = tokens.some((t) => AMBIGUITY_MARKERS.includes(t));

  const values: number[] = [];
  let current: number | null = null;
  let lastWasTens = false;

  const flushCurrent = () => {
    if (current !== null) {
      values.push(current);
      current = null;
      lastWasTens = false;
    }
  };

  for (const token of tokens) {
    if (token === ',') {
      flushCurrent();
      continue;
    }

    if (/^-?\d+$/.test(token)) {
      flushCurrent();
      values.push(Number(token));
      continue;
    }

    if (token in ONES) {
      const val = ONES[token];
      if (current !== null && lastWasTens && val >= 1 && val <= 9) {
        current += val;
        lastWasTens = false;
      } else if (current !== null && current >= 100 && val >= 1 && val <= 19) {
        current += val;
        lastWasTens = false;
      } else {
        flushCurrent();
        current = val;
        lastWasTens = false;
      }
      continue;
    }

    if (token in TENS) {
      const val = TENS[token];
      if (current !== null && current >= 100 && current % 100 === 0) {
        current += val;
        lastWasTens = true;
      } else {
        flushCurrent();
        current = val;
        lastWasTens = true;
      }
      continue;
    }

    if (token in SCALES) {
      const scale = SCALES[token];
      if (current === null) {
        current = scale;
      } else {
        current = current * scale;
      }
      lastWasTens = false;
      continue;
    }

    // Non-number word encountered: flush any active number
    flushCurrent();
  }

  flushCurrent();

  if (values.length === 0) {
    return { status: 'empty', values: [] };
  }

  if (hasAmbiguityMarker && values.length >= 2) {
    return {
      status: 'ambiguous',
      values,
      ambiguousCandidates: values,
      reason: `Heard ambiguous options: ${values.join(' or ')}.`,
    };
  }

  return { status: 'ok', values };
}
