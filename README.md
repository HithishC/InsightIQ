# InsightIQ — AI-Powered Data Analyst

**Turn your raw data into meaningful insights with AI.**

InsightIQ is an AI-powered data analytics platform that helps users explore datasets, understand patterns, visualize information, and generate detailed analytical reports using Google's Gemini AI.

Upload your dataset and let InsightIQ help you understand what your data is telling you.

## ✨ Features

- **AI Data Analyst:** Ask questions about your uploaded datasets and receive AI-generated explanations and insights.
- **Deep AI Analysis:** Generate detailed reports with executive summaries, comparisons, patterns, and conclusions.
- **Multiple File Formats:** Upload datasets in CSV, Excel (`.xlsx`, `.xls`), and Word (`.docx`) formats.
- **Overview Dashboard:** View dataset statistics, key metrics, and visual summaries.
- **Data Explorer:** Browse, search, and explore uploaded dataset records.
- **Interactive Reports:** Generate analytical summaries, insights, and charts.
- **Export Reports:** Export report data as CSV or print reports to PDF.
- **User Authentication:** Register, log in, and access your personal workspace.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI |
| AI Integration | Google Gemini API |
| Data Processing | Pandas |
| Database | SQLite |
| Data Visualization | Recharts |
| File Support | CSV, Excel, Word |

## 📁 Project Structure

```text
InsightIQ/
│
├── backend/
│   ├── main.py
│   ├── ai.py
│   ├── auth.py
│   ├── dataset.py
│   └── .gitignore
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── auth/
│   │   ├── components/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## ⚙️ Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/HithishC/InsightIQ.git
cd InsightIQ
```

### 2. Set up the backend

Open a terminal:

```bash
cd backend
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the `backend` folder and add your Gemini API key using the environment variable name expected by `backend/ai.py`.

```env
GEMINI_API_KEY=your_gemini_api_key
```

Start the backend:

```bash
python -m uvicorn main:app --reload --port 8000
```

Backend API:

`http://127.0.0.1:8000`

API documentation:

`http://127.0.0.1:8000/docs`

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application:

`http://localhost:5173`

## 🔑 Gemini API Setup

InsightIQ uses Google's Gemini API to generate AI-powered responses and analytical reports.

Get an API key from:

https://aistudio.google.com/apikey

Add the key to your backend `.env` file. Never upload your API key or `.env` file to GitHub.

## 📊 Supported Dataset Formats

| Format | Extension |
|---|---|
| CSV | `.csv` |
| Excel | `.xlsx`, `.xls` |
| Word | `.docx` |

**Note:** Word datasets should contain structured tables with column headers in the first row.

## 🖥️ Application Preview

*Screenshots coming soon.*

## 🚀 Deployment

The project is being prepared for public deployment.

Planned hosting:
- Frontend: Vercel
- Backend: Render

## 🔮 Future Scope

- Advanced data visualizations.
- More flexible natural-language data queries.
- Enhanced analytical verification.
- Persistent cloud-based dataset storage.
- More export options.

## 👨‍💻 Author

**Hithish C**

GitHub: [@HithishC](https://github.com/HithishC)

---

If you find this project interesting, consider giving the repository a ⭐.

**InsightIQ — Understand your data. Discover your insights.**