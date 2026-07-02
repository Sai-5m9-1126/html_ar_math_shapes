# ShapeLab AR – Teacher App

An interactive Augmented Reality (AR) teaching tool that helps educators demonstrate area, perimeter, and composite shapes using real classroom objects with QR codes. The app overlays virtual shape graphics on the camera view, replacing physical shapes with interactive digital counterparts.

---

## ✨ Features

- **Augmented Reality Scanner** – Point your phone’s camera at printed QR codes placed on physical shape objects (circle, rectangle, square, triangle). The app detects the code and draws a colourful virtual shape directly over the real object, showing its area and perimeter.
- **2D Workspace** – All scanned shapes are also added to a separate canvas where you can drag them, switch between **Together** (composite grouping) and **Far Apart** (individual comparison) modes, and view live totals for combined area and perimeter.
- **Built‑in Activities** – Six ready‑to‑use lesson plans with step‑by‑step instructions, covering area, perimeter, composite shapes, and comparisons. Teachers can expand/collapse steps during class.
- **Interactive Controls** – Start/stop the camera, clear the overlay, add demo shapes, and manage the workspace with simple buttons.
- **Responsive Design** – Optimised for mobile phones and tablets, with touch support for dragging shapes.

---

## 📚 For Teachers – How to Use

### 1. Prepare Physical Shapes
- Print QR codes using the format described below.
- Attach each QR code to a real‑world object (e.g., a circular lid, a rectangular book, a square tile, a triangular wedge).

### 2. Open the App
- Load the `index.html` file in a modern browser on your phone or tablet.
- Grant camera permissions when prompted.

### 3. Scan a Shape
- Tap **“Start AR Camera”** (the app may auto‑start).
- Point the camera at a QR code. The app will:
  - Detect the code.
  - Draw a virtual shape on top of the physical object in the camera view.
  - Add the same shape to the 2D workspace (accessible via the **Workspace** tab).

### 4. Explore Measurements
- In the AR view, each virtual shape displays its **area** and **perimeter**.
- In the **Workspace** tab, you can:
  - **Drag** shapes to rearrange them.
  - Toggle **Together** (shapes are grouped to show total composite area) or **Far Apart** (shapes are separated for individual comparison).
  - View real‑time **Total Area**, **Total Perimeter**, and **Shape Count**.

### 5. Use the Activities
- Switch to the **Activities** tab.
- Browse the six activities (e.g., “Find the Area”, “Composite Area”, “Far vs Together”).
- Tap any activity card to reveal its step‑by‑step instructions.
- Follow the steps with your class – they guide students through hands‑on exploration.

### 6. Customise as Needed
- You can add your own shape objects by printing QR codes with your own dimensions.
- Modify the demo shapes or activity steps (see Developer section below).

---

## 👨‍💻 For Developers – Setup & Customisation

### Project Structure
The entire app is a single HTML file (`index.html`) that includes all HTML, CSS, and JavaScript. No build tools or external dependencies (except the QR scanner library loaded via CDN).

### Dependencies
- [html5-qrcode](https://github.com/mebjas/html5-qrcode) – loaded from CDN for QR code scanning.

### Running Locally
Simply open `index.html` in a modern browser. For best results, serve it over HTTPS (e.g., using Live Server or a local web server) so that the camera API works correctly on mobile devices.

### QR Code Format
The app expects QR codes with the following format:

```
shape:<type>:<param1>:<param2>:...:<id>
```

- **type** – one of: `circle`, `rectangle`, `square`, `triangle`.
- **params** – numeric values (space‑separated or colon‑separated):
  - `circle` – 1 parameter: radius.
  - `rectangle` – 2 parameters: length and width.
  - `square` – 1 parameter: side length.
  - `triangle` – 3 parameters: side lengths (a, b, c).
- **id** – a unique identifier for the shape (e.g., `c1`, `rect2`). This prevents duplicate scans.

**Example QR codes:**
```
shape:circle:5:c1
shape:rectangle:6:4:r1
shape:square:3:s1
shape:triangle:3:4:5:t1
```

You can generate QR codes using any online QR generator with these text strings.

### Customising Demo Shapes
In the JavaScript, find the `demos` array (around line 590). Add or modify entries:

```javascript
const demos = [
    { type: 'circle', params: [5], id: 'demo-circle-1' },
    { type: 'rectangle', params: [6, 4], id: 'demo-rect-1' },
    // ...
];
```

### Customising Activities
Activities are stored in the `activities` array (around line 430). Each object has:

- `id` – unique string.
- `title` – displayed title.
- `icon` – emoji.
- `difficulty` – `'easy'`, `'medium'`, `'hard'`.
- `desc` – short description.
- `steps` – array of step strings.

You can add, remove, or reorder activities as needed.

### Styling & Branding
- Modify the CSS variables and colours in the `<style>` section to match your school’s theme.
- Update the header title or status text in the HTML.

### Extending Shape Types
To add a new shape type:
1. Update the `validTypes` array in `parseQRCode()`.
2. Extend the `createShape()` function with your shape’s area/perimeter formulas.
3. Add a drawing case in both `drawShape()` (workspace) and `drawShapeOnWorkspace()` (AR overlay).
4. Add a colour entry in `shapeColors`.

---

## 📱 Browser & Device Compatibility
- Works best on modern smartphones (iOS Safari, Android Chrome) with rear camera.
- Also works on desktop browsers with a webcam (though the AR experience is optimised for mobile).
- Touch drag is supported for workspace interactions.

---

## 🤝 Contributing
Feel free to fork and modify. If you have suggestions for new activities, shape types, or teaching features, please open an issue or submit a pull request.
