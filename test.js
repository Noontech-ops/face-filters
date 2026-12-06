const Emotions = require('./emotions');
const Filters = require('./filters');

let passed = 0, failed = 0;

function assert(condition, msg) {
  if (condition) { passed++; }
  else { failed++; console.error('FAIL:', msg); }
}

function approx(a, b, tol, msg) {
  assert(Math.abs(a - b) < (tol || 0.01), msg + ` (got ${a}, expected ${b})`);
}

// Generate mock face landmarks (468 points)
function mockFace(overrides) {
  let lm = [];
  for (let i = 0; i < 468; i++) {
    lm.push({ x: 0.5, y: 0.5, z: 0 });
  }
  // Set basic face structure
  lm[10] = { x: 0.5, y: 0.25, z: 0 };   // forehead top
  lm[152] = { x: 0.5, y: 0.75, z: 0 };  // jaw tip
  lm[234] = { x: 0.3, y: 0.5, z: 0 };   // left cheek
  lm[454] = { x: 0.7, y: 0.5, z: 0 };   // right cheek
  lm[127] = { x: 0.32, y: 0.4, z: 0 };  // left temple
  lm[356] = { x: 0.68, y: 0.4, z: 0 };  // right temple
  lm[168] = { x: 0.5, y: 0.35, z: 0 };  // nose base
  lm[1] = { x: 0.5, y: 0.55, z: 0 };    // nose tip

  // Eyes
  lm[159] = { x: 0.4, y: 0.42, z: 0 };  // left eye top
  lm[145] = { x: 0.4, y: 0.46, z: 0 };  // left eye bottom
  lm[133] = { x: 0.43, y: 0.44, z: 0 }; // left eye inner
  lm[33] = { x: 0.35, y: 0.44, z: 0 };  // left eye outer
  lm[386] = { x: 0.6, y: 0.42, z: 0 };  // right eye top
  lm[374] = { x: 0.6, y: 0.46, z: 0 };  // right eye bottom
  lm[362] = { x: 0.57, y: 0.44, z: 0 }; // right eye inner
  lm[263] = { x: 0.65, y: 0.44, z: 0 }; // right eye outer

  // Brows
  lm[107] = { x: 0.42, y: 0.38, z: 0 }; // left brow inner
  lm[70] = { x: 0.34, y: 0.37, z: 0 };  // left brow outer
  lm[336] = { x: 0.58, y: 0.38, z: 0 }; // right brow inner
  lm[300] = { x: 0.66, y: 0.37, z: 0 }; // right brow outer

  // Lips
  lm[13] = { x: 0.5, y: 0.62, z: 0 };   // lip top
  lm[14] = { x: 0.5, y: 0.64, z: 0 };   // lip bottom
  lm[61] = { x: 0.44, y: 0.63, z: 0 };  // lip left
  lm[291] = { x: 0.56, y: 0.63, z: 0 }; // lip right

  if (overrides) {
    for (let [idx, val] of Object.entries(overrides)) {
      lm[parseInt(idx)] = val;
    }
  }
  return lm;
}

// --- Emotions: distance calculation ---
assert(Emotions.dist({ x: 0, y: 0 }, { x: 3, y: 4 }) === 5,
  'dist should compute Euclidean distance');

assert(Emotions.dist({ x: 1, y: 1 }, { x: 1, y: 1 }) === 0,
  'dist of same point should be 0');

// --- Emotions: face dimensions ---
let face = mockFace();
let fw = Emotions.faceWidth(face);
approx(fw, 0.36, 0.01, 'face width from temple to temple');

let fh = Emotions.faceHeight(face);
approx(fh, 0.5, 0.01, 'face height from forehead to jaw');

// --- Emotions: smile ratio ---
let smileRatio = Emotions.smileRatio(face);
assert(smileRatio > 0 && smileRatio < 1, 'smile ratio should be between 0 and 1');

// Wide smile
let smilingFace = mockFace({
  61: { x: 0.38, y: 0.63, z: 0 },
  291: { x: 0.62, y: 0.63, z: 0 }
});
assert(Emotions.smileRatio(smilingFace) > Emotions.smileRatio(face),
  'wider mouth should give higher smile ratio');

// --- Emotions: mouth openness ---
let mouthOpen = Emotions.mouthOpenness(face);
assert(mouthOpen >= 0, 'mouth openness should be non-negative');

let openMouthFace = mockFace({
  14: { x: 0.5, y: 0.70, z: 0 }
});
assert(Emotions.mouthOpenness(openMouthFace) > Emotions.mouthOpenness(face),
  'open mouth should give higher openness');

// --- Emotions: eye openness ---
let eyeOpen = Emotions.eyeOpenness(face);
assert(eyeOpen > 0, 'eye openness should be positive');

let wideEyeFace = mockFace({
  159: { x: 0.4, y: 0.39, z: 0 },
  386: { x: 0.6, y: 0.39, z: 0 }
});
assert(Emotions.eyeOpenness(wideEyeFace) > Emotions.eyeOpenness(face),
  'wide eyes should give higher openness');

// --- Emotions: left vs right eye independence ---
let leftOnly = Emotions.leftEyeOpenness(face);
let rightOnly = Emotions.rightEyeOpenness(face);
assert(typeof leftOnly === 'number' && typeof rightOnly === 'number',
  'individual eye openness should return numbers');
approx(leftOnly, rightOnly, 0.1, 'symmetric face should have similar eye openness');

// --- Emotions: brow raise ---
let browRaise = Emotions.browRaise(face);
assert(browRaise > 0, 'brow raise should be positive');

let raisedBrowFace = mockFace({
  107: { x: 0.42, y: 0.32, z: 0 },
  336: { x: 0.58, y: 0.32, z: 0 }
});
assert(Emotions.browRaise(raisedBrowFace) > Emotions.browRaise(face),
  'raised brows should give higher brow raise');

// --- Emotions: analyze composite ---
let emo = Emotions.analyze(face);
assert(typeof emo.happiness === 'number', 'analyze should return happiness');
assert(typeof emo.surprise === 'number', 'analyze should return surprise');
assert(typeof emo.talking === 'number', 'analyze should return talking');
assert(emo.happiness >= 0 && emo.happiness <= 1, 'happiness clamped 0-1');
assert(emo.surprise >= 0 && emo.surprise <= 1, 'surprise clamped 0-1');
assert(emo.talking >= 0 && emo.talking <= 1, 'talking clamped 0-1');

// Happy face should have high happiness
let happyEmo = Emotions.analyze(smilingFace);
assert(happyEmo.smile > emo.smile, 'smiling face should have higher smile value');

// Surprised face should have high surprise
let surprisedFace = mockFace({
  107: { x: 0.42, y: 0.30, z: 0 },
  336: { x: 0.58, y: 0.30, z: 0 },
  159: { x: 0.4, y: 0.38, z: 0 },
  386: { x: 0.6, y: 0.38, z: 0 }
});
let surprisedEmo = Emotions.analyze(surprisedFace);
assert(surprisedEmo.surprise > emo.surprise, 'surprised face should score higher surprise');

// --- Emotions: edge case with zero face dimensions ---
let flatFace = [];
for (let i = 0; i < 468; i++) flatFace.push({ x: 0.5, y: 0.5, z: 0 });
assert(Emotions.smileRatio(flatFace) === 0, 'zero-width face returns 0 smile ratio');
assert(Emotions.mouthOpenness(flatFace) === 0, 'zero-height face returns 0 mouth openness');

// --- Filters: mesh connections ---
assert(Array.isArray(Filters.MESH_CONNECTIONS), 'mesh connections should be an array');
assert(Filters.MESH_CONNECTIONS.length > 50, 'should have many mesh connections');
for (let [a, b] of Filters.MESH_CONNECTIONS) {
  assert(typeof a === 'number' && typeof b === 'number',
    'mesh connection should be [number, number]');
  assert(a >= 0 && a < 468 && b >= 0 && b < 468,
    'mesh connection indices in range');
}

// --- Filters: triangulation (Delaunay) ---
let testPoints = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: 1 },
  { x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }
];
let triangles = Filters.triangulate(testPoints);
assert(triangles.length > 0, 'triangulate should produce triangles');
for (let t of triangles) {
  assert(t.a >= 0 && t.a < testPoints.length, 'triangle index a in range');
  assert(t.b >= 0 && t.b < testPoints.length, 'triangle index b in range');
  assert(t.c >= 0 && t.c < testPoints.length, 'triangle index c in range');
  assert(t.a !== t.b && t.b !== t.c && t.a !== t.c, 'triangle has distinct vertices');
}

// Triangulation of 3 points should give 1 triangle
let tri3 = Filters.triangulate([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: 1 }]);
assert(tri3.length === 1, 'three points should form exactly 1 triangle');

// Triangulation of 4 points (square) should give 2 triangles
let tri4 = Filters.triangulate([
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }
]);
assert(tri4.length >= 2, 'four points (square) should form at least 2 triangles');

// --- Filters: circumcircle test ---
let pInside = { x: 0.5, y: 0.3 };
let pOutside = { x: 5, y: 5 };
let triA = { x: 0, y: 0 }, triB = { x: 1, y: 0 }, triC = { x: 0.5, y: 1 };
assert(Filters.inCircumcircle(pInside, triA, triB, triC),
  'point inside circumcircle should return true');
assert(!Filters.inCircumcircle(pOutside, triA, triB, triC),
  'point outside circumcircle should return false');

// --- Filters: age warp zones ---
assert(Array.isArray(Filters.AGE_ZONES), 'AGE_ZONES should be an array');
assert(Filters.AGE_ZONES.length >= 8, 'should have at least 8 anatomical zones');
for (let zone of Filters.AGE_ZONES) {
  assert(Array.isArray(zone.landmarks), 'zone should have landmarks array');
  assert(zone.landmarks.length > 0, 'zone should have at least 1 landmark');
  assert(typeof zone.dx === 'number' && typeof zone.dy === 'number',
    'zone should have dx/dy displacement');
  assert(zone.weight > 0 && zone.weight <= 1, 'zone weight should be 0-1');
  for (let idx of zone.landmarks) {
    assert(idx >= 0 && idx < 468, 'zone landmark index in valid range');
  }
}

// --- Filters: swap landmarks ---
assert(Filters.SWAP_LANDMARKS.length > 30, 'face swap should use 30+ landmarks');
for (let idx of Filters.SWAP_LANDMARKS) {
  assert(idx >= 0 && idx < 468, 'swap landmark index in valid range');
}

// --- Emotions: region intensity ---
let zFace = mockFace();
zFace[10].z = 0.05;
zFace[338].z = -0.03;
let intensity = Emotions.regionIntensity(zFace, [10, 338]);
assert(intensity > 0, 'region with z-displacement should have intensity > 0');

let flatZFace = mockFace();
let flatIntensity = Emotions.regionIntensity(flatZFace, [10, 338]);
assert(flatIntensity === 0, 'flat z landmarks should have 0 intensity');

console.log(`\n${passed} passed, ${failed} failed out of ${passed + failed} tests`);
if (failed > 0) process.exit(1);
