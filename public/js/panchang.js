// Swasthya Sanatan Panchang Engine
// Computes astronomical Udaya Tithi (IST sunrise), Paksha, Sidereal Nakshatra (Lahiri),
// Moon Phase (Purnima / Amavasya), Ekadashi, Shubh vs. Recovery/Caution ratings,
// and traditional Sanatan Vyayam (training) & Ahar (food) guidance for any date.

const DEG = Math.PI / 180;

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya'
];

const NAKSHATRAS = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta',
  'Shatabhisha', 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati'
];

const VARA_GUIDE = [
  {
    name: 'Ravivar',
    deity: 'Surya',
    vyayam: 'Surya Namaskar, outdoor sunlight walk or active mobility.',
    ahar: 'Light sattvic meals, warm water, and seasonal fruits.'
  },
  {
    name: 'Somvar',
    deity: 'Chandra',
    vyayam: 'Steady hypertrophy sets with calm nasal breathing and controlled tempo.',
    ahar: 'Milk, paneer, curd, oats, and cooling hydration.'
  },
  {
    name: 'Mangalvar',
    deity: 'Hanuman / Akhada',
    vyayam: 'Peak Akhada & strength day — heavy compounds, Dand, Baithak, or Mugdar.',
    ahar: 'High-protein dal/chana, sattu, paneer, or clean strength fuel.'
  },
  {
    name: 'Budhvar',
    deity: 'Budha',
    vyayam: 'Skill, agility, badminton/court sports, and mind-muscle precision.',
    ahar: 'Green leafy sabzis, moong sprouts, and balanced complex carbs.'
  },
  {
    name: 'Guruvar',
    deity: 'Brihaspati',
    vyayam: 'Auspicious day to learn new form cues or start a structured training block.',
    ahar: 'Haldi-spiced yellow dal, chana, banana, and nourishing home food.'
  },
  {
    name: 'Shukravar',
    deity: 'Shukra',
    vyayam: 'Balanced strength + posterior chain & recovery stretches.',
    ahar: 'Healthy fats (ghee, nuts, seeds) with quality protein.'
  },
  {
    name: 'Shanivar',
    deity: 'Shani',
    vyayam: 'Discipline & endurance — steady cardio, legs, or disciplined volume.',
    ahar: 'Simple home-cooked millets (jowar/ragi), black chana; avoid heavy late dinners.'
  }
];

// Highly auspicious Nakshatras for starting training blocks / PRs
const SHUBH_NAKSHATRAS = new Set([
  'Ashwini', 'Rohini', 'Mrigashira', 'Punarvasu', 'Pushya',
  'Uttara Phalguni', 'Hasta', 'Swati', 'Anuradha', 'Shravana', 'Revati'
]);

// Intense / heavy-caution Nakshatras (prefer controlled technique over reckless maxing)
const CAUTION_NAKSHATRAS = new Set(['Bharani', 'Ardra', 'Ashlesha', 'Jyeshtha', 'Mula']);

// Rikta (empty) Tithi numbers within each paksha: 4, 9, 14
const RIKTA_NUMS = new Set([4, 9, 14]);
// Auspicious Tithi numbers within each paksha: 2, 3, 5, 7, 10, 11, 13, 15 (Purnima)
const SHUBH_NUMS = new Set([2, 3, 5, 7, 10, 11, 13]);

function norm360(deg) {
  const r = deg % 360;
  return r < 0 ? r + 360 : r;
}

function sinD(deg) {
  return Math.sin(deg * DEG);
}

// Meeus first-order Sun & Moon ecliptic longitudes at IST sunrise (06:30 IST = 01:00 UTC)
function computeAstroAtIstSunrise(year, month, day) {
  const utcMs = Date.UTC(year, month - 1, day, 1, 0, 0);
  const jd = utcMs / 86400000 + 2440587.5;
  const T = (jd - 2451545.0) / 36525;

  // Sun true longitude
  const L0 = norm360(280.46646 + 36000.76983 * T + 0.0003032 * T * T);
  const M = norm360(357.52911 + 35999.05029 * T - 0.0001537 * T * T);
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * sinD(M) +
    (0.019993 - 0.000101 * T) * sinD(2 * M) +
    0.000289 * sinD(3 * M);
  const sunLon = norm360(L0 + C);

  // Moon true longitude (primary periodic terms)
  const Lm0 = norm360(218.3164477 + 481267.88123421 * T);
  const D = norm360(297.8501921 + 445267.1114034 * T);
  const Mm = norm360(134.9633964 + 477198.8675055 * T);
  const F = norm360(93.2720950 + 483202.0175233 * T);

  const moonCorr =
    6.288774 * sinD(Mm) +
    1.274027 * sinD(2 * D - Mm) +
    0.658314 * sinD(2 * D) +
    0.213618 * sinD(2 * Mm) -
    0.185116 * sinD(M) -
    0.114332 * sinD(2 * F) +
    0.058793 * sinD(2 * D - 2 * Mm) +
    0.057066 * sinD(2 * D - M - Mm) +
    0.053322 * sinD(2 * D + Mm) +
    0.045758 * sinD(2 * D - M);

  const moonLon = norm360(Lm0 + moonCorr);
  const phaseAngle = norm360(moonLon - sunLon);

  // Lahiri Ayanamsa approximation for Sidereal Nakshatra
  const ayanamsa = 23.853 + ((jd - 2451545.0) / 365.25) * (50.29 / 3600);
  const siderealMoon = norm360(moonLon - ayanamsa);

  return { phaseAngle, siderealMoon };
}

const cache = new Map();

export function getPanchangForDate(dateKey) {
  if (cache.has(dateKey)) return cache.get(dateKey);

  const [y, m, d] = String(dateKey).split('-').map(Number);
  const jsDate = new Date(y, m - 1, d);
  const dow = jsDate.getDay();
  const vara = VARA_GUIDE[dow];

  const { phaseAngle, siderealMoon } = computeAstroAtIstSunrise(y, m, d);
  const tithiIndex = Math.floor(phaseAngle / 12) % 30; // 0..29
  const tithiNum = tithiIndex + 1;                     // 1..30
  const paksha = tithiNum <= 15 ? 'Shukla' : 'Krishna';
  const pakshaNum = tithiNum <= 15 ? tithiNum : tithiNum - 15; // 1..15
  const tithiName = TITHI_NAMES[tithiIndex];

  const nakshatra = NAKSHATRAS[Math.floor(siderealMoon / (360 / 27)) % 27];
  const illuminationPct = Math.round(((1 - Math.cos(phaseAngle * DEG)) / 2) * 100);

  const isPurnima = tithiNum === 15;
  const isAmavasya = tithiNum === 30;
  const isEkadashi = pakshaNum === 11;
  const isPradosh = pakshaNum === 13;
  const isChaturthi = pakshaNum === 4;
  const isAshtami = pakshaNum === 8;

  // Special observance tags
  const tags = [];
  if (isPurnima) tags.push('Purnima (Full Moon)');
  if (isAmavasya) tags.push('Amavasya (New Moon)');
  if (isEkadashi) tags.push(`${paksha} Ekadashi`);
  if (isPradosh) tags.push('Pradosh');
  if (isChaturthi && paksha === 'Krishna') tags.push('Sankashti');
  if (isAshtami && paksha === 'Shukla') tags.push('Durgashtami');

  // Auspicious (Shubh) vs. Caution / Recovery (Ashubh / Vishram) classification
  let rating = 'neutral'; // 'shubh' | 'caution' | 'neutral'
  let ratingLabel = 'Balanced';
  let ratingReason = 'Steady day for regular training and clean Ahar.';

  if (isAmavasya) {
    rating = 'caution';
    ratingLabel = 'Rest / Caution';
    ratingReason = 'Amavasya (New Moon) — traditional Akhada Vishram (rest/deload) day; avoid max lifts.';
  } else if (isPurnima) {
    rating = 'shubh';
    ratingLabel = 'Shubh • Peak';
    ratingReason = 'Purnima (Full Moon) — high energy & auspicious day for strength work and sattvic food.';
  } else if (isEkadashi) {
    rating = 'shubh';
    ratingLabel = 'Shubh • Fasting';
    ratingReason = 'Ekadashi — sacred light-food / Upavas day to reset digestion and focus on moderate movement.';
  } else if (RIKTA_NUMS.has(pakshaNum) || (CAUTION_NAKSHATRAS.has(nakshatra) && paksha === 'Krishna')) {
    rating = 'caution';
    ratingLabel = 'Caution';
    ratingReason = RIKTA_NUMS.has(pakshaNum)
      ? `${tithiName} (Rikta Tithi) — avoid starting brand-new programs or ego-lifting; stick to controlled form.`
      : `${nakshatra} Nakshatra in Krishna Paksha — prioritize recovery, mobility, and clean tempo.`;
  } else if (
    (SHUBH_NUMS.has(pakshaNum) && (paksha === 'Shukla' || SHUBH_NAKSHATRAS.has(nakshatra))) ||
    (nakshatra === 'Pushya' && (dow === 4 || dow === 0))
  ) {
    rating = 'shubh';
    ratingLabel = 'Shubh';
    ratingReason =
      nakshatra === 'Pushya' && (dow === 4 || dow === 0)
        ? `${dow === 4 ? 'Guru' : 'Ravi'} Pushya Yoga — highly auspicious for new Sankalpa & PRs.`
        : `${paksha} ${tithiName} in ${nakshatra} — auspicious for heavy training, PR attempts & clean discipline.`;
  }

  // Fitness & Food guidance (Tithi overrides take priority over Vara defaults)
  let vyayamTip = vara.vyayam;
  let aharTip = vara.ahar;

  if (isAmavasya) {
    vyayamTip = 'Traditional Akhada Rest Day (Vishram) — light walking, stretching, or full recovery.';
    aharTip = 'Light, warm, easily digestible meals (moong khichdi, dal, warm water). Avoid heavy fried food.';
  } else if (isPurnima) {
    vyayamTip = 'High-prana peak — great for compound lifts or testing progressive overload cleanly.';
    aharTip = 'Sattvic high-protein meals with extra Jal (hydration), milk/paneer, and fresh fruits.';
  } else if (isEkadashi) {
    vyayamTip = 'Moderate volume training or light cardio; avoid draining all-out failure sessions if fasting.';
    aharTip = 'Upavas / digestive reset — fruits, milk, curd, paneer, nuts, or lighter grain-free meals.';
  } else if (rating === 'caution') {
    vyayamTip = 'Controlled 3-1-X technique work and joint-friendly sets; skip risky 1RM maxes today.';
    aharTip = 'Clean home-cooked staples with minimal Tadka oil; prioritize sleep and electrolytes.';
  }

  const info = {
    dateKey,
    tithiNum,
    paksha,
    tithiName,
    fullTithi: isPurnima || isAmavasya ? tithiName : `${paksha} ${tithiName}`,
    nakshatra,
    varaName: vara.name,
    illuminationPct,
    isPurnima,
    isAmavasya,
    isEkadashi,
    isPradosh,
    tags,
    rating,
    ratingLabel,
    ratingReason,
    vyayamTip,
    aharTip
  };

  cache.set(dateKey, info);
  return info;
}