# AntiGravity Build Prompt — Hand Gesture Countdown App (Detailed Spec)

## What You Are Building
A single-page web application that turns on the user's webcam, watches their hand in real time, and plays a glowing "3-2-1-GO!" countdown animation the moment the user closes their open hand into a fist. This is meant to look premium and cinematic on screen — it will be screen-recorded for short-form video content (Instagram Reels / YouTube Shorts), so visual polish matters as much as functionality.

Explain your plan back before coding, then build it exactly as specified below. Do not substitute a different hand-tracking library, animation library, or layout without asking first.

---

## Step 1: Project Setup
- Create a plain HTML/CSS/JavaScript project (no framework needed — this must run by simply opening `index.html` in a browser, or being deployed as a static site).
- Three files: `index.html`, `style.css`, `script.js`. Keep them separate, not inline.
- No backend, no API keys, no build step required. Everything runs client-side in the browser.

---

## Step 2: Page Layout (HTML structure)
Build this exact structure inside `index.html`:

1. A page `<h1>` title at the top: "Hand Gesture Countdown" with the word "Countdown" styled in the accent color.
2. A centered container called the **"stage"** — this holds the camera feed. It must be:
   - Roughly 640px wide (but responsive — shrink on smaller screens, max-width 92% of viewport)
   - 4:3 aspect ratio
   - Rounded corners (16px radius)
   - A glowing purple border/box-shadow around it (this is the visual centerpiece)
3. Inside the stage, layer these on top of each other (stacked using CSS position: absolute):
   - A `<video>` element showing the live webcam feed
   - A `<canvas>` element on top of the video, used to draw the hand-tracking skeleton (lines connecting finger joints)
   - A `<div id="countdown">` positioned dead-center, for the big countdown number/text — starts invisible
4. Below the stage, a small status text line (`<div id="status">`) that tells the user what's happening step by step (see Step 5 for exact wording).

---

## Step 3: Visual Styling (style.css) — Be Exact
- **Background:** near-black, `#0a0a12`
- **Accent color:** purple/violet, `#6c3ce9` — used for the stage glow, countdown text glow, and the word "Countdown" in the title
- **Font:** clean modern sans-serif (system font stack or 'Segoe UI' is fine)
- **Video mirroring:** the video and canvas must be mirrored horizontally (`transform: scaleX(-1)`) so it behaves like a selfie camera — this is important, don't skip it
- **Stage glow:** `box-shadow: 0 0 60px rgba(108, 60, 233, 0.35)` with a `1px solid rgba(108, 60, 233, 0.4)` border
- **Countdown text:** very large (130-150px), bold (font-weight 800), white color, with a double text-shadow glow using the accent color so it "pops" against the dark background
- **Status text:** smaller (14px), muted purple-gray color, centered below the stage
- Whole page should be vertically and horizontally centered, full viewport height, no scrolling needed

---

## Step 4: Hand Tracking Setup (script.js)
Use **MediaPipe Hands**, loaded via these exact CDN script tags in `index.html` (add before your own `script.js`):
```html
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js" crossorigin="anonymous"></script>
<script src="https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js" crossorigin="anonymous"></script>
```

Configure MediaPipe Hands with these exact settings:
```javascript
const hands = new Hands({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
});

hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7,
});
```

Start the camera using MediaPipe's `Camera` utility, feeding frames into `hands.send()`, at roughly 640x480 resolution.

---

## Step 5: Gesture Detection Logic — Exact Algorithm
MediaPipe returns 21 hand landmarks per detected hand, indexed 0-20. Landmark 0 is the wrist. Use these specific landmark indices:
- Fingertips: index=8, middle=12, ring=16, pinky=20
- Corresponding lower knuckles: index=6, middle=10, ring=14, pinky=18

**Logic for detecting a FIST:**
For each of the 4 fingers, calculate the distance from the fingertip to the wrist, and the distance from that finger's lower knuckle to the wrist. If the fingertip is CLOSER to the wrist than the knuckle is, that finger counts as "curled." If 3 or more of the 4 fingers are curled, classify the gesture as a fist.

**Logic for detecting an OPEN PALM:**
Same comparison, but the opposite: if the fingertip is FARTHER from the wrist than the knuckle, that finger counts as "extended." If 3 or more fingers are extended, classify as an open palm.

Use simple Euclidean distance (straight-line distance using x, y, and z coordinates of each landmark point) for all comparisons.

**Stability requirement (important — prevents false triggers):**
Do not trigger the countdown the instant a fist is detected. Track how many consecutive frames the same gesture has been detected. Only trigger the countdown once the fist gesture has been stable for at least 8 consecutive frames. Reset this counter whenever the detected gesture changes.

**Status text updates (show these exact states to the user):**
- No hand visible: "Show your hand to the camera"
- Hand visible, open palm: "Gesture: Open Palm — make a fist to trigger"
- Hand visible, fist detected and stabilizing/triggering: "Gesture: Fist — triggering countdown"

---

## Step 6: Hand Skeleton Drawing
On every frame where a hand is detected, draw the skeleton onto the canvas overlay using MediaPipe's drawing utilities:
- Connections (lines between joints): accent purple color (`#6c3ce9`), 3px line width
- Individual landmark points (dots): white color, small radius (~3px)
This must be redrawn every frame and cleared before each redraw so it tracks the hand smoothly without leaving trails.

---

## Step 7: Countdown Animation — Exact Sequence
When a stable fist is confirmed:
1. Show the countdown container is not already mid-animation (don't allow overlapping countdowns — use a boolean flag/lock)
2. Display these values in order, one at a time: `"3"`, `"2"`, `"1"`, `"GO!"`
3. Each value should appear with:
   - Starting state: invisible, scaled down slightly (e.g., scale 0.5)
   - Animate to: fully visible, scaled slightly up (e.g., scale 1.1), using a bouncy/spring easing curve
   - Timing: roughly 250ms for the fade-in, held on screen for a total of ~800ms per number before moving to the next
4. After "GO!" finishes its display duration, fade the countdown container back to invisible and release the lock so a new fist gesture can trigger another countdown

You may implement this with plain CSS transitions triggered via JavaScript class toggling, or with GSAP if you prefer smoother easing — either is acceptable, but the bounce/spring feel on entrance is required.

---

## Step 7.5: Gesture Meaning Display (multi-gesture support)
Beyond just fist/open-palm for the countdown trigger, add a **gesture dictionary** system: each recognized hand gesture maps to a specific label/symbol/meaning that appears on screen the instant that gesture is detected. This makes the demo feel like a real "gesture recognition" showcase, not just a single countdown trigger.

**Gestures to detect and their displayed meaning (build a lookup table for these):**
- ✊ Fist → label: "Fist — Start Countdown" (also still triggers the countdown as before)
- ✋ Open Palm → label: "Open Palm — Ready"
- 👍 Thumbs Up → label: "Thumbs Up — Yes / Confirm"
- ✌️ Peace Sign (index + middle extended, others curled) → label: "Peace — Reset"
- 👆 Pointing (only index finger extended) → label: "Pointing — Select"
- 🤟 Optional extra: pinky + index + thumb extended → label: "Love / Rock Sign"

**How each gesture should be detected (extend the existing landmark comparison approach):**
- Determine each of the 5 fingers' state individually (extended or curled) using the same tip-vs-knuckle distance comparison already used for fist/open-palm, but now check each finger separately instead of only counting how many are curled overall. Thumb needs its own check since it moves sideways, not up/down — compare the thumb tip (landmark 4) horizontal distance from the palm rather than vertical.
- Once you have each finger's individual state (5 booleans: thumb, index, middle, ring, pinky), match that combination against the gesture dictionary below:
  - All 5 curled → Fist
  - All 5 extended → Open Palm
  - Only thumb extended → Thumbs Up
  - Only index + middle extended → Peace Sign
  - Only index extended → Pointing
  - Only thumb + index + pinky extended → Love/Rock Sign
- If the current finger combination doesn't match any known pattern, show no label (or "Gesture not recognized") rather than guessing.

**On-screen display for the meaning:**
- Add a new small pill/badge element positioned near the top of the camera stage (not overlapping the big countdown number), e.g. `<div id="gesture-label">`.
- Style: rounded pill shape, semi-transparent dark background, accent-purple border, white text, small icon/emoji + label text together (e.g., "✌️ Peace — Reset").
- It should fade in when a new gesture is confirmed (same stability check as before — hold for ~8 frames before switching the label, to avoid flickering between labels as fingers move).
- When no gesture matches, hide this badge (fade out).
- This label system runs independently of the countdown — the countdown still only fires specifically on the Fist gesture. Other gestures just display their meaning without triggering the countdown animation (unless you want Peace Sign to reset an in-progress countdown — implement that too if straightforward).

This turns the app from "one gesture, one action" into a small live gesture-recognition showcase, which is more interesting to show off on camera.

---

## Step 8: Edge Cases to Handle
- If the user denies camera permission, replace the status text with a clear message: "Camera access is required for this demo — please allow camera permission and reload."
- If no hand is detected for a while, don't leave a stale skeleton drawn on the canvas — clear it.
- Don't let the countdown re-trigger while it's already playing, even if the user re-forms a fist mid-sequence.

---

## Step 9: Final Deliverable Checklist
Before considering this done, confirm:
- [ ] Camera feed displays mirrored, inside the glowing rounded stage
- [ ] Hand skeleton overlay tracks smoothly in real time
- [ ] Open palm and fist are both correctly detected and reflected in status text
- [ ] At least 4-5 distinct gestures (fist, open palm, thumbs up, peace, pointing) each show their own labeled meaning badge on screen when detected
- [ ] Fist held steady for ~8 frames reliably triggers the countdown, not sooner
- [ ] Countdown plays 3 → 2 → 1 → GO! with bounce/glow animation, then resets cleanly
- [ ] Works in Chrome at minimum; graceful message shown if camera permission is denied
- [ ] No console errors during normal use

---

## What NOT To Do
- Do not add a backend server or API — this must be fully client-side.
- Do not use a different hand-tracking library (e.g., TensorFlow.js handpose) unless MediaPipe genuinely fails to load — ask first if you hit that issue.
- Do not skip the video mirroring step — an unmirrored camera feels wrong and confusing to use.
- Do not make the countdown trigger instantly on first fist detection — the stability/frame-count check is required to avoid flicker-triggering.
