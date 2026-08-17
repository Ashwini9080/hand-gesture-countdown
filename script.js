/**
 * Hand Gesture Countdown & Air-Writing Multi-Gesture Recognition App
 * 120 FPS High-Refresh Decoupled Rendering & Landmark Interpolation Engine
 */

// ==========================================
// 1. DOM Elements Selection
// ==========================================
const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('canvas');
const canvasCtx = canvasElement.getContext('2d', { alpha: true });
const drawCanvas = document.getElementById('draw-canvas');
const drawCtx = drawCanvas.getContext('2d', { alpha: true });

const statusElement = document.getElementById('status');
const fpsBadge = document.getElementById('fps-badge');
const gestureBadge = document.getElementById('gesture-badge');
const gestureBadgeIcon = document.getElementById('gesture-badge-icon');
const gestureBadgeText = document.getElementById('gesture-badge-text');

const countdownContainer = document.getElementById('countdown');
const countdownText = document.getElementById('countdown-text');
const penPointer = document.getElementById('pen-pointer');

const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const startCamBtn = document.getElementById('start-cam-btn');
const flipCamBtn = document.getElementById('flip-cam-btn');
const clearCanvasBtn = document.getElementById('clear-canvas-btn');

const modeBtnCountdown = document.getElementById('mode-btn-countdown');
const modeBtnAirwrite = document.getElementById('mode-btn-airwrite');
const airwritePanel = document.getElementById('airwrite-panel');

const airTextInput = document.getElementById('air-text-input');
const charCandidateBadge = document.getElementById('char-candidate-badge');
const candidateChar = document.getElementById('candidate-char');
const candidateConf = document.getElementById('candidate-conf');
const demoItemsGrid = document.getElementById('demo-items-grid');
const filterCount = document.getElementById('filter-count');

const btnSpace = document.getElementById('btn-space');
const btnBackspace = document.getElementById('btn-backspace');
const btnClearText = document.getElementById('btn-clear-text');
const manualTriggerBtn = document.getElementById('manual-trigger-btn');
const manualResetBtn = document.getElementById('manual-reset-btn');

// ==========================================
// 2. Application State & 120 FPS Pipeline
// ==========================================
let currentMode = 'countdown'; // 'countdown' | 'airwrite'
let facingMode = 'user'; // 'user' | 'environment'
let cameraStream = null;
let handsInstance = null;
let isProcessingFrame = false;

// 120 FPS Interpolation State
let targetLandmarks = null;
let currentLandmarks = null;
let isHandPresent = false;
let handPresentConfidence = 0; // Smooth fade-out when hand leaves
const LANDMARK_LERP_SPEED = 0.45; // Interpolation speed for 120Hz

// FPS Performance Monitoring
let frameCount = 0;
let lastFpsUpdateTime = performance.now();
let currentFps = 120;

// Countdown State
let isCountingDown = false;
let countdownTimerId = null;

// Gesture Stability State
let currentCandidateGesture = null;
let candidateFrameCount = 0;
let activeStableGesture = null;
const STABILITY_THRESHOLD = 7; // Frames required for stable lock

// Air-Writing State
let isPenDown = false;
let currentStrokePoints = [];
let allStrokes = [];
let strokePauseTimer = null;
let openPalmHoldStartTime = null;
let smoothedTipX = null;
let smoothedTipY = null;
const SMOOTH_ALPHA = 0.65;

// Gesture Dictionary Definitions
const GESTURE_DICTIONARY = {
  fist: {
    icon: '✊',
    label: 'Fist — Start Countdown',
    status: 'Gesture: Fist — triggering countdown'
  },
  open_palm: {
    icon: '✋',
    label: 'Open Palm — Ready',
    status: 'Gesture: Open Palm — make a fist to trigger'
  },
  thumbs_up: {
    icon: '👍',
    label: 'Thumbs Up — Yes / Confirm',
    status: 'Gesture: Thumbs Up — Yes / Confirm'
  },
  peace: {
    icon: '✌️',
    label: 'Peace — Reset',
    status: 'Gesture: Peace Sign — Reset'
  },
  pointing: {
    icon: '👆',
    label: 'Pointing — Air Pen Active',
    status: 'Gesture: Pointing — drawing in the air'
  },
  love_rock: {
    icon: '🤟',
    label: 'Love / Rock Sign',
    status: 'Gesture: Love / Rock Sign'
  }
};

// Showcase Demo Items for Air-Writing Filter
const DEMO_ITEMS = [
  { id: 'start', name: 'Start Game', icon: '🎮', tag: 'action' },
  { id: 'search', name: 'Search Web', icon: '🔍', tag: 'tool' },
  { id: 'music', name: 'Play Music', icon: '🎵', tag: 'media' },
  { id: 'camera', name: 'Camera AI', icon: '📷', tag: 'vision' },
  { id: 'timer', name: 'Set Timer', icon: '⏱️', tag: 'tool' },
  { id: 'rocket', name: 'Launch App', icon: '🚀', tag: 'action' },
  { id: 'code', name: 'Code IDE', icon: '💻', tag: 'dev' },
  { id: 'magic', name: 'Magic Glow', icon: '✨', tag: 'fx' }
];

// ==========================================
// 3. Geometry & Gesture Classification Math
// ==========================================

function euclideanDistance(p1, p2) {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  const dz = (p1.z || 0) - (p2.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function classifyGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;

  const wrist = landmarks[0];

  // Fingertips: Index=8, Middle=12, Ring=16, Pinky=20
  // Knuckles (PIP/MCP): Index=6, Middle=10, Ring=14, Pinky=18
  const indexExtended = euclideanDistance(landmarks[8], wrist) > euclideanDistance(landmarks[6], wrist);
  const middleExtended = euclideanDistance(landmarks[12], wrist) > euclideanDistance(landmarks[10], wrist);
  const ringExtended = euclideanDistance(landmarks[16], wrist) > euclideanDistance(landmarks[14], wrist);
  const pinkyExtended = euclideanDistance(landmarks[20], wrist) > euclideanDistance(landmarks[18], wrist);

  // Thumb extension
  const thumbTipToPinky = euclideanDistance(landmarks[4], landmarks[17]);
  const thumbIpToPinky = euclideanDistance(landmarks[3], landmarks[17]);
  const thumbExtended = thumbTipToPinky > thumbIpToPinky * 1.12;

  const fourFingersCurledCount = (!indexExtended ? 1 : 0) +
                                  (!middleExtended ? 1 : 0) +
                                  (!ringExtended ? 1 : 0) +
                                  (!pinkyExtended ? 1 : 0);

  const fourFingersExtendedCount = 4 - fourFingersCurledCount;

  // 1. Pointing: Only Index extended, others curled
  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'pointing';
  }

  // 2. Fist: 3 or 4 fingers curled & thumb not sticking out
  if ((fourFingersCurledCount >= 3 && !thumbExtended) || fourFingersCurledCount === 4) {
    return 'fist';
  }

  // 3. Thumbs Up: Thumb extended, all 4 fingers curled
  if (thumbExtended && fourFingersCurledCount === 4) {
    return 'thumbs_up';
  }

  // 4. Peace Sign: Index and Middle extended, Ring and Pinky curled
  if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
    return 'peace';
  }

  // 5. Love / Rock Sign: Thumb, Index, Pinky extended, Middle & Ring curled
  if (thumbExtended && indexExtended && pinkyExtended && !middleExtended && !ringExtended) {
    return 'love_rock';
  }

  // 6. Open Palm: 3 or more fingers extended
  if (fourFingersExtendedCount >= 3) {
    return 'open_palm';
  }

  return null;
}

// ==========================================
// 4. Gesture Stability & Dispatcher
// ==========================================

function processGestureStability(detectedGesture) {
  if (detectedGesture === currentCandidateGesture) {
    candidateFrameCount++;
  } else {
    currentCandidateGesture = detectedGesture;
    candidateFrameCount = 1;
  }

  if (candidateFrameCount >= STABILITY_THRESHOLD) {
    if (activeStableGesture !== detectedGesture) {
      activeStableGesture = detectedGesture;
      onStableGestureChanged(activeStableGesture);
    }
  }
}

function onStableGestureChanged(gesture) {
  if (gesture && GESTURE_DICTIONARY[gesture]) {
    const info = GESTURE_DICTIONARY[gesture];

    gestureBadgeIcon.textContent = info.icon;
    gestureBadgeText.textContent = info.label;
    gestureBadge.classList.remove('hidden');

    if (!isCountingDown) {
      statusElement.textContent = currentMode === 'airwrite' && gesture === 'pointing'
        ? '✍️ Drawing in the air (Index finger active)'
        : info.status;
      statusElement.className = 'status-text highlight';
    }

    if (currentMode === 'countdown') {
      if (gesture === 'fist' && !isCountingDown) {
        startCountdownSequence();
      }
      if (gesture === 'peace' && isCountingDown) {
        resetCountdownSequence('Countdown reset by Peace gesture');
      }
    }
  } else {
    gestureBadge.classList.add('hidden');
    if (!isCountingDown) {
      statusElement.textContent = currentMode === 'airwrite'
        ? 'Point index finger to draw in air'
        : 'Show your hand to the camera';
      statusElement.className = 'status-text';
    }
  }
}

// ==========================================
// 5. Countdown Sequence Engine
// ==========================================

function startCountdownSequence() {
  if (isCountingDown) return;
  isCountingDown = true;

  const sequence = ['3', '2', '1', 'GO!'];
  let stepIndex = 0;

  countdownContainer.classList.remove('hidden');
  statusElement.textContent = 'Gesture: Fist — triggering countdown';
  statusElement.className = 'status-text highlight';

  function showNextNumber() {
    if (!isCountingDown) return;

    if (stepIndex < sequence.length) {
      const val = sequence[stepIndex];
      countdownText.textContent = val;

      if (val === 'GO!') {
        countdownText.classList.add('go');
      } else {
        countdownText.classList.remove('go');
      }

      countdownText.classList.remove('bounce-in');
      void countdownText.offsetWidth;
      countdownText.classList.add('bounce-in');

      stepIndex++;
      countdownTimerId = setTimeout(showNextNumber, 800);
    } else {
      finishCountdown();
    }
  }

  showNextNumber();
}

function finishCountdown() {
  setTimeout(() => {
    countdownContainer.classList.add('hidden');
    countdownText.classList.remove('bounce-in');
    countdownText.classList.remove('go');
    isCountingDown = false;
    countdownTimerId = null;

    if (activeStableGesture && GESTURE_DICTIONARY[activeStableGesture]) {
      statusElement.textContent = GESTURE_DICTIONARY[activeStableGesture].status;
    } else {
      statusElement.textContent = 'Show your hand to the camera';
      statusElement.className = 'status-text';
    }
  }, 700);
}

function resetCountdownSequence(message) {
  if (countdownTimerId) {
    clearTimeout(countdownTimerId);
    countdownTimerId = null;
  }
  countdownContainer.classList.add('hidden');
  countdownText.classList.remove('bounce-in');
  countdownText.classList.remove('go');
  isCountingDown = false;
  if (message) {
    statusElement.textContent = message;
    statusElement.className = 'status-text highlight';
  }
}

// ==========================================
// 6. Air-Writing & Stroke Recognition Engine
// ==========================================

function handleAirWritingFrame(landmarks, detectedGesture) {
  if (!landmarks || landmarks.length < 21) {
    penPointer.classList.add('hidden');
    if (isPenDown) {
      endAirStroke();
    }
    return;
  }

  const indexTip = landmarks[8];
  const cWidth = drawCanvas.width || 640;
  const cHeight = drawCanvas.height || 480;
  
  // Direct raw coordinates for canvas drawing (Canvas has CSS transform: scaleX(-1))
  const rawX = indexTip.x * cWidth;
  const rawY = indexTip.y * cHeight;

  // Ultra-smooth Exponential Moving Average filter
  if (smoothedTipX === null) {
    smoothedTipX = rawX;
    smoothedTipY = rawY;
  } else {
    smoothedTipX = smoothedTipX * (1 - SMOOTH_ALPHA) + rawX * SMOOTH_ALPHA;
    smoothedTipY = smoothedTipY * (1 - SMOOTH_ALPHA) + rawY * SMOOTH_ALPHA;
  }

  // Position on-screen pen pointer cursor (mirrored relative to screen)
  const screenPercentX = (1 - (smoothedTipX / cWidth)) * 100;
  const screenPercentY = (smoothedTipY / cHeight) * 100;
  penPointer.style.left = `${screenPercentX}%`;
  penPointer.style.top = `${screenPercentY}%`;
  penPointer.classList.remove('hidden');

  // Check Open Palm hold for clearing canvas
  if (detectedGesture === 'open_palm') {
    if (!openPalmHoldStartTime) {
      openPalmHoldStartTime = Date.now();
    } else if (Date.now() - openPalmHoldStartTime > 1100) {
      clearAirDrawing();
      openPalmHoldStartTime = null;
      statusElement.textContent = '✨ Air canvas cleared by Open Palm gesture';
      statusElement.className = 'status-text highlight';
    }
  } else {
    openPalmHoldStartTime = null;
  }

  // Pen Down logic: Gesture is Pointing
  if (detectedGesture === 'pointing') {
    if (!isPenDown) {
      isPenDown = true;
      currentStrokePoints = [];
    }

    currentStrokePoints.push({ x: smoothedTipX, y: smoothedTipY, t: Date.now() });

    redrawAirCanvas();

    if (strokePauseTimer) clearTimeout(strokePauseTimer);
    strokePauseTimer = setTimeout(() => {
      if (isPenDown && currentStrokePoints.length > 5) {
        endAirStroke();
      }
    }, 450);

  } else if (isPenDown) {
    endAirStroke();
  }
}

function endAirStroke() {
  isPenDown = false;
  if (strokePauseTimer) {
    clearTimeout(strokePauseTimer);
    strokePauseTimer = null;
  }

  if (currentStrokePoints.length >= 6) {
    allStrokes.push([...currentStrokePoints]);
    recognizeAirCharacter(currentStrokePoints);
  }

  currentStrokePoints = [];
  redrawAirCanvas();
}

/**
 * 120 FPS Fast multi-pass glowing stroke rendering with Bezier spline curves
 */
function redrawAirCanvas() {
  drawCtx.clearRect(0, 0, drawCanvas.width || 640, drawCanvas.height || 480);

  const strokesToDraw = [...allStrokes];
  if (currentStrokePoints.length > 0) {
    strokesToDraw.push(currentStrokePoints);
  }

  if (strokesToDraw.length === 0) return;

  for (const stroke of strokesToDraw) {
    if (stroke.length < 2) continue;

    function createSmoothPath() {
      drawCtx.beginPath();
      drawCtx.moveTo(stroke[0].x, stroke[0].y);
      for (let i = 1; i < stroke.length - 1; i++) {
        const midX = (stroke[i].x + stroke[i + 1].x) / 2;
        const midY = (stroke[i].y + stroke[i + 1].y) / 2;
        drawCtx.quadraticCurveTo(stroke[i].x, stroke[i].y, midX, midY);
      }
      drawCtx.lineTo(stroke[stroke.length - 1].x, stroke[stroke.length - 1].y);
    }

    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';

    // Pass 1: Wide Deep Purple Ambient Glow
    createSmoothPath();
    drawCtx.strokeStyle = 'rgba(108, 60, 233, 0.25)';
    drawCtx.lineWidth = 16;
    drawCtx.stroke();

    // Pass 2: Electric Violet Mid Halo
    createSmoothPath();
    drawCtx.strokeStyle = 'rgba(142, 98, 255, 0.65)';
    drawCtx.lineWidth = 8;
    drawCtx.stroke();

    // Pass 3: Vivid Electric Cyan Core Stroke
    createSmoothPath();
    drawCtx.strokeStyle = '#00f5d4';
    drawCtx.lineWidth = 3.5;
    drawCtx.stroke();

    // Pass 4: Bright White Center Filament
    createSmoothPath();
    drawCtx.strokeStyle = '#ffffff';
    drawCtx.lineWidth = 1.2;
    drawCtx.stroke();
  }
}

function clearAirDrawing() {
  allStrokes = [];
  currentStrokePoints = [];
  smoothedTipX = null;
  smoothedTipY = null;
  drawCtx.clearRect(0, 0, drawCanvas.width || 640, drawCanvas.height || 480);
}

function recognizeAirCharacter(pts) {
  if (!pts || pts.length < 6) return;

  const cWidth = drawCanvas.width || 640;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  let totalLength = 0;

  for (let i = 0; i < pts.length; i++) {
    const screenX = (1 - (pts[i].x / cWidth)) * cWidth;
    minX = Math.min(minX, screenX);
    maxX = Math.max(maxX, screenX);
    minY = Math.min(minY, pts[i].y);
    maxY = Math.max(maxY, pts[i].y);
    if (i > 0) {
      const dx = pts[i].x - pts[i - 1].x;
      const dy = pts[i].y - pts[i - 1].y;
      totalLength += Math.sqrt(dx * dx + dy * dy);
    }
  }

  const width = Math.max(maxX - minX, 1);
  const height = Math.max(maxY - minY, 1);
  const screenStartPt = { x: (1 - (pts[0].x / cWidth)) * cWidth, y: pts[0].y };
  const screenEndPt = { x: (1 - (pts[pts.length - 1].x / cWidth)) * cWidth, y: pts[pts.length - 1].y };
  const startEndDist = Math.sqrt(Math.pow(screenEndPt.x - screenStartPt.x, 2) + Math.pow(screenEndPt.y - screenStartPt.y, 2));

  // Horizontal swipe right on screen -> Space
  if (width > 80 && height < 45 && screenEndPt.x > screenStartPt.x) {
    appendAirText(' ');
    showCandidateBadge('Space ␣', 95);
    return;
  }

  // Horizontal swipe left on screen -> Backspace
  if (width > 80 && height < 45 && screenEndPt.x < screenStartPt.x) {
    deleteAirTextChar();
    showCandidateBadge('Backspace ⌫', 95);
    return;
  }

  const isClosedLoop = startEndDist < Math.max(width, height) * 0.35 && totalLength > 110;

  let recognized = 'A';
  let confidence = 85;

  if (isClosedLoop) {
    recognized = 'O';
    confidence = 90;
  } else if (height > width * 2.1) {
    recognized = 'I';
    confidence = 92;
  } else if (width > height * 1.9) {
    recognized = 'T';
    confidence = 82;
  } else if (screenEndPt.y > screenStartPt.y && Math.abs(screenEndPt.x - screenStartPt.x) > width * 0.55) {
    recognized = 'V';
    confidence = 84;
  } else if (width > 35 && height > 35) {
    const midPt = pts[Math.floor(pts.length / 2)];
    if (midPt.y < minY + height * 0.4) {
      recognized = 'A';
      confidence = 88;
    } else if (screenStartPt.x > screenEndPt.x && midPt.y < maxY - height * 0.2) {
      recognized = 'C';
      confidence = 86;
    } else if (screenStartPt.y < midPt.y && screenEndPt.y < midPt.y) {
      recognized = 'U';
      confidence = 85;
    } else {
      recognized = 'S';
      confidence = 80;
    }
  }

  appendAirText(recognized);
  showCandidateBadge(recognized, confidence);
}

function showCandidateBadge(char, conf) {
  candidateChar.textContent = char;
  candidateConf.textContent = `${conf}%`;
  charCandidateBadge.classList.remove('hidden');

  setTimeout(() => {
    charCandidateBadge.classList.add('hidden');
  }, 2000);
}

function appendAirText(char) {
  airTextInput.value += char;
  updateDemoFilter(airTextInput.value);
}

function deleteAirTextChar() {
  airTextInput.value = airTextInput.value.slice(0, -1);
  updateDemoFilter(airTextInput.value);
}

function clearAirText() {
  airTextInput.value = '';
  updateDemoFilter('');
}

// ==========================================
// 7. Interactive Filter Showcase Grid
// ==========================================

function renderDemoItems(items) {
  demoItemsGrid.innerHTML = '';
  items.forEach(item => {
    const chip = document.createElement('div');
    chip.className = `demo-item-chip ${item.matched ? 'matched' : ''}`;
    chip.innerHTML = `
      <span class="demo-item-icon">${item.icon}</span>
      <span class="demo-item-name">${item.name}</span>
    `;
    chip.addEventListener('click', () => {
      airTextInput.value = item.name.split(' ')[0];
      updateDemoFilter(airTextInput.value);
    });
    demoItemsGrid.appendChild(chip);
  });
  filterCount.textContent = `${items.filter(i => i.matched).length || items.length} items`;
}

function updateDemoFilter(query) {
  const clean = query.trim().toLowerCase();
  const updated = DEMO_ITEMS.map(item => {
    const matched = clean.length > 0 && (
      item.name.toLowerCase().includes(clean) ||
      item.tag.toLowerCase().includes(clean) ||
      item.name.toLowerCase().startsWith(clean[0])
    );
    return { ...item, matched };
  });
  renderDemoItems(updated);
}

// ==========================================
// 8. 120 FPS High-Refresh Decoupled Render Loop
// ==========================================

/**
 * Native display refresh rate render loop (60Hz / 120Hz / 144Hz)
 */
function renderLoop() {
  requestAnimationFrame(renderLoop);

  // Monitor FPS Performance
  frameCount++;
  const now = performance.now();
  if (now - lastFpsUpdateTime >= 500) {
    currentFps = Math.round((frameCount * 1000) / (now - lastFpsUpdateTime));
    fpsBadge.textContent = `⚡ ${currentFps} FPS`;
    frameCount = 0;
    lastFpsUpdateTime = now;
  }

  // Adjust canvas dimensions if needed
  if (canvasElement.width !== videoElement.videoWidth && videoElement.videoWidth > 0) {
    canvasElement.width = videoElement.videoWidth;
    canvasElement.height = videoElement.videoHeight;
    drawCanvas.width = videoElement.videoWidth;
    drawCanvas.height = videoElement.videoHeight;
  }

  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

  // Smoothly interpolate landmarks at 120 FPS
  if (isHandPresent && targetLandmarks && targetLandmarks.length === 21) {
    if (!currentLandmarks || currentLandmarks.length !== 21) {
      currentLandmarks = targetLandmarks.map(p => ({ x: p.x, y: p.y, z: p.z }));
    } else {
      // Lerp each landmark for liquid smooth 120Hz motion
      for (let i = 0; i < 21; i++) {
        currentLandmarks[i].x += (targetLandmarks[i].x - currentLandmarks[i].x) * LANDMARK_LERP_SPEED;
        currentLandmarks[i].y += (targetLandmarks[i].y - currentLandmarks[i].y) * LANDMARK_LERP_SPEED;
        currentLandmarks[i].z += (targetLandmarks[i].z - currentLandmarks[i].z) * LANDMARK_LERP_SPEED;
      }
    }

    // 1. Draw Skeleton Connectors & Landmark Dots
    drawConnectors(canvasCtx, currentLandmarks, HAND_CONNECTIONS, {
      color: '#6c3ce9',
      lineWidth: 3
    });

    drawLandmarks(canvasCtx, currentLandmarks, {
      color: '#ffffff',
      fillColor: '#ffffff',
      lineWidth: 1,
      radius: 3
    });

    // 2. Air-Writing Pointer & Drawing
    if (currentMode === 'airwrite') {
      handleAirWritingFrame(currentLandmarks, activeStableGesture);
    } else {
      penPointer.classList.add('hidden');
    }

  } else {
    currentLandmarks = null;
    penPointer.classList.add('hidden');
  }
}

// MediaPipe Hands Results Callback
function onResults(results) {
  if (!loadingOverlay.classList.contains('fade-out')) {
    loadingOverlay.classList.add('fade-out');
  }

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    isHandPresent = true;
    targetLandmarks = results.multiHandLandmarks[0];

    const detected = classifyGesture(targetLandmarks);
    processGestureStability(detected);
  } else {
    isHandPresent = false;
    targetLandmarks = null;
    candidateFrameCount = 0;
    currentCandidateGesture = null;

    if (currentMode === 'airwrite' && isPenDown) {
      endAirStroke();
    }

    if (activeStableGesture !== null) {
      activeStableGesture = null;
      onStableGestureChanged(null);
    }
  }

  isProcessingFrame = false;
}

// ==========================================
// 9. Camera & MediaPipe Initialization
// ==========================================

function isMobileDevice() {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 680;
}

function initMediaPipe() {
  try {
    const isMob = isMobileDevice();

    handsInstance = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    handsInstance.setOptions({
      maxNumHands: 1,
      modelComplexity: isMob ? 0 : 1,
      minDetectionConfidence: 0.65,
      minTrackingConfidence: 0.65,
    });

    handsInstance.onResults(onResults);

    startCamera();

    // Start 120 FPS high-refresh decoupled render loop
    requestAnimationFrame(renderLoop);

  } catch (err) {
    console.error('MediaPipe Init Error:', err);
    handleCameraError(err);
  }
}

async function startCamera() {
  if (cameraStream) {
    try {
      cameraStream.getTracks().forEach(track => track.stop());
    } catch (e) {}
    cameraStream = null;
  }

  try {
    // Request highest possible camera frame rate (up to 120 FPS)
    const constraints = {
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 60, max: 120 },
        facingMode: facingMode
      },
      audio: false
    };

    cameraStream = await navigator.mediaDevices.getUserMedia(constraints);
    videoElement.srcObject = cameraStream;
    await videoElement.play();

    // Camera inference loop (non-blocking)
    async function processCameraStream() {
      if (videoElement.readyState >= 2 && !isProcessingFrame && handsInstance) {
        isProcessingFrame = true;
        try {
          await handsInstance.send({ image: videoElement });
        } catch (err) {
          isProcessingFrame = false;
        }
      }
      if (videoElement.srcObject) {
        requestAnimationFrame(processCameraStream);
      }
    }

    requestAnimationFrame(processCameraStream);

  } catch (err) {
    console.warn('Camera stream error:', err);
    handleCameraError(err);
  }
}

function handleCameraError(err) {
  loadingOverlay.classList.remove('fade-out');
  const errorMsg = "Camera access required. Please allow camera permissions to start.";
  loadingText.textContent = errorMsg;
  loadingText.style.color = "#ff6b81";

  const spinner = document.querySelector('.spinner');
  if (spinner) spinner.style.display = 'none';

  startCamBtn.classList.remove('hidden');
  statusElement.textContent = errorMsg;
  statusElement.className = 'status-text error';
}

// ==========================================
// 10. Event Listeners & Mode Switching
// ==========================================

modeBtnCountdown.addEventListener('click', () => {
  currentMode = 'countdown';
  modeBtnCountdown.classList.add('active');
  modeBtnCountdown.setAttribute('aria-pressed', 'true');
  modeBtnAirwrite.classList.remove('active');
  modeBtnAirwrite.setAttribute('aria-pressed', 'false');

  airwritePanel.classList.add('hidden');
  clearCanvasBtn.classList.add('hidden');
  penPointer.classList.add('hidden');
  statusElement.textContent = 'Countdown Mode: Show Fist to start';
});

modeBtnAirwrite.addEventListener('click', () => {
  currentMode = 'airwrite';
  modeBtnAirwrite.classList.add('active');
  modeBtnAirwrite.setAttribute('aria-pressed', 'true');
  modeBtnCountdown.classList.remove('active');
  modeBtnCountdown.setAttribute('aria-pressed', 'false');

  airwritePanel.classList.remove('hidden');
  clearCanvasBtn.classList.remove('hidden');
  statusElement.textContent = 'Air-Write Mode: Point index finger to write';
});

flipCamBtn.addEventListener('click', () => {
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  startCamera();
});

clearCanvasBtn.addEventListener('click', () => {
  clearAirDrawing();
});

startCamBtn.addEventListener('click', () => {
  startCamBtn.classList.add('hidden');
  loadingText.textContent = "Starting camera...";
  loadingText.style.color = "#cfcfe6";
  const spinner = document.querySelector('.spinner');
  if (spinner) spinner.style.display = 'block';
  startCamera();
});

btnSpace.addEventListener('click', () => appendAirText(' '));
btnBackspace.addEventListener('click', () => deleteAirTextChar());
btnClearText.addEventListener('click', () => clearAirText());

manualTriggerBtn.addEventListener('click', () => {
  startCountdownSequence();
});

manualResetBtn.addEventListener('click', () => {
  resetCountdownSequence('Sequence reset manually');
});

window.addEventListener('DOMContentLoaded', () => {
  renderDemoItems(DEMO_ITEMS);
  initMediaPipe();
});
