/**
 * Zeno Flow — Indian Spoken Number Intelligence
 *
 * Deterministic normalization and extraction of spoken numbers in:
 * - English ("two hundred fifty", "fifteen hundred", "two fifty", "1.5k", "2.5 lakh")
 * - Hindi Romanized / Hinglish ("dhai sau", "dedh hazaar", "saadhe teen sau", "sawa lakh", "bees", "pachaas")
 * - Hindi Devanagari ("डेढ़ सौ", "ढाई सौ", "पचास", "सवा लाख", "दो सौ पचास")
 * - Decimals and paise combinations ("250 rupees and 50 paise", "125.50")
 */

// Devanagari to Roman/Western digits map
const DEVANAGARI_DIGITS: Record<string, string> = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9",
};

// Hindi Devanagari words to numbers
const DEVANAGARI_WORDS: Record<string, number> = {
  शून्य: 0,
  एक: 1,
  दो: 2,
  तीन: 3,
  चार: 4,
  पाँच: 5,
  पांच: 5,
  छह: 6,
  छः: 6,
  सात: 7,
  आठ: 8,
  नौ: 9,
  दस: 10,
  ग्यारह: 11,
  बारह: 12,
  तेरह: 13,
  चौदह: 14,
  पंद्रह: 15,
  सोलह: 16,
  सत्रह: 17,
  अठारह: 18,
  उन्नीस: 19,
  बीस: 20,
  इक्कीस: 21,
  बाईस: 22,
  तेईस: 23,
  चौबीस: 24,
  पच्चीस: 25,
  छब्बीस: 26,
  सत्ताईस: 27,
  अट्ठाईस: 28,
  उनतीस: 29,
  तीस: 30,
  इकत्तीस: 31,
  बत्तीस: 32,
  तैंतीस: 33,
  चौंतीस: 34,
  पैंतीस: 35,
  छत्तीस: 36,
  सैंतीस: 37,
  अड़तीस: 38,
  उनतालीस: 39,
  चालीस: 40,
  इकतालीस: 41,
  बयालीस: 42,
  तैंतालीस: 43,
  चौवालीस: 44,
  पैंतालीस: 45,
  छियालीस: 46,
  सैंतालीस: 47,
  अड़तालीस: 48,
  उनचास: 49,
  पचास: 50,
  इक्यावन: 51,
  बावन: 52,
  तिरेपन: 53,
  चौवन: 54,
  पचपन: 55,
  छप्पन: 56,
  सत्तावन: 57,
  अट्ठावन: 58,
  उनसठ: 59,
  साठ: 60,
  इकसठ: 61,
  बासठ: 62,
  तिरसठ: 63,
  चौंसठ: 64,
  पैंसठ: 65,
  छियासठ: 66,
  सड़सठ: 67,
  अड़सठ: 68,
  उनहत्तर: 69,
  सत्तर: 70,
  इकहत्तर: 71,
  बहत्तर: 72,
  तिहत्तर: 73,
  चौहत्तर: 74,
  पचहत्तर: 75,
  छिहत्तर: 76,
  सतहत्तर: 77,
  अठहत्तर: 78,
  उन्नासी: 79,
  अस्सी: 80,
  इक्यासी: 81,
  बयासी: 82,
  तिरासी: 83,
  चौरासी: 84,
  पचासी: 85,
  छियासी: 86,
  सत्तासी: 87,
  अट्ठासी: 88,
  नवासी: 89,
  नब्बे: 90,
  nabbey: 90,
  nave: 90,
  इक्यानवे: 91,
  बानवे: 92,
  तिरानवे: 93,
  चौरानवे: 94,
  पचानवे: 95,
  छियानवे: 96,
  सत्तानवे: 97,
  अट्ठानवे: 98,
  निन्यानवे: 99,
  सौ: 100,
  हज़ार: 1000,
  हजार: 1000,
  लाख: 100000,
  करोड़: 10000000,
};

// Hindi Romanized words
const HINDI_ROMAN_NUMBERS: Record<string, number> = {
  shunya: 0,
  zero: 0,
  ek: 1,
  aik: 1,
  do: 2,
  teen: 3,
  tin: 3,
  chaar: 4,
  char: 4,
  paanch: 5,
  panch: 5,
  chhe: 6,
  che: 6,
  saat: 7,
  sat: 7,
  aath: 8,
  ath: 8,
  nau: 9,
  no: 9,
  das: 10,
  dus: 10,
  gyarah: 11,
  gyara: 11,
  baarah: 12,
  bara: 12,
  terah: 13,
  tera: 13,
  chaudah: 14,
  chouda: 14,
  pandrah: 15,
  pandra: 15,
  solah: 16,
  sola: 16,
  satrah: 17,
  satra: 17,
  athaarah: 18,
  atharah: 18,
  unnees: 19,
  unnis: 19,
  bees: 20,
  bis: 20,
  ikkees: 21,
  ikkis: 21,
  baees: 22,
  bais: 22,
  teyis: 23,
  teis: 23,
  tevees: 23,
  chaubees: 24,
  choubis: 24,
  pachis: 25,
  pachchees: 25,
  pachees: 25,
  chhabees: 26,
  chhabis: 26,
  sattais: 27,
  athaais: 28,
  athais: 28,
  untees: 29,
  untis: 29,
  tees: 30,
  tis: 30,
  iktees: 31,
  iktis: 31,
  battees: 32,
  battis: 32,
  tentees: 33,
  tentis: 33,
  chautees: 34,
  paintees: 35,
  paintis: 35,
  chhattees: 36,
  saintees: 37,
  adhtees: 38,
  untalees: 39,
  chaalis: 40,
  chalis: 40,
  iktalis: 41,
  bayalis: 42,
  taintalis: 43,
  chavalis: 44,
  paintalis: 45,
  chhiyalis: 46,
  saintalis: 47,
  adhtalis: 48,
  unchaas: 49,
  unchas: 49,
  pachaas: 50,
  pachas: 50,
  ikyavan: 51,
  baavan: 52,
  tirpan: 53,
  chauvan: 54,
  pachpan: 55,
  chhappan: 56,
  sattawan: 57,
  athaavan: 58,
  unsath: 59,
  saath: 60,
  sath: 60,
  iksath: 61,
  baasath: 62,
  tirsath: 63,
  chausath: 64,
  painsath: 65,
  chhiyasaath: 66,
  sadsath: 67,
  arhsath: 68,
  unhattar: 69,
  sattar: 70,
  ikhattar: 71,
  bahattar: 72,
  tihattar: 73,
  chauhattar: 74,
  pachhattar: 75,
  chhihattar: 76,
  satattar: 77,
  athattar: 78,
  unyaasi: 79,
  assi: 80,
  ikyaasi: 81,
  bayaasi: 82,
  tiryasi: 83,
  chaurasi: 84,
  pachasi: 85,
  chhiyasi: 86,
  satasi: 87,
  athasi: 88,
  nawasi: 89,
  nabbe: 90,
  nabbey: 90,
  nave: 90,
  ikyaanve: 91,
  baanve: 92,
  tiraanve: 93,
  chauraanve: 94,
  pachaanve: 95,
  chhiyaanve: 96,
  santaanve: 97,
  athtaanve: 98,
  ninyaanve: 99,
};

// English Number Words
const ENGLISH_NUMBERS: Record<string, number> = {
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
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

// Colloquial English shortcut numbers
const COLLOQUIAL_SHORTCUTS: Record<string, number> = {
  "two fifty": 250,
  "two sixty": 260,
  "two seventy": 270,
  "two eighty": 280,
  "two ninety": 290,
  "three twenty": 320,
  "three thirty": 330,
  "three forty": 340,
  "three fifty": 350,
  "three sixty": 360,
  "three seventy": 370,
  "three eighty": 380,
  "three ninety": 390,
  "four twenty": 420,
  "four thirty": 430,
  "four forty": 440,
  "four fifty": 450,
  "four sixty": 460,
  "four seventy": 470,
  "four eighty": 480,
  "four ninety": 490,
  "five twenty": 520,
  "five thirty": 530,
  "five forty": 540,
  "five fifty": 550,
  "six fifty": 650,
  "seven fifty": 750,
  "eight fifty": 850,
  "nine fifty": 950,
  "eleven hundred": 1100,
  "twelve hundred": 1200,
  "thirteen hundred": 1300,
  "fourteen hundred": 1400,
  "fifteen hundred": 1500,
  "sixteen hundred": 1600,
  "seventeen hundred": 1700,
  "eighteen hundred": 1800,
  "nineteen hundred": 1900,
  "twenty two hundred": 2200,
  "twenty five hundred": 2500,
  "thirty five hundred": 3500,
  "forty five hundred": 4500,
};

/**
 * Normalizes Devanagari numerals to western digits
 */
export function normalizeDevanagariDigits(text: string): string {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] || ch);
}

/**
 * Cleans commas inside numbers and separates glued tokens (e.g. "petrol250" -> "petrol 250")
 */
export function normalizeTokenBoundaries(text: string): string {
  let res = normalizeDevanagariDigits(text);
  while (/(\d),(\d)/.test(res)) {
    res = res.replace(/(\d),(\d)/g, "$1$2");
  }
  res = res.replace(/([a-zA-Z\u0900-\u097F]+)(\d+)/g, "$1 $2");
  res = res.replace(/(\d+)(rs|inr|rupees|rupaye|rupay|bucks|paise|paisa)\b/gi, "$1 $2");
  return res;
}

export type ExtractedNumberResult = {
  amount: number;
  rawPhrase: string;
  startIndex: number;
  endIndex: number;
  isReliable: boolean;
};

/**
 * Comprehensive parser for Indian spoken numbers.
 */
export function parseIndianSpokenNumber(text: string): ExtractedNumberResult | null {
  if (!text || !text.trim()) return null;

  const normalized = normalizeTokenBoundaries(text.trim());
  const lower = normalized.toLowerCase();

  // --- 1. Check Colloquial Compound Shortcuts (e.g. "fifteen hundred", "two fifty") ---
  for (const [shortcut, value] of Object.entries(COLLOQUIAL_SHORTCUTS)) {
    const regex = new RegExp(`\\b${shortcut}\\b`, "i");
    const match = regex.exec(lower);
    if (match) {
      return {
        amount: value,
        rawPhrase: match[0],
        startIndex: match.index,
        endIndex: match.index + match[0].length,
        isReliable: true,
      };
    }
  }

  // --- 2. Direct Digits with Multiplier or Currency (run before word phrases!) ---
  // Matches "250", "250.50", "1.5k", "2k", "1.5 lakh", "2.5 lakh", "₹500", "500 rs", "30 rupees and 50 paise"
  const directDigitsPattern =
    /(?:(?:rs\.?|inr|₹|bucks)\s*)?(\b\d+(?:\.\d+)?)\s*(k|thousand|hazar|hazaar|lakh|lac|lacs|lakhs|crore|crores|cr|rupees|rupaye|rupay|rs|bucks)?(?:\s+(?:and|aur)\s+(\d{1,2})\s*(?:paise|paisa))?\b/i;

  const directMatch = directDigitsPattern.exec(lower);
  if (directMatch) {
    const rawNumberStr = directMatch[1];
    const multiplierUnit = directMatch[2] ? directMatch[2].toLowerCase() : "";
    const paiseStr = directMatch[3];

    let val = parseFloat(rawNumberStr);
    if (!isNaN(val)) {
      if (
        multiplierUnit === "k" ||
        multiplierUnit === "thousand" ||
        multiplierUnit === "hazar" ||
        multiplierUnit === "hazaar"
      ) {
        val *= 1000;
      } else if (multiplierUnit.startsWith("la")) {
        val *= 100000;
      } else if (multiplierUnit.startsWith("cr")) {
        val *= 10000000;
      }

      if (paiseStr) {
        const paiseVal = parseInt(paiseStr, 10);
        if (!isNaN(paiseVal)) {
          val += paiseVal / 100;
        }
      }

      const isYearLikely = val >= 2024 && val <= 2030 && !multiplierUnit && !lower.includes("rs") && !lower.includes("rupee") && !lower.includes("₹");
      if (!isYearLikely && val > 0) {
        return {
          amount: Math.round(val * 100) / 100,
          rawPhrase: directMatch[0],
          startIndex: directMatch.index,
          endIndex: directMatch.index + directMatch[0].length,
          isReliable: true,
        };
      }
    }
  }

  // --- 3. Check Special Indian Fractional Words & Multipliers ---
  // Patterns like:
  // "dedh sau" (150), "dhai sau" (250), "sawa sau" (125), "paune sau" (75)
  // "dedh hazaar" (1500), "dhai hazaar" (2500), "saadhe teen sau" (350), "saadhe teen hazaar" (3500)
  // "sawa lakh" (125000), "dedh lakh" (150000), "dhai lakh" (250000), "saadhe teen lakh" (350000)
  // Devanagari: "डेढ़ सौ", "ढाई सौ", "सवा लाख", "साढ़े तीन हज़ार"
  const specialIndianPattern =
    /(?:^|[\s,;.]+)(dedh|dhai|dhaaee|dhaye|sawa|sava|paune|paun|saadhe|sadhe|डेढ़|ढाई|सवा|पौने|साढ़े)(?:\s+(ek|do|teen|chaar|char|paanch|panch|chhe|che|saat|aath|nau|das|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस))?\s+(sau|so|hazaar|hazar|lakh|lac|lacs|lakhs|crore|crores|karod|सौ|हज़ार|हजार|लाख|करोड़)(?:$|[\s,;.]+)/i;

  const specialMatch = specialIndianPattern.exec(lower);
  if (specialMatch) {
    const prefix = specialMatch[1] ? specialMatch[1].toLowerCase() : "";
    const countWord = specialMatch[2] ? specialMatch[2].toLowerCase() : "";
    const unitWord = specialMatch[3].toLowerCase();

    let multiplier = 1;
    if (unitWord === "sau" || unitWord === "so" || unitWord === "सौ") multiplier = 100;
    else if (unitWord === "hazaar" || unitWord === "hazar" || unitWord === "हज़ार" || unitWord === "हजार") multiplier = 1000;
    else if (unitWord.startsWith("la") || unitWord === "लाख") multiplier = 100000;
    else if (unitWord.startsWith("cr") || unitWord === "karod" || unitWord === "करोड़") multiplier = 10000000;

    let base = 1;
    if (countWord) {
      base = HINDI_ROMAN_NUMBERS[countWord] || DEVANAGARI_WORDS[countWord] || 1;
    }

    let calculated: number | null = null;

    if (prefix === "dedh" || prefix === "डेढ़") {
      calculated = 1.5 * multiplier;
    } else if (prefix === "dhai" || prefix === "dhaaee" || prefix === "dhaye" || prefix === "ढाई") {
      calculated = 2.5 * multiplier;
    } else if (prefix === "sawa" || prefix === "sava" || prefix === "सवा") {
      calculated = countWord ? (base + 0.25) * multiplier : 1.25 * multiplier;
    } else if (prefix === "paune" || prefix === "paun" || prefix === "पौने") {
      calculated = countWord ? (base - 0.25) * multiplier : 0.75 * multiplier;
    } else if (prefix === "saadhe" || prefix === "sadhe" || prefix === "साढ़े") {
      calculated = (base + 0.5) * multiplier;
    }

    if (calculated !== null && calculated > 0) {
      const matchText = specialMatch[0].trim();
      const matchIndex = lower.indexOf(matchText, specialMatch.index);
      const afterIndex = matchIndex + matchText.length;
      const remainder = lower.substring(afterIndex).trim();
      const followMatch = remainder.match(/^([a-z\u0900-\u097F]+)(?:$|[\s,;.]+)/i);
      if (followMatch) {
        const nextWord = followMatch[1].toLowerCase();
        const addition = HINDI_ROMAN_NUMBERS[nextWord] || DEVANAGARI_WORDS[nextWord] || ENGLISH_NUMBERS[nextWord];
        if (addition && addition < multiplier) {
          calculated += addition;
          return {
            amount: calculated,
            rawPhrase: lower.substring(matchIndex, afterIndex + followMatch[0].length).trim(),
            startIndex: matchIndex,
            endIndex: afterIndex + followMatch[0].length,
            isReliable: true,
          };
        }
      }

      return {
        amount: calculated,
        rawPhrase: matchText,
        startIndex: matchIndex,
        endIndex: afterIndex,
        isReliable: true,
      };
    }
  }

  // --- 4. Single or Compound Word Numbers (English & Hindi) ---
  // Tokens loop: "bees", "pachaas", "thirty thousand", "two lakh fifty thousand", "one hundred fifty"
  const tokens = lower.split(/[\s,]+/);
  let totalAccumulated = 0;
  let currentGroup = 0;
  let wordsFound = 0;
  let phraseStart = -1;
  let phraseEnd = -1;

  for (let i = 0; i < tokens.length; i++) {
    const rawWord = tokens[i].replace(/[^\w\u0900-\u097F]/g, "");
    if (!rawWord) continue;

    let num: number | undefined =
      HINDI_ROMAN_NUMBERS[rawWord] !== undefined
        ? HINDI_ROMAN_NUMBERS[rawWord]
        : DEVANAGARI_WORDS[rawWord] !== undefined
        ? DEVANAGARI_WORDS[rawWord]
        : ENGLISH_NUMBERS[rawWord];

    let isMultiplier = false;
    let multiplierVal = 1;

    if (rawWord === "hundred" || rawWord === "sau" || rawWord === "so" || rawWord === "सौ") {
      isMultiplier = true;
      multiplierVal = 100;
    } else if (rawWord === "thousand" || rawWord === "hazaar" || rawWord === "hazar" || rawWord === "हज़ार" || rawWord === "हजार") {
      isMultiplier = true;
      multiplierVal = 1000;
    } else if (rawWord === "lakh" || rawWord === "lac" || rawWord === "lacs" || rawWord === "lakhs" || rawWord === "लाख") {
      isMultiplier = true;
      multiplierVal = 100000;
    } else if (rawWord === "crore" || rawWord === "crores" || rawWord === "karod" || rawWord === "करोड़") {
      isMultiplier = true;
      multiplierVal = 10000000;
    }

    if (num !== undefined || isMultiplier) {
      wordsFound++;
      const wordIdx = lower.indexOf(rawWord, phraseEnd === -1 ? 0 : phraseEnd);
      if (phraseStart === -1) phraseStart = wordIdx !== -1 ? wordIdx : 0;
      phraseEnd = wordIdx !== -1 ? wordIdx + rawWord.length : phraseStart + rawWord.length;

      if (isMultiplier) {
        currentGroup = (currentGroup || 1) * multiplierVal;
        if (multiplierVal >= 1000) {
          totalAccumulated += currentGroup;
          currentGroup = 0;
        }
      } else if (num !== undefined) {
        currentGroup += num;
      }
    } else {
      if (rawWord === "and" || rawWord === "aur") {
        continue;
      }
      if (wordsFound > 0) {
        break;
      }
    }
  }

  const finalTotal = totalAccumulated + currentGroup;
  if (wordsFound > 0 && finalTotal > 0) {
    return {
      amount: finalTotal,
      rawPhrase: lower.substring(phraseStart, phraseEnd).trim(),
      startIndex: phraseStart,
      endIndex: phraseEnd,
      isReliable: true,
    };
  }

  return null;
}
