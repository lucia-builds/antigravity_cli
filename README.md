# BigQuery Release Notes Explorer 🚀

A premium, modern web dashboard built with **Python Flask** and **Vanilla HTML/CSS/JS** that fetches and displays the latest release notes from the official Google Cloud BigQuery RSS feed.

## Features 🌟

- **Live RSS Fetching**: Dynamically fetches and parses the Atom XML feed from `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml` on demand.
- **Smart Parsing**: Automatically parses dates and splits HTML updates into individual items (Features, Issues, Changes, and Deprecations).
- **Premium Aesthetics**: High-end dark theme dashboard with custom glow effects, responsive card layouts, and subtle micro-animations.
- **Interactive Search & Filtering**:
  - Full-text keyword search across dates, types, and descriptions.
  - Active search term highlighting (with regex lookahead that preserves HTML tags).
  - Chip filters to filter by specific update types (Features, Issues, Changes, Deprecations).
  - Date sorting toggle (Newest First vs. Oldest First).
- **Twitter / X Intent Integration**:
  - Selecting any update opens a custom, glassmorphic Twitter Post Composer modal.
  - Generates a pre-composed update message with an attachment preview and a character countdown ring.
  - Character counting and color-coded limit warning indicator (up to 280 characters).
  - Launches Twitter Web Intent to let users tweet directly.
- **Modern Share tools**:
  - One-click copy anchor link to copy the specific day's URL directly to the clipboard.
- **Visual Micro-Feedback**: High-fidelity toasts for success/error alerts and spin animations.

## Tech Stack 🛠️

- **Backend**: Python 3.x, Flask, BeautifulSoup4, Urllib
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Grid, Variables, Backdrop Filter, Keyframes), Vanilla JavaScript (ES6+ DOM, Canvas-free SVG Progress Ring)
- **Icons**: Lucide Icons
- **Fonts**: Outfit (Headings), Inter (Body)

## Getting Started 💻

### 1. Install Dependencies
Make sure you have Flask and BeautifulSoup4 installed:
```bash
pip install flask requests beautifulsoup4
```

### 2. Run the Application
Start the Flask development server:
```bash
python app.py
```

### 3. Open in Browser
Navigate to [http://127.0.0.1:5000](http://127.0.0.1:5000) in your web browser.
