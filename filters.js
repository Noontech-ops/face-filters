const Filters = (function () {
  // MediaPipe Face Mesh tessellation (subset of key triangles for face surface)
  const FACE_OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109];
  const LEFT_EYE = [33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246];
  const RIGHT_EYE = [362,382,381,380,374,373,390,249,263,466,388,387,386,385,384,398];
  const LIPS_OUTER = [61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185];
  const LIPS_INNER = [78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191];

  // Triangulation for 468 landmarks (key triangles only for mesh drawing)
  const MESH_CONNECTIONS = buildMeshConnections();

  function buildMeshConnections() {
    // Key face mesh edge pairs for wireframe rendering
    // These trace the major contours and cross-links of the face mesh
    let edges = [];
    function chain(indices) {
      for (let i = 0; i < indices.length - 1; i++) {
        edges.push([indices[i], indices[i + 1]]);
      }
    }
    chain(FACE_OVAL);
    edges.push([FACE_OVAL[FACE_OVAL.length - 1], FACE_OVAL[0]]);
    chain(LEFT_EYE);
    edges.push([LEFT_EYE[LEFT_EYE.length - 1], LEFT_EYE[0]]);
    chain(RIGHT_EYE);
    edges.push([RIGHT_EYE[RIGHT_EYE.length - 1], RIGHT_EYE[0]]);
    chain(LIPS_OUTER);
    edges.push([LIPS_OUTER[LIPS_OUTER.length - 1], LIPS_OUTER[0]]);
    chain(LIPS_INNER);
    edges.push([LIPS_INNER[LIPS_INNER.length - 1], LIPS_INNER[0]]);

    // Cross-links for mesh density
    let crossLinks = [
      [10, 1], [1, 152], [127, 356], [234, 454],
      [33, 133], [362, 263], [33, 362],
      [70, 63], [300, 293],
      [107, 336], [109, 10], [67, 10],
      [103, 54], [21, 162],
      [61, 291], [13, 14], [78, 308],
      [133, 243], [263, 463],
      [168, 1], [6, 1], [4, 1],
      [195, 5], [5, 4], [4, 45], [4, 275],
      [1, 44], [1, 274],
      [159, 145], [386, 374],
      [107, 70], [336, 300],
      [149, 176], [150, 136],
      [284, 251], [332, 297]
    ];
    return edges.concat(crossLinks);
  }

  function neonWireframe(canvas, ctx, landmarks, video) {
    let w = canvas.width, h = canvas.height;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);

    for (let face of landmarks) {
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#0ff';
      ctx.strokeStyle = '#0ff';
      ctx.lineWidth = 1.2;

      for (let [a, b] of MESH_CONNECTIONS) {
        if (a >= face.length || b >= face.length) continue;
        let pa = face[a], pb = face[b];
        ctx.beginPath();
        ctx.moveTo(pa.x * w, pa.y * h);
        ctx.lineTo(pb.x * w, pb.y * h);
        ctx.stroke();
      }

      // Highlight eyes in magenta
      ctx.shadowColor = '#f0f';
      ctx.strokeStyle = '#f0f';
      drawLoop(ctx, face, LEFT_EYE, w, h);
      drawLoop(ctx, face, RIGHT_EYE, w, h);

      // Lips in hot pink
      ctx.shadowColor = '#f06';
      ctx.strokeStyle = '#f06';
      drawLoop(ctx, face, LIPS_OUTER, w, h);

      // Landmark dots
      ctx.shadowBlur = 6;
      ctx.shadowColor = '#0ff';
      ctx.fillStyle = '#0ff';
      for (let i = 0; i < face.length; i += 3) {
        ctx.beginPath();
        ctx.arc(face[i].x * w, face[i].y * h, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
  }

  function drawLoop(ctx, face, indices, w, h) {
    ctx.beginPath();
    for (let i = 0; i < indices.length; i++) {
      let p = face[indices[i]];
      if (i === 0) ctx.moveTo(p.x * w, p.y * h);
      else ctx.lineTo(p.x * w, p.y * h);
    }
    ctx.closePath();
    ctx.stroke();
  }

  function emotionHeatmap(canvas, ctx, landmarks, video) {
    let w = canvas.width, h = canvas.height;
    ctx.drawImage(video, 0, 0, w, h);

    for (let face of landmarks) {
      let emo = Emotions.analyze(face);

      let regions = [
        { indices: [107, 70, 46, 53, 52, 65], intensity: emo.brows, label: 'brow-L' },
        { indices: [336, 300, 276, 283, 282, 295], intensity: emo.brows, label: 'brow-R' },
        { indices: LEFT_EYE, intensity: emo.eyes * 2, label: 'eye-L' },
        { indices: RIGHT_EYE, intensity: emo.eyes * 2, label: 'eye-R' },
        { indices: LIPS_OUTER, intensity: Math.max(emo.happiness, emo.talking), label: 'mouth' },
        { indices: [234, 127, 162, 21, 54, 103, 67, 109, 10], intensity: emo.surprise * 0.5, label: 'forehead-L' },
        { indices: [454, 356, 389, 251, 284, 332, 297, 338, 10], intensity: emo.surprise * 0.5, label: 'forehead-R' },
        { indices: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291], intensity: emo.talking, label: 'jaw' }
      ];

      for (let region of regions) {
        let intensity = Math.min(1, region.intensity);
        if (intensity < 0.05) continue;

        let cx = 0, cy = 0, count = 0;
        for (let idx of region.indices) {
          if (idx < face.length) {
            cx += face[idx].x;
            cy += face[idx].y;
            count++;
          }
        }
        if (count === 0) continue;
        cx = (cx / count) * w;
        cy = (cy / count) * h;

        let r = Emotions.faceWidth(face) * w * 0.15;
        let grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        let hue = 120 - intensity * 120; // green→red
        grad.addColorStop(0, `hsla(${hue}, 100%, 50%, ${intensity * 0.6})`);
        grad.addColorStop(1, `hsla(${hue}, 100%, 50%, 0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }

      // Emotion labels
      ctx.font = '14px monospace';
      ctx.fillStyle = '#fff';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 4;
      let y = 24;
      if (emo.happiness > 0.1) { ctx.fillText(`happy: ${(emo.happiness * 100)|0}%`, 12, y); y += 20; }
      if (emo.surprise > 0.1) { ctx.fillText(`surprise: ${(emo.surprise * 100)|0}%`, 12, y); y += 20; }
      if (emo.talking > 0.1) { ctx.fillText(`talking: ${(emo.talking * 100)|0}%`, 12, y); y += 20; }
      ctx.shadowBlur = 0;
    }
  }

  function faceGlitch(canvas, ctx, landmarks, video) {
    let w = canvas.width, h = canvas.height;
    ctx.drawImage(video, 0, 0, w, h);

    for (let face of landmarks) {
      let emo = Emotions.analyze(face);
      let intensity = emo.overall;

      let faceTop = face[10].y * h;
      let faceBottom = face[152].y * h;
      let faceLeft = face[234].x * w;
      let faceRight = face[454].x * w;
      let faceH = faceBottom - faceTop;
      let faceW = faceRight - faceLeft;

      let sliceCount = 8 + Math.floor(intensity * 16);
      let sliceH = faceH / sliceCount;

      for (let i = 0; i < sliceCount; i++) {
        let sy = faceTop + i * sliceH;
        let offset = (Math.sin(i * 1.7 + Date.now() * 0.005) * intensity * faceW * 0.3) | 0;

        // RGB channel split
        if (intensity > 0.3) {
          let rgbShift = intensity * 4;
          ctx.globalCompositeOperation = 'screen';

          ctx.drawImage(canvas, faceLeft, sy, faceW, sliceH,
            faceLeft + offset + rgbShift, sy, faceW, sliceH);

          ctx.globalCompositeOperation = 'source-over';
        }

        // Slice displacement
        let imgData = ctx.getImageData(faceLeft, sy, faceW, Math.max(1, sliceH));
        ctx.putImageData(imgData, faceLeft + offset, sy);
      }

      // Scanlines
      if (intensity > 0.2) {
        ctx.fillStyle = `rgba(0,0,0,${intensity * 0.15})`;
        for (let y = faceTop; y < faceBottom; y += 3) {
          ctx.fillRect(faceLeft, y, faceW, 1);
        }
      }
    }
  }

  function geometricMask(canvas, ctx, landmarks, video) {
    let w = canvas.width, h = canvas.height;

    // Draw video to offscreen canvas for color sampling
    let offscreen = document.createElement('canvas');
    offscreen.width = w;
    offscreen.height = h;
    let offCtx = offscreen.getContext('2d');
    offCtx.drawImage(video, 0, 0, w, h);
    let imageData = offCtx.getImageData(0, 0, w, h);

    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, w, h);

    for (let face of landmarks) {
      // Use a subset of landmarks for Voronoi cells
      let sites = [];
      for (let i = 0; i < face.length; i += 2) {
        sites.push({ x: face[i].x * w, y: face[i].y * h, idx: i });
      }

      // Brute-force Voronoi: for each pixel in the face bounding box, find nearest site
      let faceLeft = Math.max(0, (face[234].x * w - 20) | 0);
      let faceRight = Math.min(w, (face[454].x * w + 20) | 0);
      let faceTop = Math.max(0, (face[10].y * h - 20) | 0);
      let faceBottom = Math.min(h, (face[152].y * h + 20) | 0);

      // Sample average color per site from a neighborhood
      let siteColors = sites.map(s => {
        let sx = Math.min(w - 1, Math.max(0, s.x | 0));
        let sy = Math.min(h - 1, Math.max(0, s.y | 0));
        let r = 0, g = 0, b = 0, count = 0;
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            let px = Math.min(w - 1, Math.max(0, sx + dx));
            let py = Math.min(h - 1, Math.max(0, sy + dy));
            let idx = (py * w + px) * 4;
            r += imageData.data[idx];
            g += imageData.data[idx + 1];
            b += imageData.data[idx + 2];
            count++;
          }
        }
        return `rgb(${(r / count) | 0},${(g / count) | 0},${(b / count) | 0})`;
      });

      // Draw Voronoi cells as polygons using clipped triangulation approach
      // For performance, draw filled circles at each site with the sampled color
      let cellSize = Emotions.faceWidth(face) * w * 0.025;
      cellSize = Math.max(4, Math.min(12, cellSize));

      for (let i = 0; i < sites.length; i++) {
        ctx.fillStyle = siteColors[i];
        // Draw a hexagonal cell approximation
        ctx.beginPath();
        for (let a = 0; a < 6; a++) {
          let angle = (Math.PI / 3) * a;
          let px = sites[i].x + Math.cos(angle) * cellSize;
          let py = sites[i].y + Math.sin(angle) * cellSize;
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Draw edges between nearby sites for geometric look
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 0.5;
      for (let i = 0; i < sites.length; i++) {
        for (let j = i + 1; j < sites.length; j++) {
          let dx = sites[i].x - sites[j].x;
          let dy = sites[i].y - sites[j].y;
          if (dx * dx + dy * dy < cellSize * cellSize * 9) {
            ctx.beginPath();
            ctx.moveTo(sites[i].x, sites[i].y);
            ctx.lineTo(sites[j].x, sites[j].y);
            ctx.stroke();
          }
        }
      }
    }
  }

  // Age warp displacement zones (anatomical regions with displacement vectors)
  const AGE_ZONES = [
    // Cheek droop
    { landmarks: [234, 132, 58, 172, 136, 150, 149, 176, 148], dx: 0, dy: 1, weight: 0.8 },
    { landmarks: [454, 361, 288, 397, 365, 379, 378, 400, 377], dx: 0, dy: 1, weight: 0.8 },
    // Nasolabial fold deepening
    { landmarks: [49, 220, 219, 218, 237, 44, 1], dx: 0.3, dy: 0.5, weight: 1.0 },
    { landmarks: [279, 440, 439, 438, 457, 274, 1], dx: -0.3, dy: 0.5, weight: 1.0 },
    // Brow lowering
    { landmarks: [107, 66, 105, 63, 70, 46, 53, 52, 65], dx: 0, dy: 0.6, weight: 0.5 },
    { landmarks: [336, 296, 334, 293, 300, 276, 283, 282, 295], dx: 0, dy: 0.6, weight: 0.5 },
    // Jaw/jowl droop
    { landmarks: [152, 377, 400, 378, 379, 365], dx: 0, dy: 1, weight: 0.6 },
    { landmarks: [152, 148, 176, 149, 150, 136], dx: 0, dy: 1, weight: 0.6 },
    // Under-eye sag
    { landmarks: [153, 154, 155, 157, 158], dx: 0, dy: 0.4, weight: 0.4 },
    { landmarks: [380, 381, 382, 384, 385], dx: 0, dy: 0.4, weight: 0.4 }
  ];

  function ageWarp(canvas, ctx, landmarks, video, ageOffset) {
    let w = canvas.width, h = canvas.height;
    ctx.drawImage(video, 0, 0, w, h);

    if (Math.abs(ageOffset) < 1) return;

    let factor = ageOffset / 40; // normalize to -0.5..1.0

    for (let face of landmarks) {
      let fh = Emotions.faceHeight(face) * h;
      let maxDisp = fh * 0.03 * factor;

      let srcData = ctx.getImageData(0, 0, w, h);
      let dstData = ctx.createImageData(w, h);
      dstData.data.set(srcData.data);

      // Build displacement field
      let dispX = new Float32Array(w * h);
      let dispY = new Float32Array(w * h);

      for (let zone of AGE_ZONES) {
        let cx = 0, cy = 0, count = 0;
        for (let idx of zone.landmarks) {
          if (idx < face.length) {
            cx += face[idx].x * w;
            cy += face[idx].y * h;
            count++;
          }
        }
        if (count === 0) continue;
        cx /= count;
        cy /= count;

        let radius = fh * 0.12;
        let r2 = radius * radius;

        let left = Math.max(0, (cx - radius) | 0);
        let right = Math.min(w - 1, (cx + radius) | 0);
        let top = Math.max(0, (cy - radius) | 0);
        let bottom = Math.min(h - 1, (cy + radius) | 0);

        for (let y = top; y <= bottom; y++) {
          for (let x = left; x <= right; x++) {
            let dx = x - cx, dy = y - cy;
            let d2 = dx * dx + dy * dy;
            if (d2 > r2) continue;
            let falloff = 1 - Math.sqrt(d2) / radius;
            falloff = falloff * falloff; // quadratic falloff
            let idx = y * w + x;
            dispX[idx] += zone.dx * maxDisp * zone.weight * falloff;
            dispY[idx] += zone.dy * maxDisp * zone.weight * falloff;
          }
        }
      }

      // Apply displacement with bilinear sampling
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let idx = y * w + x;
          let sx = x - dispX[idx];
          let sy = y - dispY[idx];
          let si = (Math.min(h - 1, Math.max(0, sy | 0))) * w + Math.min(w - 1, Math.max(0, sx | 0));
          let dstIdx = idx * 4;
          let srcIdx = si * 4;
          dstData.data[dstIdx] = srcData.data[srcIdx];
          dstData.data[dstIdx + 1] = srcData.data[srcIdx + 1];
          dstData.data[dstIdx + 2] = srcData.data[srcIdx + 2];
          dstData.data[dstIdx + 3] = 255;
        }
      }

      ctx.putImageData(dstData, 0, 0);

      // Wrinkle overlay for aging
      if (factor > 0) {
        ctx.globalAlpha = factor * 0.3;
        ctx.strokeStyle = 'rgba(80,60,40,0.4)';
        ctx.lineWidth = 0.8;

        // Forehead wrinkles
        for (let i = 0; i < 3; i++) {
          let y0 = face[10].y * h + (face[10].y * h - face[168].y * h) * (i * 0.3);
          let xL = face[127].x * w;
          let xR = face[356].x * w;
          ctx.beginPath();
          ctx.moveTo(xL, y0);
          for (let t = 0; t <= 1; t += 0.1) {
            let x = xL + (xR - xL) * t;
            let y = y0 + Math.sin(t * Math.PI * 3) * 2;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  // Delaunay triangulation for face swap (Bowyer-Watson algorithm)
  function triangulate(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let p of points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    let dx = maxX - minX, dy = maxY - minY;
    let dmax = Math.max(dx, dy);

    let superTriangle = [
      { x: minX - dmax * 2, y: minY - dmax },
      { x: maxX + dmax * 2, y: minY - dmax },
      { x: (minX + maxX) / 2, y: maxY + dmax * 2 }
    ];

    let allPoints = superTriangle.concat(points);
    let triangles = [{ a: 0, b: 1, c: 2 }];

    for (let i = 3; i < allPoints.length; i++) {
      let p = allPoints[i];
      let badTriangles = [];
      let polygon = [];

      for (let j = triangles.length - 1; j >= 0; j--) {
        let t = triangles[j];
        if (inCircumcircle(p, allPoints[t.a], allPoints[t.b], allPoints[t.c])) {
          badTriangles.push(j);
          addEdge(polygon, t.a, t.b);
          addEdge(polygon, t.b, t.c);
          addEdge(polygon, t.c, t.a);
        }
      }

      for (let j = badTriangles.length - 1; j >= 0; j--) {
        triangles.splice(badTriangles[j], 1);
      }

      for (let edge of polygon) {
        if (edge.valid) {
          triangles.push({ a: edge.a, b: edge.b, c: i });
        }
      }
    }

    // Remove triangles connected to super triangle
    return triangles.filter(t => t.a > 2 && t.b > 2 && t.c > 2)
      .map(t => ({ a: t.a - 3, b: t.b - 3, c: t.c - 3 }));
  }

  function inCircumcircle(p, a, b, c) {
    let ax = a.x - p.x, ay = a.y - p.y;
    let bx = b.x - p.x, by = b.y - p.y;
    let cx = c.x - p.x, cy = c.y - p.y;
    let det = (ax * ax + ay * ay) * (bx * cy - cx * by) -
              (bx * bx + by * by) * (ax * cy - cx * ay) +
              (cx * cx + cy * cy) * (ax * by - bx * ay);
    return det > 0;
  }

  function addEdge(polygon, a, b) {
    for (let edge of polygon) {
      if ((edge.a === b && edge.b === a)) {
        edge.valid = false;
        return;
      }
    }
    polygon.push({ a, b, valid: true });
  }

  // Face swap: affine warp face texture between two detected faces
  const SWAP_LANDMARKS = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109, 1, 4, 5, 195, 197, 6, 168];

  function faceSwap(canvas, ctx, landmarks, video) {
    let w = canvas.width, h = canvas.height;
    ctx.drawImage(video, 0, 0, w, h);

    if (landmarks.length < 2) {
      ctx.font = '16px monospace';
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText('Need two faces for face swap', w / 2, h - 30);
      ctx.textAlign = 'start';
      return;
    }

    let face1 = landmarks[0];
    let face2 = landmarks[1];

    // Extract face region points for triangulation
    let pts1 = SWAP_LANDMARKS.map(i => ({ x: face1[i].x * w, y: face1[i].y * h }));
    let pts2 = SWAP_LANDMARKS.map(i => ({ x: face2[i].x * w, y: face2[i].y * h }));

    let triangles = triangulate(pts1);

    let srcCanvas = document.createElement('canvas');
    srcCanvas.width = w;
    srcCanvas.height = h;
    let srcCtx = srcCanvas.getContext('2d');
    srcCtx.drawImage(video, 0, 0, w, h);

    // Warp face1→face2 position and face2→face1 position
    for (let tri of triangles) {
      warpTriangle(srcCtx, ctx, pts1, pts2, tri, w, h);
      warpTriangle(srcCtx, ctx, pts2, pts1, tri, w, h);
    }
  }

  function warpTriangle(srcCtx, dstCtx, srcPts, dstPts, tri, w, h) {
    let s0 = srcPts[tri.a], s1 = srcPts[tri.b], s2 = srcPts[tri.c];
    let d0 = dstPts[tri.a], d1 = dstPts[tri.b], d2 = dstPts[tri.c];

    dstCtx.save();
    dstCtx.beginPath();
    dstCtx.moveTo(d0.x, d0.y);
    dstCtx.lineTo(d1.x, d1.y);
    dstCtx.lineTo(d2.x, d2.y);
    dstCtx.closePath();
    dstCtx.clip();

    // Compute affine transform from src triangle to dst triangle
    let det = (s1.x - s0.x) * (s2.y - s0.y) - (s2.x - s0.x) * (s1.y - s0.y);
    if (Math.abs(det) < 0.001) { dstCtx.restore(); return; }

    let a = ((d1.x - d0.x) * (s2.y - s0.y) - (d2.x - d0.x) * (s1.y - s0.y)) / det;
    let b = ((d2.x - d0.x) * (s1.x - s0.x) - (d1.x - d0.x) * (s2.x - s0.x)) / det;
    let c = d0.x - a * s0.x - b * s0.y;
    let d = ((d1.y - d0.y) * (s2.y - s0.y) - (d2.y - d0.y) * (s1.y - s0.y)) / det;
    let e = ((d2.y - d0.y) * (s1.x - s0.x) - (d1.y - d0.y) * (s2.x - s0.x)) / det;
    let f = d0.y - d * s0.x - e * s0.y;

    dstCtx.setTransform(a, d, b, e, c, f);
    dstCtx.drawImage(srcCtx.canvas, 0, 0);
    dstCtx.setTransform(1, 0, 0, 1, 0, 0);
    dstCtx.restore();
  }

  return {
    neonWireframe, emotionHeatmap, faceGlitch,
    geometricMask, ageWarp, faceSwap,
    triangulate, inCircumcircle, MESH_CONNECTIONS, SWAP_LANDMARKS,
    AGE_ZONES
  };
})();

if (typeof module !== 'undefined') module.exports = Filters;
