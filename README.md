# 🖐️ Hand Gesture Countdown & Air-Writing AI Showcase

A modern, high-production web application built with **HTML5**, **Vanilla CSS**, **JavaScript**, and **MediaPipe Hands**. Tracks 21 hand landmarks in real-time, recognizes multi-gesture states, triggers cinematic **"3-2-1-GO!"** countdowns, and features an **AI Air-Writing / Air-Typing engine**.

---

## ✨ Key Features

- **⏱️ Cinematic 3-2-1-GO! Countdown:** Making a steady fist (held for 8 frames) triggers a glowing, spring-animated countdown sequence.
- **✍️ AI Air-Writing & Air-Typing Mode:**
  - Point your index finger to write letters, digits, or draw shapes in the air with a glowing neon trail.
  - Automatic stroke segmentation when you pause (~500ms) or release the pen gesture.
  - On-device stroke classification and character recognition.
  - Swipe Right for Space (`␣`), Swipe Left for Backspace (`⌫`), and Open Palm (hold 1.2s) to clear canvas.
  - Interactive Smart Filter showcase that filters items in real time as you air-type.
- **🖐️ Multi-Gesture Recognition Dictionary:**
  - ✊ **Fist:** Start Countdown
  - ✋ **Open Palm:** Ready / Hold to Clear
  - 👍 **Thumbs Up:** Yes / Confirm
  - ✌️ **Peace Sign:** Reset in-progress countdown
  - 👆 **Pointing:** Air Pen Active (draws trail)
  - 🤟 **Love / Rock Sign:** Showcase gesture
- **📱 Full Mobile Support & Camera Controls:**
  - Front / Back camera switching (🔄 flip button).
  - Responsive 4:3 stage container with touch-optimized controls (≥44px tap targets).
  - Automatic model complexity scaling (`0` for mobile performance, `1` for desktop accuracy).
  - Tap-to-start camera initialization for iOS Safari & Android Chrome.
- **🎨 Dark Neon Aesthetic:**
  - Near-black `#0a0a12` background with electric purple `#6c3ce9` and neon cyan `#00f5d4` accents.
  - Live mirrored selfie view (`scaleX(-1)`) with smooth skeleton overlay.
  - 100% client-side, zero backend or API keys required.

---

## 🚀 Getting Started

### 1. Run Locally
You can serve the directory with any static web server:

**Using Python:**
```bash
python -m http.server 8000
```

**Using Node / npx:**
```bash
npx serve .
```

Open **`http://localhost:8000`** in Google Chrome, Microsoft Edge, or Safari, and allow camera permissions when prompted.

---

## 🛠️ Built With
- [MediaPipe Hands](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker)
- HTML5 Canvas & Video API
- Vanilla CSS3 (Custom keyframe animations & Glassmorphism)
- Vanilla JavaScript (ES6+)
