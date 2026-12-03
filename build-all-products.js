const fs = require('fs');

const content = fs.readFileSync('india (1).csv rayban.csv', 'utf8');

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

function extractModelCode(url) {
  if (!url) return '';
  const match = url.match(/\/0?(r[bwjx][0-9a-z]+)/i);
  if (match && match[1]) {
    return match[1].toUpperCase();
  }
  return '';
}

function getPreciseCategory(title, modelCode) {
  const t = title.toUpperCase();
  const m = (modelCode || '').toUpperCase();

  // Smart / Meta: strict check for Meta, Headliner, Skyler, or RW model prefix
  if (/\bMETA\b/.test(t) || /\bHEADLINER\b/.test(t) || /\bSKYLER\b/.test(t) || m.startsWith('RW')) {
    return 'Ray-Ban | Meta';
  }

  // Ferrari Collection
  if (t.includes('FERRARI') || t.includes('LECLERC') || t.includes('SCUDERIA')) {
    return 'Scuderia Ferrari';
  }

  // Titanium Collection
  if (t.includes('TITANIUM')) {
    return 'Titanium';
  }

  // Reverse Concave Lens Collection
  if (t.includes('REVERSE') || m.startsWith('RBR')) {
    return 'Reverse Collection';
  }

  // Aviator Family (Strictly Aviator)
  if (t.includes('AVIATOR')) {
    return 'Aviator';
  }

  // Wayfarer Family (Wayfarer, Mega Wayfarer, Wayfarer Ease, New Wayfarer)
  if (t.includes('WAYFARER')) {
    return 'Wayfarer';
  }

  // Clubmaster Family
  if (t.includes('CLUBMASTER') || t.includes('CLUBROUND')) {
    return 'Clubmaster';
  }

  // Optical Frames
  if (t.includes('OPTIC') || t.includes('FRAME') || m.startsWith('RX') || t.includes('CLEAR LENS')) {
    return 'Optical Frames';
  }

  // Geometric & Round
  if (t.includes('ROUND') || t.includes('HEXAGONAL') || t.includes('OCTAGON') || t.includes('OVAL')) {
    return 'Round & Geometric';
  }

  // Classic Icons (Justin, Erika, Balorama, Caravan, Chris, etc.)
  if (t.includes('JUSTIN') || t.includes('ERIKA') || t.includes('BALORAMA') || t.includes('CARAVAN') || 
      t.includes('CHRIS') || t.includes('STATE STREET') || t.includes('OUTDOORSMAN') || t.includes('SHOOTER') ||
      t.includes('FRANK') || t.includes('JACK') || t.includes('ELLIOT') || t.includes('BILL') ||
      t.includes('TERU') || t.includes('EMY') || t.includes('YEVI') || t.includes('BAIN BRIDGE') ||
      t.includes('DRIFTER') || t.includes('CARLOS') || t.includes('KILIANE') || t.includes('CORRIGAN') ||
      t.includes('WARREN') || t.includes('ZURI') || t.includes('ZAYA') || t.includes('LUKAS') || t.includes('JORGE')) {
    return 'Iconic Heritage';
  }

  // Material specific sunglasses
  if (t.includes('PEEK')) return 'PEEK Lightweight';
  if (t.includes('ACETATE')) return 'Acetate Classics';
  if (t.includes('METAL') || t.includes('STEEL')) return 'Metal Classics';
  if (t.includes('PROPIONATE') || t.includes('INJECTED')) return 'Injected Performance';

  return 'Haute Sunglasses';
}

function generateLuxuryDescription(title, category, price) {
  const t = title.toUpperCase();
  if (category === 'Ray-Ban | Meta') {
    return 'Next-generation smart eyewear seamlessly merging Ray-Ban heritage styling with ultra-wide 12 MP camera optics, open-ear spatial audio, and conversational voice intelligence.';
  }
  if (category === 'Scuderia Ferrari') {
    return 'Forged in bespoke collaboration with Scuderia Ferrari, featuring aerodynamic lightweight titanium hinges, Rosso Corsa racing accents, and race-grade optical clarity.';
  }
  if (category === 'Titanium') {
    return 'Precision-milled from ultra-pure Japanese aerospace titanium. Featherweight featherlight resilience paired with hypoallergenic skin-comfort and anti-reflective mineral glass.';
  }
  if (category === 'Reverse Collection') {
    return 'Groundbreaking concave lens engineering designed to fit the natural contours of the cheekbone, delivering sharp high-definition perspective and avant-garde modern luxury.';
  }
  if (category === 'Aviator') {
    return 'The timeless aviation legend established in 1937 for fighter pilots. Engineered with lightweight tubular metal rims, tear-drop ocular balance, and 100% UV mineral glass.';
  }
  if (category === 'Wayfarer') {
    return 'The definitive statement of rock royalty and cinematic elegance. Sculpted by hand from premium cellulose acetate with high-gloss mirror polish and signature silver rivets.';
  }
  if (category === 'Clubmaster') {
    return 'Retro-intellectual sophistication celebrating mid-century browline design. Hand-finished acetate tops with etched gold-tone metal rims and crystal-tint optics.';
  }
  if (category === 'Optical Frames') {
    return 'Refined architectural prescription eyewear with featherweight spring-hinge flexibility, sculpted keyhole bridges, and ergonomic contouring for all-day comfort.';
  }
  if (category === 'Round & Geometric') {
    return 'Bohemian intellectual geometry sculpted in pure lightweight wireframe with thin tubular temples and premium crystal lenses providing unmatched optical depth.';
  }
  return 'Artisanal Italian eyewear handcrafted with premium UV-shielding mineral crystal lenses, sculpted ergonomic temples, and Ray-Ban signature luxury pedigree.';
}

function getFrameSpecs(title, category, price, modelCode) {
  let material = 'Premium Handcrafted Italian Acetate';
  let lensTech = 'Polarized Mineral Glass with Anti-Reflective Back-Coating';
  let sizing = '54-18-145 mm (Standard Fit)';
  let weight = '32 grams';
  let shape = 'Square / Geometric';

  const t = title.toUpperCase();
  if (t.includes('METAL') || t.includes('STEEL') || category === 'Aviator') {
    material = 'Monel & Hypoallergenic Stainless Steel Alloys';
    shape = 'Teardrop Pilot Aviator';
    sizing = '58-14-140 mm (Large Fit)';
    weight = '28 grams';
  } else if (category === 'Titanium') {
    material = 'Aerospace-Grade Japanese Beta Titanium';
    weight = '18 grams (Ultra-Lightweight)';
    sizing = '55-16-140 mm';
  } else if (category === 'Ray-Ban | Meta') {
    material = 'Proprietary High-Impact Bio-Nylon with Integrated Electronics';
    lensTech = 'Transitions / High-Contrast Audio-Visual Polarized Lenses';
    sizing = '50-22-150 mm';
    weight = '49 grams (Smart Hardware Included)';
  } else if (category === 'Reverse Collection') {
    lensTech = 'Patented Concave Bio-Nylon Inverted Lenses';
    sizing = '53-20-145 mm';
  } else if (t.includes('ROUND') || t.includes('HEXAGONAL') || t.includes('OVAL')) {
    shape = 'Round / Hexagonal Wireframe';
    material = 'Fine Gauge Tubular Metal';
    sizing = '51-21-145 mm';
    weight = '24 grams';
  }

  return {
    modelCode: modelCode || 'RB-LUXURY',
    material: material,
    lensTech: lensTech,
    sizing: sizing,
    weight: weight,
    shape: shape,
    uvProtection: '100% UVA/UVB Protection (UV400)',
    origin: 'Handcrafted in Belluno, Italy',
    warranty: '2-Year Global Manufacturer Guarantee'
  };
}

const parsed = parseCSV(content);
const regularProducts = [];
const aiGlassesProducts = [];
const seenRayBanKeys = new Set();
let validCount = 0;

function toHighResUrl(url) {
  if (!url) return '';
  // Strip Magento cache hash resize directory to fetch uncompressed original master image
  let highRes = url.replace(/\/cache\/[a-f0-9]+\//i, '/');
  // Strip any query restrictions
  highRes = highRes.replace(/([?&])(width|height|size|thumb|w|h)=\d+/gi, '');
  return highRes;
}

for (let i = 1; i < parsed.length; i++) {
  const row = parsed[i];
  if (!row || row.length < 5) continue;
  
  const mainImg = row[0].trim();
  const hoverImg = row[1].trim();
  const rawTitle = row[3].trim();
  const rawPrice = row[4].trim();

  if (!rawTitle || !rawPrice || rawPrice.includes('#VALUE!') || !mainImg) continue;

  const numPrice = parseFloat(rawPrice.replace(/[^0-9.]/g, ''));
  if (isNaN(numPrice) || numPrice <= 0) continue;

  // Clean title: remove extra whitespace and unneeded artifacts
  let cleanTitle = rawTitle.replace(/\s+/g, ' ').trim();
  const modelCode = extractModelCode(mainImg);
  const category = getPreciseCategory(cleanTitle, modelCode);
  const description = generateLuxuryDescription(cleanTitle, category, numPrice);
  const specs = getFrameSpecs(cleanTitle, category, numPrice, modelCode);
  const formattedPrice = '₹' + Math.floor(numPrice).toLocaleString('en-IN');

  const hiResMain = toHighResUrl(mainImg);
  const hiResHover = toHighResUrl(hoverImg || mainImg);

  const dedupeKey = `${specs.modelCode}|${hiResMain}|${Math.floor(numPrice)}`;
  if (seenRayBanKeys.has(dedupeKey)) {
    validCount++;
    continue;
  }
  seenRayBanKeys.add(dedupeKey);

  const images = getRayBanAngles(hiResMain, hiResHover);
  const rawCols = {};
  images.forEach((img, idx) => {
    rawCols[`image ${idx + 1}`] = img;
  });

  const isMeta = category === 'Ray-Ban | Meta' || /\bmeta\b/i.test(cleanTitle) || /^rw\d/i.test(modelCode);

  validCount++;
  const entry = {
    id: validCount,
    title: cleanTitle,
    price: Math.floor(numPrice),
    formattedPrice: formattedPrice,
    mainImage: hiResMain,
    hoverImage: hiResHover,
    cachedMainImage: mainImg,
    cachedHoverImage: hoverImg || mainImg,
    images: images,
    allImages: images,
    rawColumns: rawCols,
    category: isMeta ? 'AI Glasses' : category,
    modelCode: specs.modelCode,
    description: description,
    specs: specs,
    brand: isMeta ? 'Ray-Ban | Meta' : 'Ray-Ban',
    brandSlug: isMeta ? 'ai-glasses' : 'rayban'
  };

  if (isMeta) {
    aiGlassesProducts.push(entry);
  } else {
    regularProducts.push(entry);
  }
}

function getRayBanAngles(mainUrl, hoverUrl) {
  const angles = [];
  const seen = new Set();
  function add(u) {
    if (!u) return;
    let clean = u.trim();
    clean = clean.replace(/\/cache\/[a-f0-9]+\//i, '/');
    clean = clean.replace(/([?&])(width|height|size|thumb|w|h)=\d+/gi, '');
    if (!seen.has(clean)) { seen.add(clean); angles.push(clean); }
  }
  add(mainUrl); add(hoverUrl);

  const src = (mainUrl && mainUrl.includes('shad')) ? mainUrl : (hoverUrl && hoverUrl.includes('shad') ? hoverUrl : null);
  if (src) {
    const m = src.match(/(.*shad__?)/i);
    if (m) {
      const base = m[1];
      add(base + 'qt.png'); add(base + 'fr.png'); add(base + 'bk.png'); add(base + 'cfr.png'); add(base + 'al2.png'); add(base + 'lt.png');
    }
  }

  const photoMatch = (mainUrl && mainUrl.match(/(.*)_([1-9])\.(png|jpg|jpeg)$/i)) || (hoverUrl && hoverUrl.match(/(.*)_([1-9])\.(png|jpg|jpeg)$/i));
  if (photoMatch) {
    const base = photoMatch[1] + '_'; const ext = '.' + photoMatch[3];
    for (let i = 1; i <= 6; i++) add(base + i + ext);
  }

  const numMatch = (mainUrl && (mainUrl.match(/(.*\/[0-9]+)_([0-9]{3})\.(jpg|png)/i) || mainUrl.match(/(.*_[0-9]+)_([0-9]{3})\.(jpg|png)/i))) ||
                   (hoverUrl && (hoverUrl.match(/(.*\/[0-9]+)_([0-9]{3})\.(jpg|png)/i) || hoverUrl.match(/(.*_[0-9]+)_([0-9]{3})\.(jpg|png)/i)));
  if (numMatch) {
    const base = numMatch[1] + '_'; const ext = '.' + numMatch[3];
    for (let i = 1; i <= 6; i++) add(base + String(i).padStart(3, '0') + ext);
  }

  const codeAMatch = (mainUrl && mainUrl.match(/(.*_)([0-9]{3})a([^.]*)\.(png|jpg)/i)) || (hoverUrl && hoverUrl.match(/(.*_)([0-9]{3})a([^.]*)\.(png|jpg)/i));
  if (codeAMatch) {
    const base = codeAMatch[1]; const mod = codeAMatch[3]; const ext = '.' + codeAMatch[4];
    add(base + '000a' + mod + ext); add(base + '030a' + mod + ext); add(base + '060a' + mod + ext); add(base + '090a' + mod + ext);
  }

  if (mainUrl && mainUrl.includes('qt')) {
    add(mainUrl.replace('qt', 'bk')); add(mainUrl.replace('qt', 'cfr'));
  }

  return angles;
}

console.log(`Parsed and validated ${regularProducts.length} regular Ray-Ban products and ${aiGlassesProducts.length} Ray-Ban Meta AI Glasses out of ${parsed.length - 1} rows.`);

// Write JSON formats
fs.writeFileSync('rayban-products.json', JSON.stringify(regularProducts, null, 2), 'utf8');
fs.writeFileSync('ai-glasses-products.json', JSON.stringify(aiGlassesProducts, null, 2), 'utf8');

// Write JS format (works in browser and node)
const jsContent = `(function(root) {
  var products = ${JSON.stringify(regularProducts, null, 2)};
  if (typeof window !== 'undefined') {
    window.RAYBAN_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(this);`;
fs.writeFileSync('rayban-data.js', jsContent, 'utf8');

const aiJsContent = `(function(root) {
  var products = ${JSON.stringify(aiGlassesProducts, null, 2)};
  if (typeof window !== 'undefined') {
    window.AI_GLASSES_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(this);`;
fs.writeFileSync('ai-glasses-data.js', aiJsContent, 'utf8');
console.log('Saved to rayban-data.js, rayban-products.json, ai-glasses-data.js, and ai-glasses-products.json successfully.');
