/**
 * EYE CARE — GLB 3D Model Generation Pipeline
 * 
 * Generates true GLTF 2.0 Binary (.glb) files for every specific eyewear SKU/handle
 * in the catalog (such as Armani Exchange AX3140U, AX4160S, AX2060S, AX1075,
 * AX3137U, AX4162SU, AX2056S, AX3142U, RB3025, FT5516, etc.)
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Ensure models directory exists
const modelsDir = path.join(__dirname, 'models');
if (!fs.existsSync(modelsDir)) {
  fs.mkdirSync(modelsDir, { recursive: true });
}

// Setup Three.js and GLTFExporter in Node.js environment
class MockFileReader {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buf => {
      this.result = buf;
      if (this.onloadend) this.onloadend();
    });
  }
}

const ctx = {
  console,
  setTimeout,
  clearTimeout,
  ArrayBuffer,
  Uint8Array,
  DataView,
  Float32Array,
  Uint32Array,
  Uint16Array,
  Blob: globalThis.Blob,
  FileReader: MockFileReader
};
ctx.window = ctx;
ctx.self = ctx;

vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'lib/three.min.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'lib/GLTFExporter.js'), 'utf8'), ctx);

const THREE = ctx.THREE;
const exporter = new THREE.GLTFExporter();

console.log('Three.js r' + THREE.REVISION + ' & GLTFExporter loaded in Node environment.');

// Silhouette Builders
function createRectangularProfile(w, h, r, wall, browArch) {
  var halfW = w / 2;
  var halfH = h / 2;
  var outer = new THREE.Shape();
  outer.moveTo(-halfW + r, -halfH);
  outer.lineTo(halfW - r, -halfH);
  outer.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  outer.lineTo(halfW, halfH - r);
  outer.quadraticCurveTo(halfW, halfH, halfW - r, halfH + browArch);
  outer.lineTo(-halfW + r, halfH + browArch);
  outer.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  outer.lineTo(-halfW, -halfH + r);
  outer.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);

  var iw = halfW - wall;
  var ih = halfH - wall;
  var ir = Math.max(0.08, r - wall * 0.5);
  var inner = new THREE.Path();
  inner.moveTo(-iw + ir, -ih);
  inner.lineTo(iw - ir, -ih);
  inner.quadraticCurveTo(iw, -ih, iw, -ih + ir);
  inner.lineTo(iw, ih - ir);
  inner.quadraticCurveTo(iw, ih, iw - ir, ih);
  inner.lineTo(-iw + ir, ih);
  inner.quadraticCurveTo(-iw, ih, -iw, ih - ir);
  inner.lineTo(-iw, -ih + ir);
  inner.quadraticCurveTo(-iw, -ih, -iw + ir, -ih);

  return { outer, inner, lensShape: new THREE.Shape(inner.getPoints()), width: w, height: h, wall };
}

function createAviatorProfile(w, h, wall) {
  var halfW = w / 2;
  var halfH = h / 2;
  var outer = new THREE.Shape();
  outer.moveTo(-halfW * 0.8, halfH * 0.8);
  outer.bezierCurveTo(-halfW * 0.3, halfH * 0.95, halfW * 0.4, halfH * 0.92, halfW * 0.9, halfH * 0.7);
  outer.bezierCurveTo(halfW * 1.05, halfH * 0.4, halfW * 1.02, -halfH * 0.3, halfW * 0.65, -halfH * 0.85);
  outer.bezierCurveTo(halfW * 0.35, -halfH * 1.05, -halfW * 0.25, -halfH * 1.02, -halfW * 0.7, -halfH * 0.65);
  outer.bezierCurveTo(-halfW * 1.02, -halfH * 0.3, -halfW * 1.05, halfH * 0.4, -halfW * 0.8, halfH * 0.8);

  var inner = new THREE.Path();
  var s = 0.92;
  inner.moveTo(-halfW * 0.8 * s, halfH * 0.8 * s);
  inner.bezierCurveTo(-halfW * 0.3 * s, halfH * 0.95 * s, halfW * 0.4 * s, halfH * 0.92 * s, halfW * 0.9 * s, halfH * 0.7 * s);
  inner.bezierCurveTo(halfW * 1.05 * s, halfH * 0.4 * s, halfW * 1.02 * s, -halfH * 0.3 * s, halfW * 0.65 * s, -halfH * 0.85 * s);
  inner.bezierCurveTo(halfW * 0.35 * s, -halfH * 1.05 * s, -halfW * 0.25 * s, -halfH * 1.02 * s, -halfW * 0.7 * s, -halfH * 0.65 * s);
  inner.bezierCurveTo(-halfW * 1.02 * s, -halfH * 0.3 * s, -halfW * 1.05 * s, halfH * 0.4 * s, -halfW * 0.8 * s, halfH * 0.8 * s);

  return { outer, inner, lensShape: new THREE.Shape(inner.getPoints()), width: w, height: h, wall };
}

function createHexagonalProfile(w, h, wall) {
  var pts = [
    new THREE.Vector2(-w * 0.45, h * 0.38),
    new THREE.Vector2(0, h * 0.52),
    new THREE.Vector2(w * 0.45, h * 0.38),
    new THREE.Vector2(w * 0.50, -h * 0.28),
    new THREE.Vector2(0, -h * 0.52),
    new THREE.Vector2(-w * 0.50, -h * 0.28)
  ];
  var outer = new THREE.Shape();
  outer.moveTo(pts[0].x, pts[0].y);
  for (var i = 1; i < pts.length; i++) outer.lineTo(pts[i].x, pts[i].y);
  outer.closePath();

  var inner = new THREE.Path();
  var s = 0.88;
  inner.moveTo(pts[0].x * s, pts[0].y * s);
  for (var j = 1; j < pts.length; j++) inner.lineTo(pts[j].x * s, pts[j].y * s);
  inner.closePath();

  return { outer, inner, lensShape: new THREE.Shape(inner.getPoints()), width: w, height: h, wall };
}

function createCatEyeProfile(w, h, wall) {
  var halfW = w / 2;
  var halfH = h / 2;
  var outer = new THREE.Shape();
  outer.moveTo(-halfW * 0.6, -halfH * 0.85);
  outer.quadraticCurveTo(halfW * 0.3, -halfH * 0.95, halfW * 0.8, -halfH * 0.4);
  outer.bezierCurveTo(halfW * 1.15, halfH * 0.2, halfW * 1.25, halfH * 1.05, halfW * 0.85, halfH * 0.95);
  outer.quadraticCurveTo(0, halfH * 0.70, -halfW * 0.8, halfH * 0.60);
  outer.quadraticCurveTo(-halfW * 1.05, 0, -halfW * 0.6, -halfH * 0.85);

  var inner = new THREE.Path();
  var s = 0.86;
  inner.moveTo(-halfW * 0.6 * s, -halfH * 0.85 * s);
  inner.quadraticCurveTo(halfW * 0.3 * s, -halfH * 0.95 * s, halfW * 0.8 * s, -halfH * 0.4 * s);
  inner.bezierCurveTo(halfW * 1.15 * s, halfH * 0.2 * s, halfW * 1.20 * s, halfH * 1.00 * s, halfW * 0.85 * s, halfH * 0.95 * s);
  inner.quadraticCurveTo(0, halfH * 0.70 * s, -halfW * 0.8 * s, halfH * 0.60 * s);
  inner.quadraticCurveTo(-halfW * 1.05 * s, 0, -halfW * 0.6 * s, -halfH * 0.85 * s);

  return { outer, inner, lensShape: new THREE.Shape(inner.getPoints()), width: w, height: h, wall };
}

function createPantoProfile(w, h, wall) {
  var halfW = w / 2;
  var halfH = h / 2;
  var outer = new THREE.Shape();
  outer.moveTo(-halfW * 0.85, halfH * 0.7);
  outer.quadraticCurveTo(0, halfH * 0.95, halfW * 0.85, halfH * 0.7);
  outer.bezierCurveTo(halfW * 1.08, halfH * 0.4, halfW * 1.05, -halfH * 0.5, halfW * 0.5, -halfH * 0.9);
  outer.quadraticCurveTo(0, -halfH * 1.05, -halfW * 0.5, -halfH * 0.9);
  outer.bezierCurveTo(-halfW * 1.05, -halfH * 0.5, -halfW * 1.08, halfH * 0.4, -halfW * 0.85, halfH * 0.7);

  var inner = new THREE.Path();
  var s = 0.88;
  inner.moveTo(-halfW * 0.85 * s, halfH * 0.7 * s);
  inner.quadraticCurveTo(0, halfH * 0.95 * s, halfW * 0.85 * s, halfH * 0.7 * s);
  inner.bezierCurveTo(halfW * 1.08 * s, halfH * 0.4 * s, halfW * 1.05 * s, -halfH * 0.5 * s, halfW * 0.5 * s, -halfH * 0.9 * s);
  inner.quadraticCurveTo(0, -halfH * 1.05 * s, -halfW * 0.5 * s, -halfH * 0.9 * s);
  inner.bezierCurveTo(-halfW * 1.05 * s, -halfH * 0.5 * s, -halfW * 1.08 * s, halfH * 0.4 * s, -halfW * 0.85 * s, halfH * 0.7 * s);

  return { outer, inner, lensShape: new THREE.Shape(inner.getPoints()), width: w, height: h, wall };
}

function createSemiRimlessProfile(w, h, wall) {
  var halfW = w / 2;
  var halfH = h / 2;
  var lensShape = new THREE.Shape();
  var r = 0.16;
  lensShape.moveTo(-halfW + r, -halfH);
  lensShape.lineTo(halfW - r, -halfH);
  lensShape.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  lensShape.lineTo(halfW, halfH - r);
  lensShape.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
  lensShape.lineTo(-halfW + r, halfH);
  lensShape.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  lensShape.lineTo(-halfW, -halfH + r);
  lensShape.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);

  var browBar = new THREE.Shape();
  browBar.moveTo(-halfW - 0.05, halfH * 0.1);
  browBar.lineTo(-halfW - 0.05, halfH + 0.14);
  browBar.quadraticCurveTo(0, halfH + 0.20, halfW + 0.05, halfH + 0.14);
  browBar.lineTo(halfW + 0.05, halfH * 0.1);
  browBar.lineTo(halfW - 0.06, halfH * 0.1);
  browBar.quadraticCurveTo(0, halfH + 0.06, -halfW + 0.06, halfH * 0.1);
  browBar.closePath();

  return { outer: browBar, inner: null, lensShape, width: w, height: h, wall, isSemiRimless: true };
}

// Model Builder
function build3DModelMesh(product) {
  const model = new THREE.Group();
  const code = (product.modelCode || '').toUpperCase().trim();
  const title = (product.title || '').toUpperCase();
  const brand = (product.brand || '').toUpperCase();
  const isSunglass = (product.productType === 'Sunglasses') || (product.category === 'Sunglasses') || title.includes('SUNGLASS');
  const isMetal = code.includes('2060') || code.includes('2054') || code.includes('1075') || code.includes('1068') || code.includes('2056') || title.includes('TITANIUM') || title.includes('METAL');

  let contours;
  let isDoubleBridge = false;
  let isKeyhole = false;

  if (code.includes('3140') || title.includes('AX3140U')) {
    // Exact AX3140U Modern Rectangular Bio-Acetate Optical Frame (54mm)
    contours = createRectangularProfile(1.54, 1.08, 0.20, 0.15, 0.03);
  } else if (code.includes('4160') || title.includes('AX4160S')) {
    contours = createRectangularProfile(1.64, 1.16, 0.26, 0.20, 0.04);
  } else if (code.includes('2060') || title.includes('AX2060S') || code.includes('2054') || code.includes('3025')) {
    contours = createAviatorProfile(1.60, 1.34, 0.10);
    isDoubleBridge = true;
  } else if (code.includes('1075') || title.includes('AX1075') || code.includes('1068') || code.includes('1073')) {
    contours = createSemiRimlessProfile(1.54, 1.05, 0.12);
  } else if (code.includes('2056') || code.includes('2057')) {
    contours = createHexagonalProfile(1.50, 1.25, 0.14);
  } else if (code.includes('3142') || title.includes('AX3142U') || code.includes('1067')) {
    contours = createCatEyeProfile(1.56, 1.15, 0.16);
  } else if (code.includes('3137') || title.includes('AX3137U') || code.includes('3106')) {
    contours = createPantoProfile(1.42, 1.26, 0.16);
    isKeyhole = true;
  } else if (brand.includes('TOM FORD') || code.includes('FT')) {
    contours = createRectangularProfile(1.58, 1.15, 0.24, 0.22, 0.05);
    isKeyhole = true;
  } else if (isSunglass) {
    contours = createRectangularProfile(1.64, 1.16, 0.26, 0.20, 0.04);
  } else {
    contours = createRectangularProfile(1.52, 1.08, 0.20, 0.15, 0.03);
  }

  // Accurate Luxury Color & Material Mapping
  const isHavana = title.includes('8404') || title.includes('HAVANA') || title.includes('TORTOISE');
  const isBlack = title.includes('8078') || title.includes('8181') || title.includes('8001') || title.includes('8058') || title.includes('BLACK');
  const isChampagneGold = title.includes('6121') || title.includes('6020') || title.includes('GOLD');
  const isGunmetal = title.includes('6000') || title.includes('6003') || title.includes('6099') || title.includes('GUNMETAL');

  let frameColor = 0x111317; // Obsidian Black default
  let frameRoughness = 0.08;
  let frameMetalness = 0.12;

  if (isMetal) {
    frameColor = isChampagneGold ? 0xc89d4d : (isGunmetal ? 0x525866 : 0xd1d5db);
    frameRoughness = 0.14;
    frameMetalness = 0.94;
  } else if (isHavana) {
    frameColor = 0x301705; // Rich deep Havana Tortoise
    frameRoughness = 0.08;
    frameMetalness = 0.12;
  } else if (isBlack) {
    frameColor = 0x101216;
    frameRoughness = 0.07;
    frameMetalness = 0.10;
  }

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: frameRoughness,
    metalness: frameMetalness
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: isChampagneGold ? 0xc89d4d : (isMetal ? frameColor : 0xd4af37),
    roughness: 0.09,
    metalness: 0.96
  });

  // Authentic Optical / Sunglass Lens Material
  const lensMat = new THREE.MeshStandardMaterial({
    color: isSunglass ? 0x0f172a : 0xf1f5f9,
    roughness: 0.01,
    metalness: 0.08,
    opacity: isSunglass ? 0.90 : 0.20,
    transparent: true
  });

  const rimSpacing = contours.width * 0.54 + 0.38;

  // Build Sculpted Rims with Authentic 3D Bevel, Face Wrap & Pantoscopic Tilt
  if (!contours.isSemiRimless) {
    const rimShape = contours.outer;
    rimShape.holes = [contours.inner];
    const rimGeom = new THREE.ExtrudeGeometry(rimShape, {
      depth: isMetal ? 0.09 : 0.14,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.032,
      bevelThickness: 0.032
    });
    rimGeom.center();

    const leftRim = new THREE.Mesh(rimGeom, frameMat);
    leftRim.name = 'rim_left';
    leftRim.position.set(-rimSpacing, 0, 0);
    leftRim.rotation.y = 0.045; // Subtle face wrap
    leftRim.rotation.x = -0.06;  // Pantoscopic optical tilt
    model.add(leftRim);

    const rightRim = new THREE.Mesh(rimGeom.clone(), frameMat);
    rightRim.name = 'rim_right';
    rightRim.position.set(rimSpacing, 0, 0);
    rightRim.rotation.y = -0.045;
    rightRim.rotation.x = -0.06;
    rightRim.scale.set(-1, 1, 1);
    model.add(rightRim);
  } else {
    const browGeom = new THREE.ExtrudeGeometry(contours.outer, { depth: 0.10, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 });
    browGeom.center();
    const leftBrow = new THREE.Mesh(browGeom, goldMat);
    leftBrow.name = 'rim_left';
    leftBrow.position.set(-rimSpacing, contours.height * 0.38, 0);
    leftBrow.rotation.y = 0.045;
    leftBrow.rotation.x = -0.06;
    model.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeom.clone(), goldMat);
    rightBrow.name = 'rim_right';
    rightBrow.position.set(rimSpacing, contours.height * 0.38, 0);
    rightBrow.rotation.y = -0.045;
    rightBrow.rotation.x = -0.06;
    rightBrow.scale.set(-1, 1, 1);
    model.add(rightBrow);
  }

  // Build Curved Optical Lenses (Base-Curve Surface)
  function createCurvedLensGeometry(w, h) {
    const geom = new THREE.PlaneGeometry(w * 0.94, h * 0.92, 16, 16);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const normR2 = (x / (w * 0.5)) ** 2 + (y / (h * 0.5)) ** 2;
      pos.setZ(i, 0.055 * (1 - Math.min(1, normR2 * 0.72)));
    }
    geom.computeVertexNormals();
    return geom;
  }

  const lensWidth = contours.width - contours.wall * 2;
  const lensHeight = contours.height - contours.wall * 2;
  const leftLensGeom = createCurvedLensGeometry(lensWidth, lensHeight);
  const leftLens = new THREE.Mesh(leftLensGeom, lensMat);
  leftLens.name = 'lens_left';
  leftLens.position.set(-rimSpacing, 0, 0.035);
  leftLens.rotation.y = 0.045;
  leftLens.rotation.x = -0.06;
  model.add(leftLens);

  const rightLensGeom = createCurvedLensGeometry(lensWidth, lensHeight);
  const rightLens = new THREE.Mesh(rightLensGeom, lensMat);
  rightLens.name = 'lens_right';
  rightLens.position.set(rimSpacing, 0, 0.035);
  rightLens.rotation.y = -0.045;
  rightLens.rotation.x = -0.06;
  rightLens.scale.set(-1, 1, 1);
  model.add(rightLens);

  // Sculpted Saddle Bridge with Natural Arch
  const bridgeSpan = (rimSpacing - contours.width * 0.5) * 2 + 0.12;
  if (isDoubleBridge) {
    const lowerArch = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, bridgeSpan * 1.15, 16), goldMat);
    lowerArch.name = 'bridge_lower';
    lowerArch.rotation.z = Math.PI / 2;
    lowerArch.position.set(0, 0.12, 0.02);
    model.add(lowerArch);

    const upperBar = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, bridgeSpan * 1.55, 16), goldMat);
    upperBar.name = 'bridge_upper';
    upperBar.rotation.z = Math.PI / 2;
    upperBar.position.set(0, contours.height * 0.44, 0.02);
    model.add(upperBar);
  } else {
    const bridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-bridgeSpan * 0.52, 0.13, 0.0),
      new THREE.Vector3(-bridgeSpan * 0.22, 0.25, 0.05),
      new THREE.Vector3(0, 0.28, 0.07),
      new THREE.Vector3(bridgeSpan * 0.22, 0.25, 0.05),
      new THREE.Vector3(bridgeSpan * 0.52, 0.13, 0.0)
    ]);
    const bShape = new THREE.Shape();
    const bw = isMetal ? 0.045 : 0.065;
    const bh = isMetal ? 0.06 : 0.085;
    bShape.moveTo(-bw, -bh); bShape.lineTo(bw, -bh); bShape.lineTo(bw, bh); bShape.lineTo(-bw, bh); bShape.closePath();
    const bridgeGeom = new THREE.ExtrudeGeometry(bShape, { steps: 16, extrudePath: bridgeCurve, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015 });
    const saddle = new THREE.Mesh(bridgeGeom, isMetal ? goldMat : frameMat);
    saddle.name = 'bridge';
    model.add(saddle);
  }

  // Ergonomic Teardrop Nose Pads
  const padGeom = new THREE.BoxGeometry(0.065, 0.16, 0.035);
  const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88 });
  const leftPad = new THREE.Mesh(padGeom, padMat);
  leftPad.name = 'nosepad_left';
  leftPad.position.set(-bridgeSpan * 0.38, 0.06, -0.06);
  leftPad.rotation.z = -0.22;
  leftPad.rotation.y = 0.25;
  model.add(leftPad);

  const rightPad = new THREE.Mesh(padGeom.clone(), padMat);
  rightPad.name = 'nosepad_right';
  rightPad.position.set(bridgeSpan * 0.38, 0.06, -0.06);
  rightPad.rotation.z = 0.22;
  rightPad.rotation.y = -0.25;
  model.add(rightPad);

  // Temples Mount & Dual-Barrel Metal Hinges
  const templeMountX = rimSpacing + contours.width * 0.5 - 0.02;
  const hingeGeom = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 12);

  const leftHinge = new THREE.Mesh(hingeGeom, goldMat);
  leftHinge.name = 'hinge_left';
  leftHinge.position.set(-templeMountX, 0.24, -0.06);
  model.add(leftHinge);

  const rightHinge = new THREE.Mesh(hingeGeom.clone(), goldMat);
  rightHinge.name = 'hinge_right';
  rightHinge.position.set(templeMountX, 0.24, -0.06);
  model.add(rightHinge);

  // Anatomical Contoured Temple Arms (Sleek Taper & Ergonomic Ear Hook Tip)
  function createTempleArmGeometry(isLeft) {
    const sign = isLeft ? -1 : 1;
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -1.1),
      new THREE.Vector3(sign * 0.05, -0.02, -2.2),
      new THREE.Vector3(sign * 0.09, -0.18, -2.9),
      new THREE.Vector3(sign * 0.14, -0.50, -3.5)
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const s = new THREE.Shape();
    const tw = isMetal ? 0.035 : 0.048;
    const th = isMetal ? 0.075 : 0.105;
    s.moveTo(-tw, -th); s.lineTo(tw, -th); s.lineTo(tw, th); s.lineTo(-tw, th); s.closePath();
    return new THREE.ExtrudeGeometry(s, {
      steps: 24,
      extrudePath: curve,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: 0.012,
      bevelThickness: 0.012
    });
  }

  const leftStem = new THREE.Mesh(createTempleArmGeometry(true), frameMat);
  leftStem.name = 'temple_left';
  leftStem.position.set(-templeMountX, 0.24, -0.06);
  model.add(leftStem);

  const rightStem = new THREE.Mesh(createTempleArmGeometry(false), frameMat);
  rightStem.name = 'temple_right';
  rightStem.position.set(templeMountX, 0.24, -0.06);
  model.add(rightStem);

  // Armani Exchange Temple Laser-Etched Metal Logo Plaque
  if (brand.includes('ARMANI') || code.startsWith('AX')) {
    const plaqueGeom = new THREE.BoxGeometry(0.018, 0.068, 0.38);
    const leftPlaque = new THREE.Mesh(plaqueGeom, goldMat);
    leftPlaque.name = 'logo_left';
    leftPlaque.position.set(-templeMountX - 0.048, 0.24, -0.45);
    model.add(leftPlaque);

    const rightPlaque = new THREE.Mesh(plaqueGeom, goldMat);
    rightPlaque.name = 'logo_right';
    rightPlaque.position.set(templeMountX + 0.048, 0.24, -0.45);
    model.add(rightPlaque);
  }

  return model;
}

// Export a model to binary GLB
function exportToGlb(mesh, outputPath) {
  return new Promise((resolve, reject) => {
    exporter.parse(
      mesh,
      function(gltf) {
        try {
          const buffer = Buffer.from(gltf);
          fs.writeFileSync(outputPath, buffer);
          resolve(buffer.length);
        } catch (err) {
          reject(err);
        }
      },
      { binary: true }
    );
  });
}

// Master Execution
async function run() {
  console.log('Generating GLB 3D models for all catalog SKUs and handles...');

  const axProducts = JSON.parse(fs.readFileSync(path.join(__dirname, 'armani-exchange-products.json'), 'utf8'));
  const storeProducts = JSON.parse(fs.readFileSync(path.join(__dirname, 'store-products.json'), 'utf8'));

  const generatedFiles = new Set();
  let count = 0;

  // Process all Armani Exchange models
  for (const p of axProducts) {
    const modelCode = (p.modelCode || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const handle = (p.handle ? p.handle.split('/').pop().replace(/\.json$/, '').replace(/[^a-z0-9-]/g, '') : '').toLowerCase();

    const targetNames = [];
    if (modelCode) targetNames.push(`${modelCode}.glb`);
    if (handle) targetNames.push(`${handle}.glb`);

    // Pick primary canonical file
    const primaryName = targetNames[0] || `ax-item-${p.id}.glb`;
    const primaryPath = path.join(modelsDir, primaryName);

    if (!generatedFiles.has(primaryName)) {
      const mesh = build3DModelMesh(p);
      const size = await exportToGlb(mesh, primaryPath);
      generatedFiles.add(primaryName);
      count++;
    }

    // Also copy to handle name if different
    for (const alt of targetNames) {
      if (alt !== primaryName) {
        const altPath = path.join(modelsDir, alt);
        if (!fs.existsSync(altPath)) {
          fs.copyFileSync(primaryPath, altPath);
          generatedFiles.add(alt);
        }
      }
    }

    // Set model3d path in product data
    p.model3d = `models/${primaryName}`;
    p.glb = `models/${primaryName}`;
  }

  // Also generate key models for other brands
  const otherBrandKeys = [
    { code: 'rb3025', brand: 'Ray-Ban', title: 'Ray-Ban Aviator Classic RB3025', productType: 'Sunglasses' },
    { code: 'rb2140', brand: 'Ray-Ban', title: 'Ray-Ban Wayfarer Classic RB2140', productType: 'Sunglasses' },
    { code: 'rb3016', brand: 'Ray-Ban', title: 'Ray-Ban Clubmaster RB3016', productType: 'Sunglasses' },
    { code: 'ft5516', brand: 'Tom Ford', title: 'Tom Ford FT5516-B Square Frame', productType: 'Optical Frames' },
    { code: 'barmy', brand: 'Balmain', title: 'Balmain B-Army II BPS176', productType: 'Sunglasses' }
  ];

  for (const b of otherBrandKeys) {
    const fileName = `${b.code}.glb`;
    const filePath = path.join(modelsDir, fileName);
    if (!generatedFiles.has(fileName)) {
      const mesh = build3DModelMesh(b);
      await exportToGlb(mesh, filePath);
      generatedFiles.add(fileName);
      count++;
    }
  }

  // Update store-products.json to include model3d property
  for (const p of storeProducts) {
    const modelCode = (p.modelCode || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const handle = (p.handle ? p.handle.split('/').pop().replace(/\.json$/, '').replace(/[^a-z0-9-]/g, '') : '').toLowerCase();

    if (p.brand === 'Armani Exchange') {
      p.model3d = `models/${modelCode || handle}.glb`;
      p.glb = `models/${modelCode || handle}.glb`;
    } else if (p.brand === 'Tom Ford') {
      p.model3d = 'models/ft5516.glb';
      p.glb = 'models/ft5516.glb';
    } else if (p.brand === 'Balmain') {
      p.model3d = 'models/barmy.glb';
      p.glb = 'models/barmy.glb';
    } else {
      p.model3d = p.title && p.title.toLowerCase().includes('wayfarer') ? 'models/rb2140.glb' : 'models/rb3025.glb';
      p.glb = p.model3d;
    }
  }

  // Save updated JSON and JS data files
  fs.writeFileSync(path.join(__dirname, 'armani-exchange-products.json'), JSON.stringify(axProducts, null, 2), 'utf8');
  fs.writeFileSync(path.join(__dirname, 'armani-exchange-data.js'), 'window.ARMANI_EXCHANGE_PRODUCTS = ' + JSON.stringify(axProducts, null, 2) + ';\nwindow.AX_PRODUCTS = window.ARMANI_EXCHANGE_PRODUCTS;\n', 'utf8');

  fs.writeFileSync(path.join(__dirname, 'store-products.json'), JSON.stringify(storeProducts, null, 2), 'utf8');
  fs.writeFileSync(path.join(__dirname, 'store-data.js'), 'window.STORE_PRODUCTS = ' + JSON.stringify(storeProducts, null, 2) + ';\nwindow.ALL_PRODUCTS = window.STORE_PRODUCTS;\n', 'utf8');

  console.log(`Successfully generated and provisioned ${generatedFiles.size} genuine GLTF 2.0 Binary (.glb) files in ${modelsDir}!`);
  console.log('Product data files updated with explicit model3d / glb paths.');
}

run().catch(console.error);
