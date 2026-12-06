const Emotions = (function () {
  // MediaPipe Face Mesh landmark indices for emotion detection
  const LM = {
    leftEyeTop: 159, leftEyeBottom: 145,
    rightEyeTop: 386, rightEyeBottom: 374,
    leftBrowInner: 107, leftBrowOuter: 70,
    rightBrowInner: 336, rightBrowOuter: 300,
    leftEyeInner: 133, leftEyeOuter: 33,
    rightEyeInner: 362, rightEyeOuter: 263,
    noseTip: 1, noseBase: 168,
    lipTop: 13, lipBottom: 14,
    lipLeft: 61, lipRight: 291,
    jawTip: 152, foreheadTop: 10,
    leftCheek: 234, rightCheek: 454,
    leftTemple: 127, rightTemple: 356
  };

  function dist(a, b) {
    let dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function faceWidth(lm) {
    return dist(lm[LM.leftTemple], lm[LM.rightTemple]);
  }

  function faceHeight(lm) {
    return dist(lm[LM.foreheadTop], lm[LM.jawTip]);
  }

  function smileRatio(lm) {
    let mouthWidth = dist(lm[LM.lipLeft], lm[LM.lipRight]);
    let fw = faceWidth(lm);
    if (fw < 0.001) return 0;
    return mouthWidth / fw;
  }

  function mouthOpenness(lm) {
    let mouthHeight = dist(lm[LM.lipTop], lm[LM.lipBottom]);
    let fh = faceHeight(lm);
    if (fh < 0.001) return 0;
    return mouthHeight / fh;
  }

  function leftEyeOpenness(lm) {
    let eyeHeight = dist(lm[LM.leftEyeTop], lm[LM.leftEyeBottom]);
    let eyeWidth = dist(lm[LM.leftEyeInner], lm[LM.leftEyeOuter]);
    if (eyeWidth < 0.001) return 0;
    return eyeHeight / eyeWidth;
  }

  function rightEyeOpenness(lm) {
    let eyeHeight = dist(lm[LM.rightEyeTop], lm[LM.rightEyeBottom]);
    let eyeWidth = dist(lm[LM.rightEyeInner], lm[LM.rightEyeOuter]);
    if (eyeWidth < 0.001) return 0;
    return eyeHeight / eyeWidth;
  }

  function eyeOpenness(lm) {
    return (leftEyeOpenness(lm) + rightEyeOpenness(lm)) / 2;
  }

  function browRaise(lm) {
    let leftBrowDist = dist(lm[LM.leftBrowInner], lm[LM.leftEyeTop]);
    let rightBrowDist = dist(lm[LM.rightBrowInner], lm[LM.rightEyeTop]);
    let avgBrowDist = (leftBrowDist + rightBrowDist) / 2;
    let fh = faceHeight(lm);
    if (fh < 0.001) return 0;
    return avgBrowDist / fh;
  }

  function analyze(lm) {
    let smile = smileRatio(lm);
    let mouth = mouthOpenness(lm);
    let eyes = eyeOpenness(lm);
    let brows = browRaise(lm);

    let happiness = Math.max(0, Math.min(1, (smile - 0.28) / 0.15));
    let surprise = Math.max(0, Math.min(1, (brows - 0.065) / 0.03)) *
                   Math.max(0, Math.min(1, (eyes - 0.28) / 0.1));
    let talking = Math.max(0, Math.min(1, mouth / 0.08));

    return {
      smile, mouth, eyes, brows,
      happiness, surprise, talking,
      overall: Math.max(happiness, surprise, talking)
    };
  }

  function regionIntensity(lm, regionLandmarks) {
    let totalMovement = 0;
    for (let idx of regionLandmarks) {
      let p = lm[idx];
      totalMovement += Math.abs(p.z || 0);
    }
    return Math.min(1, totalMovement / (regionLandmarks.length * 0.03));
  }

  return {
    LM, dist, faceWidth, faceHeight,
    smileRatio, mouthOpenness, eyeOpenness, leftEyeOpenness, rightEyeOpenness,
    browRaise, analyze, regionIntensity
  };
})();

if (typeof module !== 'undefined') module.exports = Emotions;
