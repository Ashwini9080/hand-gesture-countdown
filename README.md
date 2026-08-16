# 🖐️ Hand Gesture Countdown & Multi-Gesture Showcase App

A real-time, client-side web application built with **HTML5**, **Vanilla CSS**, **JavaScript**, and **MediaPipe Hands**. It tracks hand landmarks via your webcam, recognizes multiple hand gestures, and triggers a glowing cinematic **"3-2-1-GO!"** countdown when you hold a fist gesture.

---

## ✨ Features

- **Live Hand Skeleton Overlay**: 21 MediaPipe hand landmarks tracked in real time with purple joint connectors and white landmark points.
- **Cinematic Countdown**: Making a steady fist (held for 8 frames) triggers a bouncy, glowing **3 → 2 → 1 → GO!** animation sequence.
- **Multi-Gesture Recognition Badge**:
  - ✊ **Fist**: Start Countdown
  - ✋ **Open Palm**: Ready status
  - 👍 **Thumbs Up**: Yes / Confirm
  - ✌️ **Peace Sign**: Reset in-progress countdown
  - 👆 **Pointing**: Select
  - 🤟 **Love / Rock Sign**: Love / Rock Sign
- **Smooth Aesthetics**: Near-black theme (`#0a0a12`), glowing purple stage centerpiece (`#6c3ce9`), selfie mirroring (`transform: scaleX(-1)`), and responsive layout.
- **100% Client-Side**: No backend or API keys required.

---

## 🚀 Getting Started

### 1. Clone the repository
```bash
git clone https://github.com/Ashwini9080/hand-gesture-countdown.git
cd hand-gesture-countdown
```

### 2. Run locally
You can serve the directory using any static web server:

**Using Python:**
```bash
python -m http.server 8000
```

**Using Node / npx:**
```bash
npx serve .
```

Open **`http://localhost:8000`** in Google Chrome or Microsoft Edge and grant camera permissions when prompted.

---

## 🛠️ Built With
- [MediaPipe Hands](https://developers.google.com/mediapipe/solutions/vision/hand_landmarker)
- HTML5 & Canvas API
- CSS3 (Vanilla CSS with keyframe animations)
- Vanilla JavaScript
