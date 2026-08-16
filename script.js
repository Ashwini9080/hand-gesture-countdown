/**
 * Hand Gesture Countdown & Multi-Gesture Recognition App
 * Uses MediaPipe Hands & CameraUtils for client-side real-time tracking
 */

// DOM Elements
const videoElement = document.getElementById('webcam');
const canvasElement = document.getElementById('canvas');
const canvasCtx = canvasElement.getContext('2d');
const statusElement = document.getElementById('status');
const gestureBadge = document.getElementById('gesture-badge');
const gestureBadgeIcon = document.getElementById('gesture-badge-icon');
const gestureBadgeText = document.getElementById('gesture-badge-text');
const countdownContainer = document.getElementById('countdown');
const countdownText = document.getElementById('countdown-text');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');

// State Variables
let isCountingDown = false;
let countdownTimerId = null;
let currentCandidateGesture = null;
let candidateFrameCount = 0;
let activeStableGesture = null;
const STABILITY_THRESHOLD = 8; // Require 8 consecutive frames for stability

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
    label: 'Pointing — Select',
    status: 'Gesture: Pointing — Select'
  },
  love_rock: {
    icon: '🤟',
    label: 'Love / Rock Sign',
    status: 'Gesture: Love / Rock Sign'
  }
};

/**
 * Calculate 3D Euclidean distance between two MediaPipe landmarks
 */
function euclideanDistance(p1, p2) {
  const dx = p1.x - p2.x;
  const dy = p1.y - p2.y;
  const dz = (p1.z || 0) - (p2.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Classify hand gesture based on 21 landmarks
 * Returns gesture key string or null if unclassified
 */
function classifyGesture(landmarks) {
  if (!landmarks || landmarks.length < 21) return null;

  const wrist = landmarks[0];

  // Key landmark indices:
  // Fingertips: Index=8, Middle=12, Ring=16, Pinky=20
  // Knuckles (PIP/MCP): Index=6, Middle=10, Ring=14, Pinky=18
  const indexExtended = euclideanDistance(landmarks[8], wrist) > euclideanDistance(landmarks[6], wrist);
  const middleExtended = euclideanDistance(landmarks[12], wrist) > euclideanDistance(landmarks[10], wrist);
  const ringExtended = euclideanDistance(landmarks[16], wrist) > euclideanDistance(landmarks[14], wrist);
  const pinkyExtended = euclideanDistance(landmarks[20], wrist) > euclideanDistance(landmarks[18], wrist);

  // Thumb analysis:
  // Thumb tip is 4, IP is 3, MCP is 2, Pinky MCP is 17
  // Compare distance from thumb tip to pinky base vs thumb IP to pinky base
  const thumbTipToPinky = euclideanDistance(landmarks[4], landmarks[17]);
  const thumbIpToPinky = euclideanDistance(landmarks[3], landmarks[17]);
  const thumbExtended = thumbTipToPinky > thumbIpToPinky * 1.15;

  const fourFingersCurledCount = (!indexExtended ? 1 : 0) +
                                  (!middleExtended ? 1 : 0) +
                                  (!ringExtended ? 1 : 0) +
                                  (!pinkyExtended ? 1 : 0);

  const fourFingersExtendedCount = 4 - fourFingersCurledCount;

  // 1. Fist: 3 or 4 fingers curled & thumb not sticking far out
  if (fourFingersCurledCount >= 3 && !thumbExtended) {
    return 'fist';
  }
  if (fourFingersCurledCount === 4) {
    return 'fist';
  }

  // 2. Thumbs Up: Thumb extended, all 4 fingers curled
  if (thumbExtended && fourFingersCurledCount === 4) {
    return 'thumbs_up';
  }

  // 3. Peace Sign: Index and Middle extended, Ring and Pinky curled
  if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
    return 'peace';
  }

  // 4. Pointing: Only Index extended, Middle, Ring, Pinky curled
  if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
    return 'pointing';
  }

  // 5. Love / Rock Sign: Thumb, Index, Pinky extended, Middle & Ring curled
  if (thumbExtended && indexExtended && pinkyExtended && !middleExtended && !ringExtended) {
    return 'love_rock';
  }

  // 6. Open Palm: 3 or more fingers extended (or all extended)
  if (fourFingersExtendedCount >= 3) {
    return 'open_palm';
  }

  return null;
}

/**
 * Handle gesture stability debouncing and triggers
 */
function processGestureStability(detectedGesture) {
  if (detectedGesture === currentCandidateGesture) {
    candidateFrameCount++;
  } else {
    currentCandidateGesture = detectedGesture;
    candidateFrameCount = 1;
  }

  // Only apply when gesture is stable for STABILITY_THRESHOLD frames
  if (candidateFrameCount >= STABILITY_THRESHOLD) {
    if (activeStableGesture !== detectedGesture) {
      activeStableGesture = detectedGesture;
      onStableGestureChanged(activeStableGesture);
    }
  }
}

/**
 * Triggered whenever a gesture is stably recognized
 */
function onStableGestureChanged(gesture) {
  if (gesture && GESTURE_DICTIONARY[gesture]) {
    const info = GESTURE_DICTIONARY[gesture];

    // Show and update gesture badge
    gestureBadgeIcon.textContent = info.icon;
    gestureBadgeText.textContent = info.label;
    gestureBadge.classList.remove('hidden');

    // Update status text if not actively counting down
    if (!isCountingDown) {
      statusElement.textContent = info.status;
      statusElement.className = 'status-text highlight';
    }

    // Trigger Countdown on Fist
    if (gesture === 'fist' && !isCountingDown) {
      startCountdownSequence();
    }

    // Peace Sign can reset an in-progress countdown
    if (gesture === 'peace' && isCountingDown) {
      resetCountdownSequence('Countdown reset by Peace gesture');
    }
  } else {
    // Unrecognized or transitional gesture
    gestureBadge.classList.add('hidden');
    if (!isCountingDown) {
      statusElement.textContent = 'Show your hand to the camera';
      statusElement.className = 'status-text';
    }
  }
}

/**
 * Cinematic 3-2-1-GO! Countdown Animation Sequence
 */
function startCountdownSequence() {
  if (isCountingDown) return;
  isCountingDown = true;

  const sequence = ['3', '2', '1', 'GO!'];
  let stepIndex = 0;

  countdownContainer.classList.remove('hidden');
  statusElement.textContent = 'Gesture: Fist — triggering countdown';
  statusElement.className = 'status-text highlight';

  function showNextNumber() {
    if (!isCountingDown) return; // In case reset mid-way

    if (stepIndex < sequence.length) {
      const val = sequence[stepIndex];
      countdownText.textContent = val;

      // Retrigger bouncy animation
      countdownText.classList.remove('bounce-in');
      void countdownText.offsetWidth; // Trigger DOM reflow
      countdownText.classList.add('bounce-in');

      stepIndex++;
      countdownTimerId = setTimeout(showNextNumber, 800);
    } else {
      // Countdown completed
      finishCountdown();
    }
  }

  showNextNumber();
}

/**
 * Cleanly finish countdown sequence and release lock
 */
function finishCountdown() {
  setTimeout(() => {
    countdownContainer.classList.add('hidden');
    countdownText.classList.remove('bounce-in');
    isCountingDown = false;
    countdownTimerId = null;

    if (activeStableGesture && GESTURE_DICTIONARY[activeStableGesture]) {
      statusElement.textContent = GESTURE_DICTIONARY[activeStableGesture].status;
    } else {
      statusElement.textContent = 'Show your hand to the camera';
      statusElement.className = 'status-text';
    }
  }, 600);
}

/**
 * Reset countdown sequence if interrupted (e.g. via Peace Sign)
 */
function resetCountdownSequence(message) {
  if (countdownTimerId) {
    clearTimeout(countdownTimerId);
    countdownTimerId = null;
  }
  countdownContainer.classList.add('hidden');
  countdownText.classList.remove('bounce-in');
  isCountingDown = false;
  if (message) {
    statusElement.textContent = message;
    statusElement.className = 'status-text highlight';
  }
}

/**
 * MediaPipe Hands Results Callback (Executed every camera frame)
 */
function onResults(results) {
  // Hide loading spinner on first valid frame receipt
  if (!loadingOverlay.classList.contains('fade-out')) {
    loadingOverlay.classList.add('fade-out');
  }

  // Adjust canvas drawing size to match video feed aspect ratio
  if (canvasElement.width !== videoElement.videoWidth && videoElement.videoWidth > 0) {
    canvasElement.width = videoElement.videoWidth;
    canvasElement.height = videoElement.videoHeight;
  }

  // Clear previous frame drawing
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    const handLandmarks = results.multiHandLandmarks[0];

    // 1. Draw hand skeleton overlay
    // Connections: Accent Purple (#6c3ce9), width: 3px
    drawConnectors(canvasCtx, handLandmarks, HAND_CONNECTIONS, {
      color: '#6c3ce9',
      lineWidth: 3
    });

    // Landmarks: White dots, radius: 3px
    drawLandmarks(canvasCtx, handLandmarks, {
      color: '#ffffff',
      fillColor: '#ffffff',
      lineWidth: 1,
      radius: 3
    });

    // 2. Classify gesture and process stability
    const detected = classifyGesture(handLandmarks);
    processGestureStability(detected);
  } else {
    // No hand visible
    candidateFrameCount = 0;
    currentCandidateGesture = null;
    if (activeStableGesture !== null) {
      activeStableGesture = null;
      onStableGestureChanged(null);
    }
  }

  canvasCtx.restore();
}

/**
 * Initialize MediaPipe Hands & Camera feed
 */
function initMediaPipe() {
  try {
    const hands = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });

    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.7,
      minTrackingConfidence: 0.7,
    });

    hands.onResults(onResults);

    // Initialize Camera Utility
    const camera = new Camera(videoElement, {
      onFrame: async () => {
        await hands.send({ image: videoElement });
      },
      width: 640,
      height: 480
    });

    camera.start().catch((err) => {
      console.error('Camera access error:', err);
      handleCameraError(err);
    });

  } catch (err) {
    console.error('MediaPipe initialization error:', err);
    handleCameraError(err);
  }
}

/**
 * Handle Camera and Initialization Errors Gracefully
 */
function handleCameraError(err) {
  loadingOverlay.classList.remove('fade-out');
  const errorMsg = "Camera access is required for this demo — please allow camera permission and reload.";
  loadingText.textContent = errorMsg;
  loadingText.style.color = "#ff6b81";
  
  const spinner = document.querySelector('.spinner');
  if (spinner) spinner.style.display = 'none';

  statusElement.textContent = errorMsg;
  statusElement.className = 'status-text error';
}

// Start application when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
  initMediaPipe();
});
