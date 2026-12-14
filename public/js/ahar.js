// Complete Swasthya Food & Ingredient Database (IFCT India + Global Staples)
// Includes Grams & Count/Size portions, Protein-Density Engine, Empirical Nutrition Notes,
// inline rename helpers for saved/custom foods, live remote search, and strict macro validation.

const CUSTOM_DB_FOODS_KEY = 'swasthya_custom_db_foods_v1';
const LEGACY_CUSTOM_DB_FOODS_KEY = 'desi_akhada_custom_db_foods_v1';
const SAVED_DISHES_KEY = 'desi_akhada_saved_foods_v1';

export const FOOD_DB_CATEGORIES = [
  'Protein',
  'Grains & Millets',
  'Lentils & Legumes',
  'Dairy & Fats',
  'Fruits & Veg',
  'Nuts & Seeds',
  'Indian Meals & Snacks'
];

export const DAILY_VALUES = {
  kcal: 2000,
  protein: 60,
  carbs: 275,
  fat: 70,
  fiber: 30,
  sugar: 50,
  vitaminA: 900,
  vitaminC: 90,
  vitaminD: 20,
  vitaminB12: 2.4,
  folate: 400,
  calcium: 1000,
  iron: 18,
  magnesium: 420,
  potassium: 3500,
  zinc: 11,
  sodium: 2300,
  phosphorus: 1000
};

export const MICRO_META = [
  { key: 'vitaminA', label: 'Vitamin A', unit: 'mcg' },
  { key: 'vitaminC', label: 'Vitamin C', unit: 'mg' },
  { key: 'vitaminD', label: 'Vitamin D', unit: 'mcg' },
  { key: 'vitaminB12', label: 'Vitamin B12', unit: 'mcg' },
  { key: 'folate', label: 'Folate (B9)', unit: 'mcg' },
  { key: 'calcium', label: 'Calcium', unit: 'mg' },
  { key: 'iron', label: 'Iron', unit: 'mg' },
  { key: 'magnesium', label: 'Magnesium', unit: 'mg' },
  { key: 'potassium', label: 'Potassium', unit: 'mg' },
  { key: 'zinc', label: 'Zinc', unit: 'mg' },
  { key: 'sodium', label: 'Sodium', unit: 'mg' },
  { key: 'phosphorus', label: 'Phosphorus', unit: 'mg' }
];

// Compact, evidence-backed Indian nutrition micro-cards (rendered via progressive disclosure)
export const AHAR_NUTRITION_NOTES = [
  {
    title: 'Raw vs. Cooked Weight (3× Swing)',
    tag: 'Accuracy',
    body: 'Dry rice, dal, oats, and soya chunks absorb 2–3× their weight in water. 50g dry soya chunks (~26g protein) weighs ~150g boiled. Always match the database state (Dry vs. Boiled/Cooked) to what touched the scale.'
  },
  {
    title: 'Dal & Peanut Butter Are Not Primary Proteins',
    tag: 'Protein Density',
    body: 'Cooked dal (~5.3g protein/100 kcal) is carb-dominant and peanut butter (~4.3g/100 kcal) is fat-dense. Anchor each meal around ≥9.5g/100 kcal sources (soya chunks, low-fat paneer, whey/plant protein, eggs, chicken, hung curd).'
  },
  {
    title: 'Hidden Tadka & Oil Variance',
    tag: 'Calories',
    body: 'One unmeasured tablespoon of oil or ghee adds ~125–135 kcal with 0g protein. Logging a clean base dish plus the Tadka slider is far more accurate than picking random restaurant entries.'
  },
  {
    title: 'Regular Paneer vs. Low-Fat Paneer',
    tag: 'Macros',
    body: 'Standard full-fat paneer carries more fat than protein (20.8g fat vs. 18.3g protein per 100g). Swapping to low-fat paneer or firm tofu during a cut nearly doubles protein per calorie.'
  },
  {
    title: 'Vegetarian Protein & Leucine Threshold',
    tag: 'Muscle Protein Synthesis',
    body: 'Plant proteins have lower leucine density per gram than whey or eggs. Aim for 30–40g total protein per main vegetarian meal—or pair grains/dal with dairy, soy, or a scoop of pea-rice protein—to hit ~2.5–3g leucine.'
  }
];

// Compact builder: macros = [kcal, protein, carbs, fat, fiber, sugar]
// micros = [vitA, vitC, vitD, vitB12, folate, calcium, iron, mag, potas, zinc, sodium, phos]
function f(id, name, localName, category, origin, source, macros, micros, portion) {
  const [kcal, protein, carbs, fat, fiber, sugar] = macros;
  const [
    vitaminA = 0, vitaminC = 0, vitaminD = 0, vitaminB12 = 0,
    folate = 0, calcium = 0, iron = 0, magnesium = 0,
    potassium = 0, zinc = 0, sodium = 0, phosphorus = 0
  ] = micros;

  return {
    id,
    name,
    localName,
    category,
    origin,
    source,
    per100g: {
      kcal, protein, carbs, fat, fiber, sugar,
      vitaminA, vitaminC, vitaminD, vitaminB12,
      folate, calcium, iron, magnesium,
      potassium, zinc, sodium, phosphorus
    },
    portion: portion || { unit: 'serving', plural: 'servings', sizes: { Small: 50, Medium: 100, Large: 150 } }
  };
}

const P = {
  roti:    { unit: 'roti',   plural: 'rotis',   sizes: { Small: 30, Medium: 40, Large: 55 } },
  bhakri:  { unit: 'bhakri', plural: 'bhakris', sizes: { Small: 50, Medium: 70, Large: 95 } },
  bowl:    { unit: 'katori', plural: 'katoris', sizes: { Small: 100, Medium: 150, Large: 220 } },
  plate:   { unit: 'plate',  plural: 'plates',  sizes: { Small: 150, Medium: 250, Large: 350 } },
  glass:   { unit: 'glass',  plural: 'glasses', sizes: { Small: 150, Medium: 250, Large: 350 } },
  scoop:   { unit: 'scoop',  plural: 'scoops',  sizes: { Small: 25, Medium: 33, Large: 40 } },
  tbsp:    { unit: 'tbsp',   plural: 'tbsp',    sizes: { Small: 5, Medium: 15, Large: 25 } },
  egg:     { unit: 'egg',    plural: 'eggs',    sizes: { Small: 44, Medium: 50, Large: 60 } },
  slice:   { unit: 'slice',  plural: 'slices',  sizes: { Small: 25, Medium: 32, Large: 42 } },
  piece:   { unit: 'piece',  plural: 'pieces',  sizes: { Small: 30, Medium: 50, Large: 80 } },
  fruit:   { unit: 'fruit',  plural: 'fruits',  sizes: { Small: 90, Medium: 130, Large: 180 } },
  handful: { unit: 'handful',plural: 'handfuls',sizes: { Small: 15, Medium: 28, Large: 45 } },
  idli:    { unit: 'idli',   plural: 'idlis',   sizes: { Small: 35, Medium: 50, Large: 70 } },
  dosa:    { unit: 'dosa',   plural: 'dosas',   sizes: { Small: 70, Medium: 100, Large: 140 } }
};

export const LOCAL_FOODS = [
  // ==================== PROTEIN ====================
  f('paneer', 'Paneer (Fresh Cottage Cheese)', 'Chhena / Paneer', 'Protein', 'India', 'IFCT India',
    [265, 18.3, 3.4, 20.8, 0, 2.6], [190, 0, 0.3, 0.8, 18, 480, 0.2, 24, 110, 2.5, 22, 330], P.piece),
  f('paneer-lowfat', 'Low-Fat Paneer (Malai-Free)', 'Toned Milk Paneer', 'Protein', 'India', 'IFCT India',
    [172, 21.0, 4.2, 7.8, 0, 3.0], [70, 0, 0.1, 0.9, 16, 460, 0.2, 25, 120, 2.6, 28, 340], P.piece),
  f('soya-chunks', 'Soya Chunks (Dry, Nutrela)', 'Soyabean Badi', 'Protein', 'India', 'IFCT India',
    [345, 52.0, 33.0, 0.5, 13.0, 4.0], [10, 0, 0, 0, 305, 350, 20.0, 280, 1790, 4.8, 20, 650], P.bowl),
  f('soya-chunks-boiled', 'Soya Chunks (Boiled & Squeezed)', 'Ubli Soyabean Badi', 'Protein', 'India', 'IFCT India',
    [115, 17.3, 11.0, 0.2, 4.3, 1.3], [3, 0, 0, 0, 100, 115, 6.6, 92, 590, 1.6, 8, 215], P.bowl),
  f('tofu', 'Firm Tofu (Soy Paneer)', 'Soya Paneer / Tofu', 'Protein', 'Global', 'USDA',
    [144, 15.8, 2.8, 8.7, 2.3, 0.6], [0, 0.2, 0, 0, 29, 350, 2.7, 58, 237, 1.6, 14, 190], P.piece),
  f('chicken-breast', 'Chicken Breast (Cooked, Skinless)', 'Murga Seena', 'Protein', 'Global', 'IFCT / USDA',
    [165, 31.0, 0, 3.6, 0, 0], [6, 0, 0.1, 0.34, 4, 15, 1.0, 29, 256, 1.0, 74, 228], P.piece),
  f('chicken-thigh', 'Chicken Thigh (Cooked, Boneless)', 'Murga Tangdi', 'Protein', 'Global', 'USDA',
    [209, 26.0, 0, 10.9, 0, 0], [16, 0, 0.2, 0.45, 8, 12, 1.3, 24, 242, 2.1, 84, 198], P.piece),
  f('egg-whole', 'Whole Egg (Boiled)', 'Ubla Anda', 'Protein', 'India', 'IFCT India',
    [155, 12.6, 1.1, 10.6, 0, 1.1], [149, 0, 2.2, 1.1, 44, 50, 1.2, 10, 126, 1.1, 124, 172], P.egg),
  f('egg-white', 'Egg White (Boiled)', 'Ande Ka Safed Bhag', 'Protein', 'India', 'IFCT India',
    [52, 10.9, 0.7, 0.2, 0, 0.7], [0, 0, 0, 0.09, 4, 7, 0.1, 11, 163, 0.03, 166, 15],
    { unit: 'egg white', plural: 'egg whites', sizes: { Small: 28, Medium: 33, Large: 40 } }),
  f('fish-rohu', 'Rohu Fish (Cooked)', 'Rohu Machhli', 'Protein', 'India', 'IFCT India',
    [118, 21.5, 0, 3.2, 0, 0], [22, 0, 4.5, 2.4, 14, 110, 1.1, 32, 320, 1.1, 68, 240], P.piece),
  f('fish-salmon', 'Salmon Fillet (Cooked)', 'Rawas / Salmon', 'Protein', 'Global', 'USDA',
    [206, 22.1, 0, 12.4, 0, 0], [50, 0, 11.0, 3.2, 29, 15, 0.8, 30, 384, 0.6, 61, 252], P.piece),
  f('prawns', 'Prawns / Shrimp (Cooked)', 'Jhinga', 'Protein', 'India', 'IFCT India',
    [99, 24.0, 0.2, 0.3, 0, 0], [54, 0, 0.1, 1.6, 24, 70, 0.5, 39, 259, 1.6, 111, 237], P.bowl),
  f('mutton-lean', 'Goat / Mutton (Lean, Cooked)', 'Bakra Gosht', 'Protein', 'India', 'IFCT India',
    [143, 27.1, 0, 3.0, 0, 0], [0, 0, 0.1, 1.2, 5, 17, 3.7, 27, 405, 5.3, 86, 201], P.bowl),
  f('whey-concentrate', 'Whey Protein Concentrate (Unflavored / Flavored)', 'Whey Protein', 'Protein', 'Global', 'Lab Avg',
    [390, 76.0, 9.0, 5.5, 1.0, 4.5], [0, 0, 0, 1.8, 12, 420, 1.2, 65, 520, 1.5, 210, 340], P.scoop),
  f('whey-isolate', 'Whey Protein Isolate', 'Whey Isolate', 'Protein', 'Global', 'Lab Avg',
    [372, 86.0, 3.5, 1.2, 0.5, 1.5], [0, 0, 0, 2.1, 10, 360, 0.8, 55, 440, 1.0, 180, 290], P.scoop),
  f('plant-protein', 'Plant Protein Powder (Pea + Rice)', 'Vanaspati Protein', 'Protein', 'Global', 'Lab Avg',
    [378, 74.0, 10.0, 4.8, 4.5, 1.5], [0, 0, 0, 0, 20, 140, 18.0, 90, 360, 3.5, 650, 410], P.scoop),
  f('sattu', 'Chana Sattu (Roasted Bengal Gram Flour)', 'Sattu', 'Protein', 'India', 'IFCT India',
    [378, 22.5, 58.2, 5.6, 11.8, 3.1], [28, 1.5, 0, 0, 172, 95, 6.2, 138, 820, 3.2, 32, 340], P.scoop),
  f('hung-curd', 'Greek Yogurt / Hung Curd (Chakka)', 'Tanga Dahi / Greek Yogurt', 'Protein', 'India', 'IFCT / USDA',
    [97, 9.5, 4.0, 4.5, 0, 3.6], [48, 0, 0.1, 0.6, 10, 145, 0.1, 14, 165, 0.7, 45, 140], P.bowl),
  f('sprouted-moong', 'Sprouted Green Moong', 'Ankurit Moong', 'Protein', 'India', 'IFCT India',
    [105, 8.2, 17.5, 0.5, 4.6, 2.2], [18, 15.0, 0, 0, 115, 36, 1.8, 54, 310, 0.9, 12, 125], P.bowl),
  f('roasted-chana', 'Roasted Split Bengal Gram (Bhuna Chana)', 'Bhuna Chana', 'Protein', 'India', 'IFCT India',
    [369, 20.8, 59.8, 5.4, 12.2, 2.9], [25, 1.0, 0, 0, 165, 68, 5.8, 125, 760, 2.9, 28, 310], P.handful),

  // ==================== LENTILS & LEGUMES (DAL / KATHOL) ====================
  f('toor-dal-raw', 'Toor / Arhar Dal (Dry)', 'Arhar Dal (Kacchi)', 'Lentils & Legumes', 'India', 'IFCT India',
    [331, 21.7, 55.2, 1.6, 9.1, 2.4], [24, 0, 0, 0, 229, 72, 5.4, 132, 1392, 3.1, 17, 304], P.tbsp),
  f('dal-tadka', 'Cooked Yellow Dal (Toor / Moong)', 'Paki Dal Tadka', 'Lentils & Legumes', 'India', 'IFCT India',
    [118, 6.2, 16.4, 3.2, 3.8, 1.1], [35, 3.2, 0, 0, 62, 26, 1.8, 38, 285, 0.9, 240, 96], P.bowl),
  f('moong-dal-raw', 'Yellow Moong Dal (Dry)', 'Dhuli Moong Dal', 'Lentils & Legumes', 'India', 'IFCT India',
    [348, 24.5, 59.0, 1.2, 8.2, 2.0], [18, 0, 0, 0, 210, 75, 4.4, 155, 1150, 2.7, 15, 370], P.tbsp),
  f('masoor-dal-raw', 'Red Lentils / Masoor Dal (Dry)', 'Masoor Dal', 'Lentils & Legumes', 'India', 'IFCT India',
    [343, 24.4, 58.6, 1.1, 10.4, 1.8], [16, 1.5, 0, 0, 204, 56, 7.6, 115, 910, 3.4, 18, 315], P.tbsp),
  f('chana-dal-raw', 'Chana Dal (Split Bengal Gram, Dry)', 'Chana Dal', 'Lentils & Legumes', 'India', 'IFCT India',
    [360, 20.8, 59.8, 5.6, 15.3, 2.7], [28, 0, 0, 0, 216, 56, 5.3, 138, 860, 3.1, 24, 331], P.tbsp),
  f('urad-dal-raw', 'Urad Dal (Black Gram, Dry)', 'Urad Dal', 'Lentils & Legumes', 'India', 'IFCT India',
    [341, 23.8, 58.4, 1.4, 11.7, 1.6], [12, 0, 0, 0, 216, 138, 7.6, 190, 983, 3.4, 27, 379], P.tbsp),
  f('rajma-cooked', 'Rajma (Red Kidney Beans, Boiled)', 'Ubla Rajma', 'Lentils & Legumes', 'India', 'IFCT India',
    [127, 8.7, 22.8, 0.5, 6.4, 0.3], [0, 1.2, 0, 0, 130, 28, 2.9, 45, 403, 1.1, 12, 142], P.bowl),
  f('chole-cooked', 'Kabuli Chana (Chickpeas, Boiled)', 'Uble Chole', 'Lentils & Legumes', 'India', 'IFCT India',
    [164, 8.9, 27.4, 2.6, 7.6, 4.8], [3, 1.3, 0, 0, 172, 49, 2.9, 48, 291, 1.5, 16, 168], P.bowl),
  f('kala-chana-cooked', 'Kala Chana (Black Chickpeas, Boiled)', 'Ubla Kala Chana', 'Lentils & Legumes', 'India', 'IFCT India',
    [152, 8.6, 25.1, 2.1, 8.4, 2.0], [10, 1.0, 0, 0, 145, 62, 3.4, 56, 330, 1.4, 18, 158], P.bowl),
  f('lobia-cooked', 'Black-Eyed Peas (Lobia, Boiled)', 'Chawli / Lobia', 'Lentils & Legumes', 'India', 'IFCT India',
    [116, 7.7, 20.8, 0.5, 6.5, 3.3], [2, 0.4, 0, 0, 208, 24, 2.5, 53, 278, 1.3, 8, 156], P.bowl),
  f('green-peas', 'Green Peas (Boiled)', 'Hari Matar', 'Lentils & Legumes', 'India', 'IFCT India',
    [84, 5.4, 15.6, 0.2, 5.5, 5.9], [40, 14.2, 0, 0, 63, 27, 1.5, 39, 271, 1.2, 5, 117], P.bowl),

  // ==================== GRAINS, ROTIS & MILLETS (ANAJ) ====================
  f('wheat-roti', 'Whole Wheat Roti / Chapati (Plain)', 'Gehu Ki Roti / Phulka', 'Grains & Millets', 'India', 'IFCT India',
    [297, 9.8, 56.5, 3.7, 9.2, 1.8], [0, 0, 0, 0, 32, 35, 3.6, 98, 280, 2.1, 210, 235], P.roti),
  f('jowar-roti', 'Jowar Bhakri / Sorghum Roti', 'Jowar Bhakri', 'Grains & Millets', 'India', 'IFCT India',
    [262, 7.6, 54.0, 1.5, 7.5, 1.1], [0, 0, 0, 0, 24, 22, 3.1, 110, 265, 1.5, 160, 210], P.bhakri),
  f('bajra-roti', 'Bajra Bhakri / Pearl Millet Roti', 'Bajre Ki Roti', 'Grains & Millets', 'India', 'IFCT India',
    [282, 8.4, 51.8, 4.1, 8.6, 1.0], [18, 0, 0, 0, 28, 30, 5.2, 95, 290, 2.2, 165, 225], P.bhakri),
  f('ragi-mudde', 'Ragi Mudde (Finger Millet Ball)', 'Ragi Mudde / Sangati', 'Grains & Millets', 'India', 'IFCT India',
    [128, 2.9, 26.8, 0.6, 4.4, 0.3], [6, 0, 0, 0, 14, 138, 1.8, 55, 165, 0.9, 15, 112],
    { unit: 'mudde', plural: 'muddes', sizes: { Small: 150, Medium: 220, Large: 300 } }),
  f('ragi-flour', 'Ragi / Finger Millet Flour (Raw)', 'Nachni / Ragi Atta', 'Grains & Millets', 'India', 'IFCT India',
    [320, 7.2, 66.8, 1.9, 11.2, 0.6], [15, 0, 0, 0, 34, 364, 4.6, 146, 443, 2.5, 11, 283], P.tbsp),
  f('rolled-oats', 'Rolled Oats (Dry)', 'Jau / Oats', 'Grains & Millets', 'Global', 'USDA',
    [389, 16.9, 66.3, 6.9, 10.6, 0.9], [0, 0, 0, 0, 56, 54, 4.7, 177, 429, 4.0, 2, 523], P.bowl),
  f('white-rice-cooked', 'White Rice (Steamed / Boiled)', 'Safed Chawal', 'Grains & Millets', 'India', 'IFCT India',
    [130, 2.7, 28.2, 0.3, 0.4, 0.1], [0, 0, 0, 0, 3, 10, 0.2, 12, 35, 0.5, 1, 43], P.bowl),
  f('brown-rice-cooked', 'Brown Rice (Cooked)', 'Bhura Chawal', 'Grains & Millets', 'India', 'IFCT / USDA',
    [123, 2.7, 25.6, 1.0, 1.6, 0.2], [0, 0, 0, 0, 9, 10, 0.5, 39, 86, 0.7, 4, 103], P.bowl),
  f('basmati-rice-raw', 'Basmati Rice (Dry, Raw)', 'Kacha Basmati Chawal', 'Grains & Millets', 'India', 'IFCT India',
    [356, 7.9, 78.2, 0.6, 1.4, 0.2], [0, 0, 0, 0, 16, 12, 0.8, 35, 115, 1.2, 4, 118], P.bowl),
  f('poha-cooked', 'Kanda Poha (Cooked Flattened Rice)', 'Poha', 'Grains & Millets', 'India', 'IFCT India',
    [138, 2.8, 24.2, 3.4, 1.8, 1.4], [12, 4.5, 0, 0, 14, 18, 2.6, 28, 112, 0.5, 290, 64], P.plate),
  f('upma-cooked', 'Suji / Rava Upma (Cooked)', 'Rava Upma', 'Grains & Millets', 'India', 'IFCT India',
    [142, 3.6, 22.4, 4.2, 2.1, 1.2], [18, 3.0, 0, 0, 16, 20, 1.1, 24, 105, 0.6, 310, 68], P.bowl),
  f('dalia-cooked', 'Broken Wheat Dalia (Cooked)', 'Gehu Dalia', 'Grains & Millets', 'India', 'IFCT India',
    [98, 3.4, 19.6, 0.6, 3.8, 0.4], [0, 0, 0, 0, 18, 14, 1.2, 36, 118, 0.8, 95, 92], P.bowl),
  f('idli', 'Steamed Rice & Lentil Idli', 'Idli', 'Grains & Millets', 'India', 'IFCT India',
    [146, 4.5, 29.8, 0.6, 1.4, 0.4], [0, 0, 0, 0, 22, 18, 0.9, 26, 98, 0.6, 210, 74], P.idli),
  f('plain-dosa', 'Plain Dosa (Tawa Roasted)', 'Sada Dosa', 'Grains & Millets', 'India', 'IFCT India',
    [168, 4.1, 29.5, 3.8, 1.2, 0.5], [0, 0, 0, 0, 18, 16, 0.8, 24, 92, 0.5, 265, 68], P.dosa),
  f('besan-chilla', 'Besan Chilla (Gram Flour Savoury Pancake)', 'Besan Chilla', 'Grains & Millets', 'India', 'IFCT India',
    [186, 8.9, 24.4, 5.8, 4.8, 2.0], [22, 4.0, 0, 0, 78, 32, 2.4, 62, 310, 1.3, 280, 142], P.dosa),
  f('quinoa-cooked', 'Quinoa (Cooked)', 'Quinoa', 'Grains & Millets', 'Global', 'USDA',
    [120, 4.4, 21.3, 1.9, 2.8, 0.9], [1, 0, 0, 0, 42, 17, 1.5, 64, 172, 1.1, 7, 152], P.bowl),
  f('whole-wheat-bread', 'Whole Wheat Bread (Atta Bread)', 'Atta Bread', 'Grains & Millets', 'Global', 'USDA',
    [247, 12.5, 41.3, 3.4, 6.8, 4.3], [0, 0, 0, 0, 44, 107, 2.5, 75, 250, 1.8, 450, 212], P.slice),
  f('white-bread', 'White Sandwich Bread', 'Safed Bread', 'Grains & Millets', 'Global', 'USDA',
    [265, 8.8, 49.4, 3.2, 2.7, 5.0], [0, 0, 0, 0, 25, 140, 3.2, 23, 115, 0.7, 490, 98], P.slice),
  f('sweet-potato', 'Sweet Potato (Boiled / Roasted)', 'Shakarkandi', 'Grains & Millets', 'India', 'IFCT India',
    [86, 1.6, 20.1, 0.1, 3.0, 4.2], [709, 12.8, 0, 0, 6, 30, 0.6, 25, 337, 0.3, 36, 47], P.fruit),
  f('potato-boiled', 'Potato (Boiled)', 'Ubla Aloo', 'Grains & Millets', 'India', 'IFCT India',
    [87, 1.9, 20.1, 0.1, 1.8, 0.9], [0, 7.4, 0, 0, 9, 8, 0.3, 20, 328, 0.3, 5, 40], P.fruit),

  // ==================== DAIRY & FATS (DUGDH / GHEE) ====================
  f('cow-milk', 'Cow Milk (Toned / Full)', 'Gaay Ka Doodh', 'Dairy & Fats', 'India', 'IFCT India',
    [64, 3.3, 4.9, 3.5, 0, 4.9], [46, 0.5, 0.1, 0.45, 5, 118, 0.1, 11, 148, 0.4, 44, 93], P.glass),
  f('buffalo-milk', 'Buffalo Milk (Full Cream)', 'Bhains Ka Doodh', 'Dairy & Fats', 'India', 'IFCT India',
    [107, 3.9, 5.2, 7.5, 0, 5.2], [53, 1.0, 0.2, 0.4, 6, 169, 0.1, 20, 178, 0.5, 52, 117], P.glass),
  f('skim-milk', 'Double-Toned / Skim Milk', 'Fat-Free Doodh', 'Dairy & Fats', 'India', 'IFCT India',
    [41, 3.4, 5.0, 0.8, 0, 5.0], [12, 0, 0.1, 0.48, 5, 122, 0.1, 11, 154, 0.4, 46, 98], P.glass),
  f('curd-dahi', 'Homemade Curd / Yogurt (Dahi)', 'Dahi', 'Dairy & Fats', 'India', 'IFCT India',
    [61, 3.5, 4.7, 3.3, 0, 4.7], [30, 0.5, 0.1, 0.37, 7, 121, 0.1, 12, 155, 0.6, 46, 95], P.bowl),
  f('chaas', 'Spiced Buttermilk (Chaas)', 'Chhaas / Mattha', 'Dairy & Fats', 'India', 'IFCT India',
    [24, 1.4, 2.0, 1.1, 0, 1.8], [10, 0.5, 0, 0.15, 3, 48, 0.1, 6, 68, 0.2, 140, 38], P.glass),
  f('desi-ghee', 'Pure Desi Cow Ghee', 'Desi Ghee', 'Dairy & Fats', 'India', 'IFCT India',
    [897, 0, 0, 99.6, 0, 0], [840, 0, 0.8, 0, 0, 4, 0, 0, 5, 0, 2, 3], P.tbsp),
  f('butter-salted', 'Salted Dairy Butter', 'Makkhan', 'Dairy & Fats', 'Global', 'USDA',
    [717, 0.9, 0.1, 81.1, 0, 0.1], [684, 0, 0.5, 0.17, 3, 24, 0, 2, 24, 0.1, 643, 24], P.tbsp),
  f('olive-oil', 'Extra Virgin Olive Oil', 'Jaitoon Ka Tel', 'Dairy & Fats', 'Global', 'USDA',
    [884, 0, 0, 100.0, 0, 0], [0, 0, 0, 0, 0, 1, 0.6, 0, 1, 0, 2, 0], P.tbsp),
  f('mustard-oil', 'Cold-Pressed Mustard Oil', 'Sarson Ka Tel', 'Dairy & Fats', 'India', 'IFCT India',
    [884, 0, 0, 100.0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], P.tbsp),
  f('coconut-oil', 'Virgin Coconut Oil', 'Nariyal Tel', 'Dairy & Fats', 'India', 'IFCT India',
    [892, 0, 0, 99.1, 0, 0], [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0], P.tbsp),
  f('cheddar-cheese', 'Processed / Cheddar Cheese', 'Cheese', 'Dairy & Fats', 'Global', 'USDA',
    [403, 24.9, 1.3, 33.1, 0, 0.5], [265, 0, 0.6, 0.83, 18, 721, 0.7, 28, 98, 3.1, 621, 512], P.slice),

  // ==================== NUTS & SEEDS (MEWE / BEEJ) ====================
  f('peanut-butter', 'Natural Unsweetened Peanut Butter', 'Moongfali Butter', 'Nuts & Seeds', 'Global', 'USDA',
    [598, 25.8, 19.6, 50.4, 8.0, 4.5], [0, 0, 0, 0, 92, 49, 1.9, 168, 649, 2.9, 17, 358], P.tbsp),
  f('almonds', 'Almonds (Raw / Soaked)', 'Badam', 'Nuts & Seeds', 'India', 'IFCT India',
    [579, 21.2, 21.6, 49.9, 12.5, 4.4], [0, 0, 0, 0, 44, 269, 3.7, 270, 733, 3.1, 1, 481], P.handful),
  f('walnuts', 'Walnuts (Akhrot)', 'Akhrot', 'Nuts & Seeds', 'India', 'IFCT India',
    [654, 15.2, 13.7, 65.2, 6.7, 2.6], [1, 1.3, 0, 0, 98, 98, 2.9, 158, 441, 3.1, 2, 346], P.handful),
  f('peanuts', 'Roasted Peanuts', 'Bhuni Moongfali', 'Nuts & Seeds', 'India', 'IFCT India',
    [585, 23.7, 21.5, 49.7, 8.0, 4.2], [0, 0, 0, 0, 145, 54, 2.3, 176, 658, 3.3, 6, 358], P.handful),
  f('cashews', 'Cashew Nuts (Kaju)', 'Kaju', 'Nuts & Seeds', 'India', 'IFCT India',
    [553, 18.2, 30.2, 43.9, 3.3, 5.9], [0, 0.5, 0, 0, 25, 37, 6.7, 292, 660, 5.8, 12, 593], P.handful),
  f('pistachios', 'Pistachios (Pista)', 'Pista', 'Nuts & Seeds', 'India', 'IFCT India',
    [560, 20.2, 27.2, 45.3, 10.6, 7.7], [26, 5.6, 0, 0, 51, 105, 3.9, 121, 1025, 2.2, 1, 490], P.handful),
  f('chia-seeds', 'Chia Seeds', 'Chia Beej', 'Nuts & Seeds', 'Global', 'USDA',
    [486, 16.5, 42.1, 30.7, 34.4, 0], [16, 1.6, 0, 0, 49, 631, 7.7, 335, 407, 4.6, 16, 860], P.tbsp),
  f('flax-seeds', 'Flax Seeds (Alsi)', 'Alsi Ke Beej', 'Nuts & Seeds', 'India', 'IFCT India',
    [534, 18.3, 28.9, 42.2, 27.3, 1.6], [0, 0.6, 0, 0, 87, 255, 5.7, 392, 813, 4.3, 30, 642], P.tbsp),
  f('pumpkin-seeds', 'Pumpkin Seeds (Pepitas)', 'Kaddu Ke Beej', 'Nuts & Seeds', 'Global', 'USDA',
    [559, 30.2, 10.7, 49.1, 6.0, 1.4], [1, 1.9, 0, 0, 58, 46, 8.8, 592, 809, 7.8, 7, 1233], P.tbsp),
  f('sunflower-seeds', 'Sunflower Seeds', 'Surajmukhi Beej', 'Nuts & Seeds', 'Global', 'USDA',
    [584, 20.8, 20.0, 51.5, 8.6, 2.6], [3, 1.4, 0, 0, 227, 78, 5.3, 325, 645, 5.0, 9, 660], P.tbsp),
  f('sesame-seeds', 'White Sesame Seeds (Til)', 'Safed Til', 'Nuts & Seeds', 'India', 'IFCT India',
    [573, 17.7, 23.4, 49.7, 11.8, 0.3], [0, 0, 0, 0, 97, 975, 14.6, 351, 468, 7.8, 11, 629], P.tbsp),

  // ==================== FRUITS & VEGETABLES (PHAL / SABZI) ====================
  f('banana', 'Banana (Ripe)', 'Kela', 'Fruits & Veg', 'India', 'IFCT India',
    [89, 1.1, 22.8, 0.3, 2.6, 12.2], [3, 8.7, 0, 0, 20, 5, 0.3, 27, 358, 0.15, 1, 22], P.fruit),
  f('apple', 'Apple (With Skin)', 'Seb', 'Fruits & Veg', 'India', 'IFCT India',
    [52, 0.3, 13.8, 0.2, 2.4, 10.4], [3, 4.6, 0, 0, 3, 6, 0.1, 5, 107, 0.04, 1, 11], P.fruit),
  f('papaya', 'Ripe Papaya', 'Papita', 'Fruits & Veg', 'India', 'IFCT India',
    [43, 0.5, 10.8, 0.3, 1.7, 7.8], [47, 60.9, 0, 0, 37, 20, 0.25, 21, 182, 0.08, 8, 10], P.bowl),
  f('pomegranate', 'Pomegranate Seeds (Anar)', 'Anar Dana', 'Fruits & Veg', 'India', 'IFCT India',
    [83, 1.7, 18.7, 1.2, 4.0, 13.7], [0, 10.2, 0, 0, 38, 10, 0.3, 12, 236, 0.35, 3, 36], P.bowl),
  f('guava', 'Guava (Amrood)', 'Amrood / Peru', 'Fruits & Veg', 'India', 'IFCT India',
    [68, 2.6, 14.3, 1.0, 5.4, 8.9], [31, 228.3, 0, 0, 49, 18, 0.26, 22, 417, 0.23, 2, 40], P.fruit),
  f('orange', 'Orange / Mosambi', 'Santra', 'Fruits & Veg', 'India', 'IFCT India',
    [47, 0.9, 11.8, 0.1, 2.4, 9.4], [11, 53.2, 0, 0, 30, 40, 0.1, 10, 181, 0.07, 0, 14], P.fruit),
  f('mango', 'Ripe Mango', 'Aam', 'Fruits & Veg', 'India', 'IFCT India',
    [60, 0.8, 15.0, 0.4, 1.6, 13.7], [54, 36.4, 0, 0, 43, 11, 0.16, 10, 168, 0.09, 1, 14], P.fruit),
  f('watermelon', 'Watermelon', 'Tarbooj', 'Fruits & Veg', 'India', 'IFCT India',
    [30, 0.6, 7.6, 0.2, 0.4, 6.2], [28, 8.1, 0, 0, 3, 7, 0.24, 10, 112, 0.1, 1, 11], P.bowl),
  f('dates', 'Dates (Khajoor)', 'Khajoor', 'Fruits & Veg', 'India', 'IFCT / USDA',
    [277, 1.8, 75.0, 0.2, 6.7, 66.5], [7, 0, 0, 0, 15, 64, 0.9, 54, 696, 0.44, 1, 62],
    { unit: 'date', plural: 'dates', sizes: { Small: 8, Medium: 12, Large: 22 } }),
  f('spinach', 'Spinach (Raw / Blanched)', 'Palak', 'Fruits & Veg', 'India', 'IFCT India',
    [23, 2.9, 3.6, 0.4, 2.2, 0.4], [469, 28.1, 0, 0, 194, 99, 2.7, 79, 558, 0.53, 79, 49], P.bowl),
  f('broccoli', 'Broccoli (Steamed)', 'Hari Gobhi / Broccoli', 'Fruits & Veg', 'Global', 'USDA',
    [35, 2.4, 7.2, 0.4, 3.3, 1.4], [77, 64.9, 0, 0, 108, 40, 0.67, 21, 293, 0.45, 41, 67], P.bowl),
  f('cauliflower', 'Cauliflower', 'Phool Gobhi', 'Fruits & Veg', 'India', 'IFCT India',
    [25, 1.9, 5.0, 0.3, 2.0, 1.9], [0, 48.2, 0, 0, 57, 22, 0.42, 15, 299, 0.27, 30, 44], P.bowl),
  f('cabbage', 'Green Cabbage', 'Patta Gobhi', 'Fruits & Veg', 'India', 'IFCT India',
    [25, 1.3, 5.8, 0.1, 2.5, 3.2], [5, 36.6, 0, 0, 43, 40, 0.47, 12, 170, 0.18, 18, 26], P.bowl),
  f('carrot', 'Red / Orange Carrot', 'Gajar', 'Fruits & Veg', 'India', 'IFCT India',
    [41, 0.9, 9.6, 0.2, 2.8, 4.7], [835, 5.9, 0, 0, 19, 33, 0.3, 12, 320, 0.24, 69, 35], P.fruit),
  f('tomato', 'Fresh Tomato', 'Tamatar', 'Fruits & Veg', 'India', 'IFCT India',
    [18, 0.9, 3.9, 0.2, 1.2, 2.6], [42, 13.7, 0, 0, 15, 10, 0.27, 11, 237, 0.17, 5, 24], P.fruit),
  f('onion', 'Red Onion', 'Pyaz / Kanda', 'Fruits & Veg', 'India', 'IFCT India',
    [40, 1.1, 9.3, 0.1, 1.7, 4.2], [0, 7.4, 0, 0, 19, 23, 0.21, 10, 146, 0.17, 4, 29], P.fruit),
  f('cucumber', 'Cucumber (Kheera)', 'Kheera / Kakdi', 'Fruits & Veg', 'India', 'IFCT India',
    [15, 0.7, 3.6, 0.1, 0.5, 1.7], [5, 2.8, 0, 0, 7, 16, 0.28, 13, 147, 0.2, 2, 24], P.fruit),
  f('bhindi', 'Okra / Ladyfinger (Raw)', 'Bhindi', 'Fruits & Veg', 'India', 'IFCT India',
    [33, 1.9, 7.5, 0.2, 3.2, 1.5], [36, 23.0, 0, 0, 60, 82, 0.62, 57, 299, 0.58, 7, 61], P.bowl),
  f('lauki', 'Bottle Gourd (Lauki)', 'Lauki / Dudhi', 'Fruits & Veg', 'India', 'IFCT India',
    [14, 0.6, 3.4, 0.02, 0.5, 1.2], [1, 10.1, 0, 0, 6, 26, 0.2, 11, 150, 0.7, 2, 13], P.bowl),
  f('capsicum', 'Green Bell Pepper', 'Shimla Mirch', 'Fruits & Veg', 'India', 'IFCT India',
    [20, 0.9, 4.6, 0.2, 1.7, 2.4], [18, 80.4, 0, 0, 10, 10, 0.34, 10, 175, 0.13, 3, 20], P.fruit),
  f('beetroot', 'Beetroot (Raw / Boiled)', 'Chukandar', 'Fruits & Veg', 'India', 'IFCT India',
    [43, 1.6, 9.6, 0.2, 2.8, 6.8], [2, 4.9, 0, 0, 109, 16, 0.8, 23, 325, 0.35, 78, 40], P.fruit),
  f('mushroom', 'White Button Mushrooms', 'Khumbi / Mushroom', 'Fruits & Veg', 'Global', 'USDA',
    [22, 3.1, 3.3, 0.3, 1.0, 2.0], [0, 2.1, 0.2, 0.04, 17, 3, 0.5, 9, 318, 0.52, 5, 86], P.bowl),
  f('avocado', 'Avocado (Butter Fruit)', 'Makhanphal / Avocado', 'Fruits & Veg', 'Global', 'USDA',
    [160, 2.0, 8.5, 14.7, 6.7, 0.7], [7, 10.0, 0, 0, 81, 12, 0.55, 29, 485, 0.64, 7, 52], P.fruit),

  // ==================== INDIAN MEALS & SNACKS ====================
  f('paneer-bhurji', 'Paneer Bhurji (Home-Style)', 'Paneer Bhurji', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [224, 13.8, 5.4, 16.5, 1.1, 2.4], [140, 6.5, 0.2, 0.6, 20, 340, 0.6, 22, 165, 1.8, 320, 240], P.bowl),
  f('palak-paneer', 'Palak Paneer (Home-Style)', 'Palak Paneer', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [162, 8.6, 5.8, 11.8, 2.1, 1.9], [285, 14.0, 0.1, 0.35, 92, 235, 1.9, 46, 310, 1.2, 310, 158], P.bowl),
  f('egg-bhurji', 'Masala Egg Bhurji', 'Anda Bhurji', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [168, 10.6, 3.8, 12.2, 0.7, 1.6], [125, 4.5, 1.6, 0.85, 36, 42, 1.1, 12, 148, 0.9, 340, 142], P.bowl),
  f('dal-khichdi', 'Moong Dal Khichdi', 'Dal Khichdi', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [126, 4.6, 21.8, 2.2, 2.4, 0.6], [18, 1.0, 0, 0, 38, 22, 1.1, 28, 162, 0.7, 250, 84], P.plate),
  f('curd-rice', 'South Indian Curd Rice', 'Thayir Sadam / Dahi Chawal', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [122, 3.3, 18.8, 3.6, 0.4, 2.4], [22, 1.2, 0.05, 0.18, 6, 68, 0.2, 13, 104, 0.5, 220, 68], P.plate),
  f('sambar', 'Vegetable Sambar', 'Sambar', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [72, 3.1, 10.6, 1.9, 2.6, 2.0], [54, 7.5, 0, 0, 28, 34, 1.2, 22, 195, 0.5, 340, 56], P.bowl),
  f('chicken-curry', 'Home-Style Chicken Curry', 'Tari Wala Murga', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [164, 18.2, 4.6, 8.1, 1.1, 1.8], [26, 4.0, 0.1, 0.25, 10, 22, 1.1, 24, 240, 1.3, 380, 165], P.bowl),
  f('chole-masala', 'Punjabi Chole Masala', 'Chole Sabzi', 'Indian Meals & Snacks', 'India', 'IFCT Avg',
    [148, 6.4, 20.2, 4.6, 5.4, 3.2], [24, 5.2, 0, 0, 96, 42, 2.2, 36, 245, 1.1, 360, 118], P.bowl),
  f('makhana', 'Roasted Makhana (Fox Nuts, Plain)', 'Phool Makhana', 'Indian Meals & Snacks', 'India', 'IFCT India',
    [347, 9.7, 76.9, 0.1, 14.5, 0.5], [0, 0, 0, 0, 18, 60, 1.4, 67, 500, 1.2, 5, 200], P.handful),
  f('boiled-corn', 'Sweet Corn Kernels (Boiled)', 'Ubla Bhutta', 'Indian Meals & Snacks', 'India', 'IFCT India',
    [96, 3.4, 21.0, 1.5, 2.4, 4.5], [13, 5.5, 0, 0, 23, 3, 0.45, 26, 218, 0.62, 1, 77], P.bowl),
  f('dark-chocolate', 'Dark Chocolate (70–85% Cocoa)', 'Dark Chocolate', 'Indian Meals & Snacks', 'Global', 'USDA',
    [598, 7.8, 45.9, 42.6, 10.9, 24.0], [2, 0, 0, 0.28, 12, 73, 11.9, 228, 715, 3.3, 20, 308], P.piece),
  f('jaggery', 'Natural Sugarcane Jaggery', 'Desi Gud', 'Indian Meals & Snacks', 'India', 'IFCT India',
    [383, 0.4, 95.0, 0.1, 0, 84.0], [0, 0, 0, 0, 0, 80, 11.0, 70, 1050, 0.2, 30, 40], P.tbsp),
  f('honey', 'Raw Honey', 'Shahad', 'Indian Meals & Snacks', 'India', 'IFCT India',
    [304, 0.3, 82.4, 0, 0.2, 82.1], [0, 0.5, 0, 0, 2, 6, 0.42, 2, 52, 0.22, 4, 4], P.tbsp)
];

// ==================== PROTEIN DENSITY ENGINE ====================
export function getProteinDensity(nu) {
  const kcal = Number(nu?.kcal) || 0;
  const protein = Number(nu?.protein) || 0;
  const carbs = Number(nu?.carbs) || 0;
  const fat = Number(nu?.fat) || 0;

  if (kcal <= 0) {
    return {
      per100Kcal: 0,
      tier: 'neutral',
      label: 'Zero-Cal',
      shortLabel: '0g P/100kcal'
    };
  }

  const per100Kcal = (protein / kcal) * 100;
  const shortLabel = `${per100Kcal.toFixed(1)}g P/100kcal`;

  if (per100Kcal >= 9.5) {
    return { per100Kcal, tier: 'high', label: 'High Protein', shortLabel };
  }
  if (per100Kcal >= 5.0) {
    return { per100Kcal, tier: 'moderate', label: 'Moderate Protein', shortLabel };
  }
  if (fat * 9 > carbs * 4) {
    return { per100Kcal, tier: 'fat', label: 'Fat-Dense', shortLabel };
  }
  return { per100Kcal, tier: 'carb', label: 'Carb-Dominant', shortLabel };
}

// ==================== CUSTOM USER DATABASE FOODS & INLINE RENAME ====================
export function loadCustomDbFoods() {
  const seen = new Set();
  const merged = [];

  for (const key of [CUSTOM_DB_FOODS_KEY, LEGACY_CUSTOM_DB_FOODS_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) continue;
      for (const item of parsed) {
        if (!item?.id || seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    } catch {
      // ignore malformed storage
    }
  }
  return merged;
}

export function getAllLocalFoods() {
  return [...loadCustomDbFoods(), ...LOCAL_FOODS];
}

export function validateAndSaveCustomDbFood(input) {
  const name = String(input.name || '').trim();
  const localName = String(input.localName || '').trim();
  const category = String(input.category || '').trim();
  const unitName = String(input.unitName || 'serving').trim().toLowerCase() || 'serving';
  const mediumGrams = Number(input.mediumGrams);

  const kcal = Number(input.kcal);
  const protein = Number(input.protein);
  const carbs = Number(input.carbs);
  const fat = Number(input.fat);
  const fiber = Number(input.fiber);
  const sugar = input.sugar === '' || input.sugar === undefined ? 0 : Number(input.sugar);

  if (name.length < 2) {
    return { ok: false, error: 'Enter a proper food or ingredient name (at least 2 characters).' };
  }
  if (!FOOD_DB_CATEGORIES.includes(category)) {
    return { ok: false, error: 'Choose a valid food category.' };
  }

  const requiredMacros = [
    ['Calories (kcal)', input.kcal, kcal],
    ['Protein (g)', input.protein, protein],
    ['Carbs (g)', input.carbs, carbs],
    ['Fat (g)', input.fat, fat],
    ['Fiber (g)', input.fiber, fiber]
  ];
  for (const [label, rawVal, numVal] of requiredMacros) {
    if (rawVal === '' || rawVal === null || rawVal === undefined || !Number.isFinite(numVal)) {
      return { ok: false, error: `${label} per 100g is required to add to the database.` };
    }
    if (numVal < 0) {
      return { ok: false, error: `${label} cannot be negative.` };
    }
  }

  if (!Number.isFinite(sugar) || sugar < 0) {
    return { ok: false, error: 'Sugar (g) must be 0 or greater.' };
  }

  if (kcal > 920) {
    return { ok: false, error: 'Calories per 100g cannot exceed 920 kcal (pure fat is ~900 kcal/100g).' };
  }
  if (protein + carbs + fat > 103) {
    return {
      ok: false,
      error: `Protein + Carbs + Fat (${(protein + carbs + fat).toFixed(1)}g) cannot exceed 100g in a 100g food.`
    };
  }
  if (fiber > carbs + 0.5) {
    return {
      ok: false,
      error: `Fiber (${fiber}g) cannot exceed total Carbs (${carbs}g).`
    };
  }
  if (sugar > carbs + 0.5) {
    return {
      ok: false,
      error: `Sugar (${sugar}g) cannot exceed total Carbs (${carbs}g).`
    };
  }

  const expectedKcal = protein * 4 + carbs * 4 + fat * 9;
  const minAllowed = Math.max(0, expectedKcal - Math.max(45, expectedKcal * 0.25));
  const maxAllowed = expectedKcal + Math.max(45, expectedKcal * 0.25);

  if (kcal < minAllowed || kcal > maxAllowed) {
    return {
      ok: false,
      error: `Calories (${kcal} kcal) do not match your macros (~${Math.round(expectedKcal)} kcal expected from 4P + 4C + 9F). Double-check the per-100g label.`
    };
  }

  const all = getAllLocalFoods();
  const duplicate = all.find((item) => item.name.toLowerCase() === name.toLowerCase());
  if (duplicate) {
    return { ok: false, error: `"${duplicate.name}" already exists in the food database.` };
  }

  const medG = Number.isFinite(mediumGrams) && mediumGrams >= 1 && mediumGrams <= 2000
    ? Math.round(mediumGrams)
    : 100;

  const per100g = {
    kcal: Number(kcal.toFixed(1)),
    protein: Number(protein.toFixed(1)),
    carbs: Number(carbs.toFixed(1)),
    fat: Number(fat.toFixed(1)),
    fiber: Number(fiber.toFixed(1)),
    sugar: Number(sugar.toFixed(1)),
    vitaminA: 0,
    vitaminC: 0,
    vitaminD: 0,
    vitaminB12: 0,
    folate: 0,
    calcium: Math.max(0, Number(input.calcium) || 0),
    iron: Math.max(0, Number(input.iron) || 0),
    magnesium: 0,
    potassium: Math.max(0, Number(input.potassium) || 0),
    zinc: 0,
    sodium: Math.max(0, Number(input.sodium) || 0),
    phosphorus: 0
  };

  const entry = {
    id: `custom-db-food-${Date.now()}`,
    name,
    localName: localName || name,
    category,
    origin: 'India',
    source: 'Custom DB',
    per100g,
    portion: {
      unit: unitName,
      plural: unitName.endsWith('s') ? unitName : `${unitName}s`,
      sizes: {
        Small: Math.max(1, Math.round(medG * 0.7)),
        Medium: medG,
        Large: Math.round(medG * 1.35)
      }
    }
  };

  const list = loadCustomDbFoods();
  list.unshift(entry);
  try {
    localStorage.setItem(CUSTOM_DB_FOODS_KEY, JSON.stringify(list));
  } catch {
    return { ok: false, error: 'Could not save to browser storage (quota full).' };
  }

  return { ok: true, food: entry };
}

export function renameCustomDbFood(idOrOldName, nextNameRaw) {
  const cleanName = String(nextNameRaw || '').trim().slice(0, 64);
  if (cleanName.length < 2) {
    return { ok: false, error: 'Name must be at least 2 characters.' };
  }

  const targetKey = String(idOrOldName || '').trim();
  const targetLower = targetKey.toLowerCase();
  let updatedFood = null;

  for (const storeKey of [CUSTOM_DB_FOODS_KEY, LEGACY_CUSTOM_DB_FOODS_KEY]) {
    try {
      const raw = localStorage.getItem(storeKey);
      if (!raw) continue;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) continue;

      let touched = false;
      for (const item of list) {
        if (!item) continue;
        if (item.id === targetKey || String(item.name || '').trim().toLowerCase() === targetLower) {
          item.name = cleanName;
          updatedFood = item;
          touched = true;
        }
      }
      if (touched) {
        localStorage.setItem(storeKey, JSON.stringify(list));
      }
    } catch {
      // ignore storage errors
    }
  }

  if (!updatedFood) {
    return { ok: false, error: 'Custom food not found.' };
  }

  window.dispatchEvent(new CustomEvent('swasthya:foods-updated', { detail: { food: updatedFood } }));
  return { ok: true, food: updatedFood };
}

export function renameSavedDish(idOrOldName, nextNameRaw) {
  const cleanName = String(nextNameRaw || '').trim().slice(0, 64);
  if (cleanName.length < 2) {
    return { ok: false, error: 'Dish name must be at least 2 characters.' };
  }

  const targetKey = String(idOrOldName || '').trim();
  const targetLower = targetKey.toLowerCase();

  try {
    const raw = localStorage.getItem(SAVED_DISHES_KEY);
    if (!raw) return { ok: false, error: 'Saved dish not found.' };
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return { ok: false, error: 'Saved dish list is invalid.' };

    let updated = null;
    for (const item of list) {
      if (!item) continue;
      if (item.id === targetKey || String(item.name || '').trim().toLowerCase() === targetLower) {
        item.name = cleanName;
        updated = item;
      }
    }

    if (!updated) return { ok: false, error: 'Saved dish not found.' };
    localStorage.setItem(SAVED_DISHES_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('swasthya:foods-updated', { detail: { food: updated } }));
    return { ok: true, food: updated };
  } catch {
    return { ok: false, error: 'Could not rename saved dish.' };
  }
}

export function deleteCustomDbFood(id) {
  for (const storeKey of [CUSTOM_DB_FOODS_KEY, LEGACY_CUSTOM_DB_FOODS_KEY]) {
    try {
      const raw = localStorage.getItem(storeKey);
      if (!raw) continue;
      const list = JSON.parse(raw);
      if (!Array.isArray(list)) continue;
      localStorage.setItem(storeKey, JSON.stringify(list.filter((item) => item?.id !== id)));
    } catch {
      // ignore
    }
  }
}

// ==================== NUTRITION MATH & PORTION HELPERS ====================
export function getPortionConfig(food) {
  if (food?.portion?.sizes) return food.portion;
  const g = food?.defaultBatchGrams || 100;
  return {
    unit: 'serving',
    plural: 'servings',
    sizes: {
      Small: Math.max(10, Math.round(g * 0.7)),
      Medium: g,
      Large: Math.round(g * 1.35)
    }
  };
}

export function scaleNutrients(per100g, grams) {
  const factor = (Number(grams) || 0) / 100;
  const out = {};
  for (const key of Object.keys(DAILY_VALUES)) {
    out[key] = (Number(per100g?.[key]) || 0) * factor;
  }
  return out;
}

export function sumNutrients(items) {
  const totals = {};
  for (const key of Object.keys(DAILY_VALUES)) totals[key] = 0;

  for (const entry of items || []) {
    const scaled = scaleNutrients(entry.food?.per100g, entry.grams);
    for (const key of Object.keys(totals)) {
      totals[key] += scaled[key];
    }
  }
  return totals;
}

export function normalizeScannedItem(raw, idx = 0) {
  const grams = Math.max(1, Math.round(Number(raw.grams || raw.estimatedGrams || 100)));
  const name = String(raw.name || raw.item || `Scanned Item ${idx + 1}`).trim();

  const match = getAllLocalFoods().find(
    (lf) => lf.name.toLowerCase().includes(name.toLowerCase()) ||
            name.toLowerCase().includes(lf.name.split('(')[0].trim().toLowerCase())
  );

  const srcPer100 = raw.per100g || null;
  const scaleBack = 100 / grams;
  const per100g = {};

  for (const key of Object.keys(DAILY_VALUES)) {
    if (srcPer100 && Number.isFinite(Number(srcPer100[key]))) {
      per100g[key] = Number(srcPer100[key]);
    } else if (Number.isFinite(Number(raw[key]))) {
      per100g[key] = Number(raw[key]) * scaleBack;
    } else if (key === 'kcal' && Number.isFinite(Number(raw.calories))) {
      per100g[key] = Number(raw.calories) * scaleBack;
    } else if (match?.per100g?.[key]) {
      per100g[key] = match.per100g[key];
    } else {
      per100g[key] = 0;
    }
  }

  return {
    food: {
      id: `scan-${Date.now()}-${idx}`,
      name,
      localName: raw.notes || 'AI Detected',
      category: 'Global / Live API',
      origin: 'India',
      source: 'AI Scan',
      per100g
    },
    grams,
    estimatedCount: raw.estimatedCount || `${grams}g`
  };
}

// ==================== LIVE GLOBAL FOOD SEARCH (OPEN FOOD FACTS) ====================
export async function searchRemoteFoods(query, signal) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const url =
    `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}` +
    `&search_simple=1&action=process&json=1&page_size=14` +
    `&fields=code,product_name,brands,nutriments`;

  const res = await fetch(url, { signal });
  if (!res.ok) return [];
  const data = await res.json();
  const products = Array.isArray(data?.products) ? data.products : [];

  const mapped = [];
  for (const p of products) {
    const nm = String(p.product_name || '').trim();
    const nu = p.nutriments || {};
    const kcal = Number(nu['energy-kcal_100g'] ?? nu['energy-kcal'] ?? 0);
    if (!nm || !Number.isFinite(kcal) || kcal <= 0) continue;

    const brand = String(p.brands || '').split(',')[0].trim();
    mapped.push({
      id: `off-${p.code || Math.random().toString(36).slice(2, 8)}`,
      name: brand ? `${nm} (${brand})` : nm,
      localName: brand || 'Global Packaged / Whole Food',
      category: 'Global / Live API',
      origin: 'Global',
      source: 'Open Food Facts',
      per100g: {
        kcal,
        protein: Number(nu.proteins_100g) || 0,
        carbs: Number(nu.carbohydrates_100g) || 0,
        fat: Number(nu.fat_100g) || 0,
        fiber: Number(nu.fiber_100g) || 0,
        sugar: Number(nu.sugars_100g) || 0,
        vitaminA: (Number(nu['vitamin-a_100g']) || 0) * 1e6,
        vitaminC: (Number(nu['vitamin-c_100g']) || 0) * 1000,
        vitaminD: (Number(nu['vitamin-d_100g']) || 0) * 1e6,
        vitaminB12: (Number(nu['vitamin-b12_100g']) || 0) * 1e6,
        folate: (Number(nu['vitamin-b9_100g']) || 0) * 1e6,
        calcium: (Number(nu.calcium_100g) || 0) * 1000,
        iron: (Number(nu.iron_100g) || 0) * 1000,
        magnesium: (Number(nu.magnesium_100g) || 0) * 1000,
        potassium: (Number(nu.potassium_100g) || 0) * 1000,
        zinc: (Number(nu.zinc_100g) || 0) * 1000,
        sodium: (Number(nu.sodium_100g) || 0) * 1000,
        phosphorus: (Number(nu.phosphorus_100g) || 0) * 1000
      }
    });
  }

  return mapped;
}