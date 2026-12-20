# AirCanvas | AI Virtual Drawing

**Developed by Yogesh Srivastava**

[Live demo](https://yogesh-dev02.github.io/AI-Virtual-Drawing/) · [GitHub repository](https://github.com/Yogesh-dev02/AI-Virtual-Drawing)

A browser-based computer vision drawing studio. AirCanvas turns index-finger position and a thumb–index pinch into digital brush strokes, using Google's pretrained MediaPipe Hand Landmarker model. No paid API or backend is required.

## Features

- Live webcam-based hand landmark detection and mirrored cursor
- Pinch-to-draw or erase; release to hover
- Mouse, stylus and touchscreen drawing without a camera
- Pen, eraser, eight preset colors, custom color, brush size and paper backgrounds
- Undo, redo, undoable canvas clearing, and keyboard shortcuts
- 1200 × 800 PNG artwork download (camera footage is not included)
- Camera stop control; local processing of camera frames
- Responsive dark studio interface

## Run on Windows (VS Code)

1. Extract the ZIP to a folder, then open the AI-Virtual-Drawing folder in VS Code.
2. If Python is not installed, install Python 3 from https://www.python.org/downloads/.
3. Open Terminal in VS Code (Terminal → New Terminal). Run:

   ```powershell
   python -m http.server 8000
   ```

   If your computer uses the Python launcher instead, run `py -m http.server 8000`.
4. Open **http://localhost:8000** in Chrome or Edge.
5. Click **Start camera** and choose Allow when asked. Internet access is needed to download MediaPipe's JavaScript, WASM runtime and pretrained model.
6. Hold your hand in front of the webcam. Move your index finger to position the cursor, pinch your thumb against it to draw and release to stop drawing. Select Eraser to erase while pinching.
7. Click **Export PNG** to save your artwork. Click **Stop camera** to release the camera.

Alternatively, use the VS Code Live Server extension (serve the folder at localhost).
Don't open index.html directly by double-clicking it: JS modules or camera permissions may be restricted on file:// URLs.

## How it works

1. The user explicitly enables the webcam through the browser.
2. The MediaPipe Hand Landmarker receives successive video frames and estimates 21 landmarks of one detected hand.
3. The application calculates the distance between thumb tip (4) and index tip (8), divided by palm width between landmarks 5 and 17. Hysteresis avoids flickering between drawing and hovering.
4. The index tip is mirrored and mapped into the canvas coordinate space; exponential smoothing reduces jitter.
5. Pinching starts or extends a vector stroke rendered on the HTML canvas. Releasing ends the stroke. The eraser removes alpha instead of drawing white, so it works with every background.
6. PNG export composites the selected background and drawing onto an offscreen canvas.

```text
Webcam → MediaPipe Hand Landmarker → 21 hand landmarks
                 ↓
    Pinch classification + coordinate mapping
                 ↓
       Smoothing + stroke rendering → PNG
```

## Project structure

```text
AI-Virtual-Drawing/
├── index.html            Studio interface
├── styles.css            Responsive styling
├── app.js                Camera, drawing, controls and export
├── gesture.mjs           Pinch geometry and smoothing
├── tests/
│   └── gesture.test.mjs  Unit tests
└── README.md             Guide
```

## Technologies

HTML5 Canvas, CSS, JavaScript ES modules, MediaPipe Tasks Vision (0.10.14) and a pretrained Hand Landmarker model. The app loads AI runtime/model assets from jsDelivr and Google Cloud Storage. Camera frames are passed directly to the local detector, not uploaded by this application. The remote services may receive ordinary asset-request metadata.

Documentation: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js

## Tests

With Node.js 20+ installed, run:

```bash
node --test tests/gesture.test.mjs
```

## Deployment (GitHub Pages)

Create a new repository, for example `AI-Virtual-Drawing`. Upload the project contents (index.html at the repository root), then Settings → Pages → Deploy from a branch → main → /(root). Once Pages provides an HTTPS URL, open it and allow camera permissions. Model resources still need an internet connection.

## Troubleshooting

- **Permission denied:** enable camera permission for the localhost/HTTPS origin in your browser.
- **Camera unavailable:** close any other application using your camera and retry.
- **Model could not load:** check internet access to jsDelivr and Google model storage; try Chrome or Edge. Mouse mode remains available.
- **Hand not detected:** use bright, even lighting and show your whole hand. Avoid placing it too close to the screen.
- **Unexpected strokes:** release the pinch completely between strokes, or move more slowly.
- This is a learning prototype, not a trained-from-scratch model. Accuracy varies with hardware, lighting and hand position. Actual webcam performance must be tested on your device.

## Portfolio description

AirCanvas — AI-powered virtual drawing web application that transforms real-time hand gestures into digital artwork using computer vision, MediaPipe and HTML5 Canvas.
