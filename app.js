(function () {
  const video = document.getElementById('video');
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const startBtn = document.getElementById('start-btn');
  const filterBtns = document.querySelectorAll('.filter-btn');
  const screenshotBtn = document.getElementById('screenshot-btn');
  const uploadInput = document.getElementById('upload-input');
  const uploadBtn = document.getElementById('upload-btn');
  const ageSlider = document.getElementById('age-slider');
  const ageLabel = document.getElementById('age-label');
  const ageControl = document.getElementById('age-control');
  const statusEl = document.getElementById('status');

  let currentFilter = 'neon';
  let ageOffset = 0;
  let stream = null;
  let faceLandmarker = null;
  let running = false;
  let lastTime = 0;
  let staticImage = null;
  let staticLandmarks = null;

  const filterMap = {
    neon: Filters.neonWireframe,
    emotion: Filters.emotionHeatmap,
    glitch: Filters.faceGlitch,
    geometric: Filters.geometricMask,
    age: (c, cx, lm, v) => Filters.ageWarp(c, cx, lm, v, ageOffset),
    swap: Filters.faceSwap
  };

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      ageControl.classList.toggle('visible', currentFilter === 'age');
      if (staticImage && staticLandmarks) renderStaticFilter();
    });
  });

  if (ageSlider) {
    ageSlider.addEventListener('input', () => {
      ageOffset = parseInt(ageSlider.value);
      ageLabel.textContent = (ageOffset >= 0 ? '+' : '') + ageOffset + ' years';
      if (staticImage && staticLandmarks) renderStaticFilter();
    });
  }

  screenshotBtn.addEventListener('click', () => {
    let link = document.createElement('a');
    link.download = `face-filter-${currentFilter}-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  });

  startBtn.addEventListener('click', async () => {
    if (stream) {
      stopCamera();
      return;
    }
    startBtn.disabled = true;
    statusEl.textContent = 'Loading face detection model...';

    try {
      await initFaceMesh('VIDEO');
      statusEl.textContent = 'Starting camera...';
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      video.srcObject = stream;
      await video.play();
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      startBtn.textContent = 'Stop Camera';
      startBtn.disabled = false;
      statusEl.textContent = '';
      running = true;
      requestAnimationFrame(detectLoop);
    } catch (e) {
      statusEl.textContent = 'Camera not available — try uploading a photo instead';
      startBtn.disabled = false;
    }
  });

  uploadBtn.addEventListener('click', () => {
    uploadInput.value = '';
    uploadInput.click();
  });
  uploadInput.addEventListener('change', async () => {
    const file = uploadInput.files[0];
    if (!file) return;
    statusEl.textContent = 'Loading face detection model...';
    try {
      await initFaceMesh('IMAGE');
    } catch (e) {
      statusEl.textContent = 'Could not load face model';
      return;
    }
    const img = new Image();
    img.onerror = () => {
      statusEl.textContent = 'Could not load image — try a different file';
    };
    img.onload = () => {
      if (stream) stopCamera();
      const w = Math.min(img.width, 640);
      const scale = w / img.width;
      const h = Math.round(img.height * scale);
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(img, 0, 0, w, h);
      staticImage = img;
      try {
        const results = faceLandmarker.detect(canvas);
        staticLandmarks = results.faceLandmarks || [];
      } catch (e) {
        staticLandmarks = [];
      }
      if (staticLandmarks.length === 0) {
        statusEl.textContent = 'No face detected — try another photo';
        return;
      }
      statusEl.textContent = '';
      renderStaticFilter();
    };
    img.src = URL.createObjectURL(file);
  });

  function renderStaticFilter() {
    if (!staticImage || !staticLandmarks) return;
    const w = canvas.width, h = canvas.height;
    ctx.drawImage(staticImage, 0, 0, w, h);
    const filterFn = filterMap[currentFilter];
    if (filterFn) {
      filterFn(canvas, ctx, staticLandmarks, canvas);
    }
  }

  function stopCamera() {
    running = false;
    if (stream) {
      stream.getTracks().forEach(t => t.stop());
      stream = null;
    }
    video.srcObject = null;
    startBtn.textContent = 'Start Camera';
    ctx.fillStyle = '#0c0e14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  let currentRunningMode = null;

  async function initFaceMesh(mode) {
    if (!faceLandmarker) {
      const vision = await self.FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
      );
      faceLandmarker = await self.FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: mode,
        numFaces: 2,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false
      });
      currentRunningMode = mode;
    } else if (mode && mode !== currentRunningMode && faceLandmarker.setOptions) {
      await faceLandmarker.setOptions({ runningMode: mode });
      currentRunningMode = mode;
    }
  }

  function detectLoop(timestamp) {
    if (!running) return;
    if (timestamp - lastTime < 30) {
      requestAnimationFrame(detectLoop);
      return;
    }
    lastTime = timestamp;

    let results = faceLandmarker.detectForVideo(video, timestamp);
    let landmarks = results.faceLandmarks || [];

    let filterFn = filterMap[currentFilter];
    if (filterFn) {
      filterFn(canvas, ctx, landmarks, video);
    }

    requestAnimationFrame(detectLoop);
  }
})();
