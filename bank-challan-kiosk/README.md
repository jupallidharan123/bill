# Bank Challan Filling Machine — Smart Kiosk

A zero-dependency, offline-ready **Bank Challan Filling Machine** web kiosk built with plain HTML, CSS, and JavaScript. Open `index.html` locally or host it directly on **GitHub Pages** with zero build steps.

## Features

1. **Passbook Barcode Scan**
   - Supports **USB / Bluetooth Barcode Scanners** (keyboard-wedge HID mode).
   - Supports **Webcam Scanning** via native `BarcodeDetector` (Chrome / Edge, requires HTTPS such as GitHub Pages).
   - Supports **Manual Entry** and **Quick Click-to-Scan** sample passbooks.
   - Generates genuinely scannable **Code 128B SVG barcodes** completely offline (`assets/js/barcode.js`).

2. **Automatic Account Details Fetch**
   - Fetches Holder Name, Account Number, IFSC, Branch, Account Type, Mobile, and Available Balance from a local mock database persisted in `localStorage`.
   - Manage accounts (Add / Edit / Delete / Reset / Print Barcode Stickers) under the **Accounts & Barcodes** tab.

3. **Deposit / Withdrawal Selection & Amount Entry**
   - Large touch-friendly **Deposit (வைப்பு)** and **Withdrawal (பணம் எடுத்தல்)** buttons.
   - On-screen numeric keypad, quick amount chips, live **Indian Amount in Words** (`Rupees ... Only`), and **Cash Denomination Breakdown** (`₹500`–`₹10`) with auto-split.
   - Validates zero/invalid amounts and prevents withdrawals above available balance.

4. **Auto-Filled Bank Challan**
   - Live real-time preview of both the **Thermal Receipt** (`80mm` / `58mm`) and the full **Bank Pay-in / Withdrawal Slip** (boxed account digits, denominations, customer counterfoil stub, and challan barcode).

5. **Thermal Printer Support**
   - Clean `@media print` formatting for **80mm Thermal**, **58mm Thermal**, and **A4 Bank Slip**.
   - Direct USB/Serial raw **ESC/POS printing** via Web Serial API (Chrome / Edge on HTTPS or `localhost`) and **ESC/POS `.bin` download** (`assets/js/escpos.js`).
   - Printed transactions automatically update the account balance and save to **History** (with **Reprint** and **CSV Export**).

6. **Bilingual Voice Guidance (English + தமிழ்)**
   - Step-by-step voice prompts using the Web Speech API with **Mute / Unmute**, **Repeat**, and a live subtitle caption banner.
   - *Tip for Windows Tamil Voice:* If Tamil speech audio doesn't play, install the Tamil language pack under **Windows Settings → Time & language → Speech → Add voices**. Live Tamil captions always stay visible.

## Folder Structure

```text
bank-challan-kiosk/
├── index.html                          # Main kiosk entry point
├── assets/
│   ├── css/
│   │   └── styles.css                  # Kiosk UI & thermal/A4 print styles
│   └── js/
│       ├── barcode.js                  # Offline Code 128B SVG barcode generator
│       ├── data.js                     # Mock CBS accounts, localStorage, INR words, EN/TA strings
│       ├── voice.js                    # Bilingual voice guidance & synthesized sound effects
│       ├── escpos.js                   # Raw ESC/POS builder, .bin download & Web Serial driver
│       └── app.js                      # Main kiosk workflow controller
├── .github/
│   └── workflows/
│       └── deploy-pages.yml            # Automatic GitHub Pages deployment workflow
├── .nojekyll                           # Disables Jekyll processing on GitHub Pages
├── .gitignore
├── LICENSE
└── README.md
```

## Sample Passbook Barcodes

| Barcode ID | Holder Name | Type | Balance |
| --- | --- | --- | --- |
| `PB100201` | Arun Kumar S | Savings | ₹48,250.00 |
| `PB100202` | Priya Dharshini M | Savings | ₹19,600.00 |
| `PB100203` | Murugan Selvam K | Current | ₹1,42,800.00 |
| `PB100204` | Lakshmi Narayanan | Savings | ₹3,500.00 |

## How to Host on GitHub Pages

### Option A — Upload via GitHub Web UI (Easiest)
1. Create a new public repository on GitHub (e.g., `bank-challan-kiosk`).
2. Extract `bank-challan-kiosk.zip` and open the extracted folder.
3. Click **Add file → Upload files** on GitHub and drag all files and folders (`index.html`, `assets/`, `.nojekyll`, `.github/`, `README.md`, `LICENSE`, `.gitignore`) into the repository.
4. Click **Commit changes**.
5. Go to **Settings → Pages**:
   - Under **Build and deployment → Source**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save** (or choose **GitHub Actions** to use the included workflow).
6. After ~1 minute, your kiosk will be live at:
   `https://<your-username>.github.io/<repo-name>/`

### Option B — Push with Git CLI
```bash
cd bank-challan-kiosk
git init
git add .
git commit -m "Initial commit: Smart Bank Challan Kiosk"
git branch -M main
git remote add origin https://github.com/<your-username>/<repo-name>.git
git push -u origin main
```

## Local Usage

Double-click `index.html` or run any local static server (e.g., VS Code **Live Server** or `python3 -m http.server 8000`).

## Notes & Privacy

- All account data, balances, and printed challan history are **mock demo data** stored locally in your browser's `localStorage`.
- Hosting on **GitHub Pages (HTTPS)** enables browser features like Webcam barcode scanning and Web Serial USB thermal printer access in Chrome / Edge.
