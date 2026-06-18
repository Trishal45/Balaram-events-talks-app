# BigQuery Release Hub ⚡️

A high-fidelity, real-time dashboard built with a **Python Flask** backend and a plain **Vanilla HTML/CSS/JS** frontend that fetches Google Cloud's BigQuery Release Notes, presents them in an elegant glassmorphic interface, and offers advanced sharing utilities such as a built-in Twitter (X) composer.

Repository: [https://github.com/Trishal45/Balaram-events-talks-app](https://github.com/Trishal45/Balaram-events-talks-app)

---

## ✨ Features

- **Automated RSS Fetching & Parsing**: Pulls the XML feed directly from Google Cloud and parses it on the backend, extracting individual updates (e.g., Features, Changes, Announcements, Deprecations, Issues) with rich HTML markup intact.
- **Robust Network Resilience**: Gracefully handles macOS certificate verification issues (`SSL: CERTIFICATE_VERIFY_FAILED`) by falling back to unverified contexts so the dashboard remains functional out of the box.
- **High-Fidelity UI/UX (Glassmorphism)**: Designed with modern aesthetics including dark modes, custom typography (Outfit & Inter fonts), smooth hover state micro-animations, glowing gradient backdrops, and category-themed badges.
- **Smart Search & Categories**: Real-time client-side search and filtering tabs (Features, Changes, Issues, etc.) with active count badges showing updates counts dynamically.
- **Smart Caching & Sync Controls**: Caches results for 10 minutes to respect Google's feed boundaries, while enabling manual force-refresh with a rotating spinner UI.
- **Twitter (X) Sharing Utility**: Allows selecting any individual update, opens a beautiful preview of the update alongside an interactive composer, auto-crops to fit the 280-character limit, suggests hashtags (`#BigQuery #GoogleCloud`), and redirects to Twitter.

---

## 🛠️ Installation & Setup

1. **Clone or navigate to the folder**:
   ```bash
   cd bq-release-notes
   ```

2. **Create and activate the virtual environment**:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. **Install dependencies**:
   ```bash
   pip install flask requests beautifulsoup4
   ```

4. **Run the Flask application**:
   ```bash
   python app.py
   ```
   The application will start on: **`http://127.0.0.1:8080/`**

---

## 📁 File Structure

```
bq-release-notes/
├── app.py              # Flask backend server with XML fetching, parsing, caching, and APIs
├── templates/
│   └── index.html      # Glassmorphic skeleton, search panels, filters, and Tweet composer
├── static/
│   ├── app.js          # App state, API fetch client, filters, modal drawers, and toast notifications
│   └── style.css       # Premium style definitions, custom variables, gradients, and CSS transitions
└── .gitignore          # Git exclusion rules
```
