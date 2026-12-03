const fs = require('fs');

const content = fs.readFileSync('rkumar.csv', 'utf8');

function parseCSV(text) {
  const lines = [];
  let row = [];
  let inQuotes = false;
  let currentToken = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentToken += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentToken.trim());
      currentToken = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      row.push(currentToken.trim());
      currentToken = '';
      if (row.some(field => field.length > 0)) {
        lines.push(row);
      }
      row = [];
    } else {
      currentToken += char;
    }
  }
  if (currentToken.length > 0 || row.length > 0) {
    row.push(currentToken.trim());
    lines.push(row);
  }
  return lines;
}

const COLOR_CODE_MAP = {
  '001': 'Shiny Black',
  '002': 'Matte Black',
  '003': 'Matte Black',
  '005': 'Black',
  '014': 'Shiny Light Ruthenium / Silver',
  '016': 'Shiny Palladium / Silver',
  '020': 'Grey Crystal',
  '026': 'White / Silver',
  '028': 'Shiny Rose Gold',
  '030': 'Shiny Pale Gold',
  '050': 'Brown Horn',
  '052': 'Dark Havana',
  '053': 'Blonde Havana',
  '056': 'Havana',
  '057': 'Military Green',
  '063': 'Natural Horn Brown',
  '066': 'Shiny Burgundy Red',
  '075': 'Violet',
  '090': 'Blue',
  '093': 'Green',
  '01A': 'Shiny Black / Smoke Grey',
  '01B': 'Shiny Black / Gradient Smoke',
  '01C': 'Shiny Black / Green',
  '01D': 'Shiny Black / Polarized Grey',
  '01E': 'Shiny Black / Brown',
  '01F': 'Shiny Black / Gradient Brown',
  '01J': 'Shiny Black / Roviex',
  '01N': 'Shiny Black / Green',
  '01V': 'Shiny Black / Blue',
  '01Y': 'Shiny Black / Purple',
  '05A': 'Black / Dark Grey',
  '13Y': 'Shiny Endura Gold',
  '16B': 'Palladium / Grey',
  '16W': 'Palladium / Blue',
  '20A': 'Grey Crystal / Smoke',
  '20N': 'Crystal Grey / Green',
  '28P': 'Rose Gold / Green',
  '28T': 'Rose Gold / Pink',
  '28Y': 'Rose Gold / Blue',
  '28Z': 'Rose Gold / Brown',
  '30E': 'Shiny Gold / Yellow',
  '30F': 'Shiny Gold / Brown',
  '30N': 'Shiny Gold / Green',
  '39Y': 'Off White / Purple',
  '50A': 'Dark Havana / Grey',
  '52A': 'Dark Havana / Smoke Grey',
  '52E': 'Dark Havana / Yellow',
  '52J': 'Dark Havana / Brown',
  '52K': 'Dark Havana / Gradient Grey',
  '52N': 'Dark Havana / Green',
  '52R': 'Dark Havana / Polarized Green',
  '52V': 'Dark Havana / Blue',
  '53E': 'Blonde Havana / Brown',
  '55E': 'Havana / Brown',
  '56E': 'Dark Havana / Yellow',
  '63E': 'Real Horn / Yellow',
  '64E': 'Real Horn / Brown',
  '81F': 'Shiny Deep Brown',
  '93E': 'Green Havana / Brown',
  '93P': 'Green Havana'
};

function normalizeColorName(variant, altColor, colorCode) {
  let name = (variant || '').trim();
  if (!name || name.toLowerCase() === 'not available') {
    if (colorCode && COLOR_CODE_MAP[colorCode]) {
      name = COLOR_CODE_MAP[colorCode];
    } else if (altColor && altColor.trim()) {
      name = altColor.trim();
    } else {
      name = 'Classic ' + (colorCode || '');
    }
  }

  // Normalize spelling & formatting
  if (/^da\s*\/\s*tor$/i.test(name)) name = 'Dark Havana';
  if (/^black$/i.test(name)) name = 'Black';
  if (/^grey$/i.test(name)) name = 'Grey';
  if (/^blue$/i.test(name)) name = 'Blue';
  if (/^green$/i.test(name)) name = 'Green';
  if (/^brown$/i.test(name)) name = 'Brown';
  if (/^yellow$/i.test(name)) name = 'Yellow';
  if (/^gold$/i.test(name)) name = 'Gold';
  if (/^silver$/i.test(name)) name = 'Silver';
  if (/^white$/i.test(name)) name = 'White';
  if (/^red$/i.test(name)) name = 'Red';
  if (/^purple$/i.test(name)) name = 'Purple';
  if (/^havana tortoise$/i.test(name)) name = 'Havana Tortoise';
  if (/^havana$/i.test(name)) name = 'Havana';

  return name.trim();
}

function extractModelInfo(title) {
  // Typical title: "TOM FORD TF6047B 052 54 FRAME"
  // "TOM FORD TF1121 LORNA 05A SUNGLASSES"
  // "TOM FORD TF6070B CLIP-ON ICON COLLECTION 052 53 FRAME"
  // "TOM FORD TF1332 ARISTOTELE 02 20N 148 SUNGLASSES"
  // "TOM FORD TF1047 PPRIVATE COLLECTION REAL HORN 63E 54 SUNGLASSES"
  
  let t = title.replace(/^TOM\s+FORD\s+/i, '').trim();
  
  // Extract frame or sunglasses type
  let productType = 'Eyewear';
  if (/SUNGLASSES/i.test(t)) {
    productType = 'Sunglasses';
  } else if (/CLIP-ON/i.test(t)) {
    productType = 'Clip-On Frame';
  } else if (/FRAME/i.test(t)) {
    productType = 'Optical Frame';
  }

  // Extract model code prefix (e.g. TF5516B, TF1121, TI5015B, TF6070B, etc.)
  const modelCodeMatch = t.match(/^([A-Z]{2}[0-9]+[A-Z0-9]*)/i);
  const baseModel = modelCodeMatch ? modelCodeMatch[1].toUpperCase() : 'TF-LUXURY';

  // Extract color code (usually 3 characters like 001, 052, 01A, 28T, 52N, etc.)
  const colorCodeMatch = t.match(/\b([0-9]{3}|[0-9]{2}[A-Z]|[0-9]{1}[A-Z]{2})\b/);
  const colorCode = colorCodeMatch ? colorCodeMatch[1].toUpperCase() : '';

  // Extract eye/bridge/temple sizing if available (e.g. 48, 52, 54, 56, 142, 148)
  const sizeMatch = t.match(/\b([4-6][0-9]|1[3-4][0-9])\b/g);
  let eyeSize = '';
  if (sizeMatch && sizeMatch.length > 0) {
    eyeSize = sizeMatch[sizeMatch.length - 1]; // usually the last number is size mm
  }

  // Extract model family name (e.g. LORNA, FAUSTO, RICKIE, ECO, ICON COLLECTION, CLIP-ON, etc.)
  let family = baseModel;
  const nameParts = t.replace(baseModel, '').replace(/SUNGLASSES|FRAME/gi, '').trim();
  // Filter out pure numbers and color codes
  const subNames = nameParts.split(/\s+/).filter(p => !/^[0-9]+$/.test(p) && p !== colorCode && p.length > 1);
  if (subNames.length > 0) {
    family = `${baseModel} ${subNames.join(' ')}`.trim();
  }

  return {
    baseModel,
    colorCode,
    eyeSize,
    family,
    productType
  };
}

const parsed = parseCSV(content);
const groups = {};

for (let i = 1; i < parsed.length; i++) {
  const r = parsed[i];
  const info = extractModelInfo(r[3]);
  const color = normalizeColorName(r[7], r[9], info.colorCode);
  
  // Group key: the base model or family (e.g. TF6047B, TF1333, TF1332 ARISTOTELE 02, etc.)
  // Let's see what happens if we group by info.baseModel
  if (!groups[info.baseModel]) {
    groups[info.baseModel] = {
      model: info.baseModel,
      family: info.family,
      type: info.productType,
      variants: []
    };
  }
  groups[info.baseModel].variants.push({
    row: i,
    title: r[3],
    colorCode: info.colorCode,
    color: color,
    stock: r[4],
    price: r[8],
    img1: r[1],
    img2: r[2]
  });
}

console.log('Total unique base models:', Object.keys(groups).length);
const multiVariant = Object.values(groups).filter(g => g.variants.length > 1);
console.log('Models with multiple variants:', multiVariant.length);
multiVariant.slice(0, 10).forEach(g => {
  console.log(`\nModel ${g.model} (${g.variants.length} variants):`);
  g.variants.forEach(v => console.log(`   - [${v.color}] code=${v.colorCode} stock=${v.stock} price=${v.price}`));
});




