# BigQuery Release Insights

BigQuery Release Insights is a modern, responsive tracking dashboard for Google Cloud BigQuery release notes. It fetches the official Google Cloud Atom feed, parses and groups updates, and displays them on a premium dark-themed dashboard. 

The application is built with a lightweight Python Flask backend and a highly interactive, responsive Vanilla CSS/HTML/JS frontend.

---

## 🚀 Key Features

- **Automated RSS Fetching**: Dynamically requests and parses Google's BigQuery releases Atom XML feed.
- **In-Memory Cache middleware**: Avoids rate-limiting by caching the feed locally for 1 hour, falling back to cached copies if the external network request fails.
- **Real-Time Client-Side Search**: Instantly searches release note summaries, details, dates, and types.
- **Category Filter Pills**: Quickly filter updates by category: **Feature**, **Change**, **Announcement**, **Breaking**, and **Issue**.
- **Interactive Stats Board**: Animated counter dials showcasing total, feature, change, and alert/issue metrics.
- **Details Drawer**: Slide-out right panel showing full HTML content of the release notes, code blocks, list formats, and direct links to the official documentation.
- **Smart X (Twitter) Post Composer**: Integrates an X composer that auto-drafts updates, includes interactive quick hashtags, features a progress ring, and counts characters using X's 23-character URL standard.

---

## 🛠️ Architecture & Tech Stack

- **Backend**: Python 3, Flask
- **Frontend**: HTML5 (Semantic), Vanilla CSS (Custom properties, grid/flexbox, keyframe animations), Vanilla JavaScript (async fetch, state controller)
- **External Feeds**: Google Cloud BigQuery release notes feed

---

## 📁 Repository Structure

```text
bq-releases-notes/
├── app.py                  # Flask main backend controller & feed parser
├── static/
│   ├── css/
│   │   └── style.css       # Layout, design tokens, variables, & responsive styles
│   └── js/
│   │   └── app.js          # Client-side state manager, DOM controller, & API integration
├── templates/
│   └── index.html          # Main dashboard & drawer markup
├── .gitignore              # Standard git exclusion configurations
└── README.md               # This readme
```

---

## ⚡ Getting Started

### Prerequisites
Make sure you have Python 3 installed.

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/sabitbinazad/sabitbinazad-event-talks-app.git
   cd sabitbinazad-event-talks-app
   ```
2. Install Flask:
   ```bash
   pip3 install Flask
   ```

### Running the App
1. Start the Flask server:
   ```bash
   python3 app.py
   ```
2. Open your web browser and navigate to:
   ```text
   http://127.0.0.1:5001/
   ```

---

## 🔗 APIs Provided

### `GET /api/releases`
Returns the list of parsed release notes in JSON format.

- **Query Parameters**:
  - `refresh` (optional): Set to `true` to force a cache reload (e.g., `/api/releases?refresh=true`).
- **Response Format**:
  ```json
  {
    "status": "success",
    "last_updated": 1781626505.24,
    "releases": [
      {
        "id": "june_15__2026_feature_0",
        "date": "June 15, 2026",
        "type": "Feature",
        "text": "Use Gemini Cloud Assist to analyze your SQL queries...",
        "html": "<p>Use Gemini Cloud Assist to analyze your SQL queries...</p>",
        "link": "https://docs.cloud.google.com/bigquery/docs/release-notes#June_15_2026"
      }
    ]
  }
  ```

---

## 📝 License
This project is open-source and available under the MIT License.
