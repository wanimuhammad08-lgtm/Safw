# 🕌 Safw — Islamic AI Assistant

A comprehensive Islamic web application with AI-powered guidance, Quran reader, Hadith collections, Prayer Times, Duas, and more. Built for Muslims seeking authentic knowledge from the Quran and Sunnah.

Start with the [deployment checklist](#deployment) for a new installation.

---

## Features

### 🤖 Ask AI
- AI-powered Islamic Q&A grounded in Quran and authentic Hadith
- Structured responses with evidence (Quran verses + Hadith references)
- Scholarly insights from the four Madhahib
- Click-through to full Quran ayah or Hadith detail
- Conversation history within session

### 📖 Quran Reader
- Full 114 Surahs with Uthmani Arabic text
- Searchable translation, tafsir and reciter catalogs with availability determined by the provider
- Word meanings, transliteration, synchronized audio where timing data exists and repeat by verse or range
- In-app tafsir, lessons, reflections, answers, hadith, connected passages and per-surah study plans
- Cross-surah comparison, range copying with credits and footnotes, shareable verse links and PNG export
- Tajweed color-coded text
- IndoPak script option
- Bookmarks and favorites
- Continue Reading from where you left off
- Search across surahs with Ctrl/Cmd+K and navigate by verse, page, juz or hizb

### 📚 Hadith Library
- 36,390+ authentic hadiths across 7 major collections:
  - Sahih al-Bukhari (7,589)
  - Sahih Muslim (7,563)
  - Jami` at-Tirmidhi (3,998)
  - Sunan Abu Dawud (5,274)
  - Sunan an-Nasa'i (5,765)
  - Sunan Ibn Majah (4,343)
  - Muwatta Imam Malik (1,858)
- Chapter-based browsing
- Full-text search across all collections
- Arabic + English text with narrator info
- Authenticity grading
- Bookmark and save hadiths

### 🤲 Duas & Adhkar
- 231 verified duas across 14 categories
- Arabic text with transliteration and translation
- Audio recitation for every dua
- Authentic references (Bukhari, Muslim, etc.)
- Categories: Morning/Evening, Prayer, Travel, Food, Hardship, and more

### 🕐 Prayer Times
- Accurate prayer times based on GPS location
- Multiple calculation methods (Karachi, ISNA, MWL, Egyptian, etc.)
- Juristic method selection (Shafi'i/Hanafi)
- Dynamic countdown to next prayer
- Suhur, Iftar, and Tahajjud times
- Forbidden Salat times with explanations
- Monthly timetable view
- 7-day swipe navigation

### 🧭 Qibla Finder
- Live compass direction to Ka'bah
- GPS-based bearing calculation
- Calibration guidance

### 📅 Islamic Calendar
- Hijri date display (location-aware via Aladhan API)
- Monthly calendar with Hijri dates
- Upcoming Islamic events and holidays
- Gregorian ↔ Hijri date converter

### 📿 Tasbih Counter
- Digital tasbih with nature-themed backgrounds
- Multiple dhikr presets (SubhanAllah, Alhamdulillah, etc.)
- Count persistence via localStorage
- Vibration feedback

### ✨ 99 Names of Allah
- Complete Asma ul-Husna
- Arabic, transliteration, and meaning
- Beautiful card-based display

### 💰 Zakat Calculator
- Gold and silver Nisab calculation
- Live metal prices via API
- Comprehensive wealth categories

### 📘 Guides
- Hajj step-by-step guide
- Umrah step-by-step guide
- Menstrual rulings guide (Islamic fiqh)

### 👤 User Profile
- Supabase authentication (email/password)
- Bookmark sync across devices
- Admin dashboard for analytics

---

## Tech Stack

### Frontend
- **React 19** with React Router v7
- **Tailwind CSS** with custom design system
- **Radix UI** primitives for accessible components
- **Lucide React** icons
- **React Markdown** for AI response rendering
- **Recharts** for analytics
- **Vite** builds and **Vitest** tests
- **PWA** with manifest.json and cross-platform icons

### Backend
- **FastAPI** (Python)
- **Groq API** (Llama 3.3 70B) — primary AI provider
- **Google Gemini** — fallback AI
- **Supabase** — authentication and user data
- **SlowAPI** — rate limiting (100 req/min)
- **Motor** — async MongoDB driver (optional persistence)

### External APIs
- [AlQuran.cloud](https://alquran.cloud) — Quran text and translations
- [Quran.com API v4](https://api.quran.com) — Word-by-word, Tajweed, audio
- [Aladhan](https://aladhan.com) — Prayer times and Hijri calendar
- [Sunnah.com](https://sunnah.com/developers) — bilingual Hadith, grades and attribution
- [HisnMuslim](https://hisnmuslim.com) — Dua audio
- [Islamic Network CDN](https://cdn.islamic.network) — Quran audio recitations
- [EveryAyah](https://everyayah.com) — Translation audio

---

## Getting Started

### Prerequisites
- Node.js 22.13+
- Python 3.13
- npm

### Backend Setup

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate  # Windows
# source .venv/bin/activate  # macOS/Linux
pip install -r requirements-dev.txt
```

Create `backend/.env`:
```env
SUNNAH_API_KEY=your_sunnah_api_key
GEMINI_API_KEY=your_gemini_key
GROQ_API_KEY=your_groq_key
SUPABASE_URL=your_supabase_url
SUPABASE_KEY=your_supabase_anon_key
QURAN_FOUNDATION_CLIENT_ID=your_quran_client_id
QURAN_FOUNDATION_CLIENT_SECRET=your_quran_client_secret
METALS_DEV_API_KEY=your_metals_api_key
MONGO_URL=your_authenticated_mongodb_connection_string
DB_NAME=deenguide
```

### Sunnah.com search index

From the backend directory run `python -m services.sunnah_index` with the
server's Sunnah.com key configured. This downloads API pages under the
provider's quota. If interrupted, rerun the command to resume. Run
`python audit_sunnah.py` to compare the reader with the stored responses.
Check the collection and record totals as well as any reported differences.

The SQLite index at `backend/.cache/sunnah-v1.sqlite` stays out of Git.
Keep the cache directory writable and persistent across deployments. A
fresh service can return a successful health check with an empty index.
Check `hadith_preloaded` at `/api/health` and test search before accepting
traffic. Ask AI also relies on this index for Hadith evidence.

### Authentication and analytics

Use the project’s **Authentication → URL Configuration** page to set the canonical site URL before sending email links. Confirm email remains enabled. Supabase's built-in sender is for project team testing. For public registration, configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) in Supabase. Test an address outside the project team before setting `REACT_APP_PUBLIC_EMAIL_ENABLED=true` in Vercel and redeploying to remove the team-only notice. That flag controls only the notice. Keep SMTP credentials in Supabase.

Apply SQL migrations in timestamp order. Run `supabase/tests/safw_analytics.sql` in the Safw SQL editor to check role restrictions in a rolled-back transaction. The analytics dashboard at `/admin` reads 60 daily UTC totals through `safw_admin_summary`. The 7-, 14- and 30-day views include the current partial day and compare the immediately preceding period. New accounts are counted on email confirmation. Searches with at least one result count as a success. A dash indicates a missing comparison baseline or no searches. Export requests recheck access and include only UTC dates and aggregate counts. Event counters are approximate and client-reported. No role changes are permitted from the browser. A project operator can grant or revoke analytics access in SQL after checking the user's ID and verified email in Authentication. Access requires both an admin profile and confirmed email. Reverting that profile to the user role removes access on the next request.

Ask AI bounds each provider request and verifies evidence identifiers against the reader before saving. When no references resolve, the API returns an error without saving a response. Verify provider latency and the live index after each API deployment.

### Q&A history

In production, Safw uses its own Supabase project for history, notes, reading positions, profiles and account bookmarks.
The migrations create ordinary user profiles. They grant no administrator access and do not install legacy analytics RPCs.
Sign-in downloads only that account's bookmarks. Guest and legacy browser data are never uploaded automatically.

For local development the API stores answered questions in MongoDB’s `qa_history` collection. Keep the
connection string in the backend environment. The database account needs
`readWrite` on the configured database. Supabase still handles sign-in.

On this Windows installation, run `./start-mongodb.ps1` from the backend folder
after a reboot. The script starts the existing authenticated instance on
`127.0.0.1:27017` and uses `%LOCALAPPDATA%\DeenGuide\MongoDB\data`.
On a new machine, provision a MongoDB instance and user first.

Ask AI loads the latest 20 answers, with earlier pages available on demand.
Signed-in users access their own history. Guests use a random key held in
browser storage. Clearing site data loses access to guest history. Use Clear
history inside Ask AI to remove it from private storage before clearing site data.
If MongoDB is unavailable, Ask AI indicates which answers could not be saved.

Run the backend:
```bash
python server.py
```
Server starts at `http://localhost:8001`

### Quran reader storage and source access

The reader uses the same private identity as Q&A history. MongoDB holds private
notes in `verse_notes` and three independent reading bookmarks in `reading_places`.
Guest access depends on retaining the browser's site data for the original address.
Study progress stays in that browser. Comparison pins last for the current tab.

Configure Quran Foundation credentials on the backend only. Access to additional
translation editions and word languages uses the content scope. Reflections
and lessons use `post.read`. The optional Qira’at panel needs a production
client approved for [qiraat.read](https://api-docs.quran.foundation/docs/user_related_apis_versioned/scopes/).
After approval, set `REACT_APP_QIRAAT_ENABLED=true` and rebuild the frontend.
This flag controls visibility only. Credentials and token requests stay on the server.

### Frontend Setup

```bash
cd frontend
npm ci
```

Create `frontend/.env`:
```env
REACT_APP_BACKEND_URL=http://127.0.0.1:8001
REACT_APP_SUPABASE_URL=your_supabase_url
REACT_APP_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Run the frontend:
```bash
npm start
```
App opens at `http://localhost:3000`

---

## Deployment

### Render (Backend)
The [Safw API](https://safw-backend.onrender.com/api/health) uses the public Git repository on `main`. For backend updates, open `safw-backend` in the Render dashboard and choose **Manual Deploy → Deploy latest commit**. Confirm the commit in the build log.
- Use the `backend` root and the build and start commands in `render.yaml`.
- Set backend secrets in the Render dashboard. Configure `CORS_ORIGINS` with the exact HTTPS frontend origins, separated by commas.
- Set `SAFW_STORAGE=supabase`. Use the Safw project URL and public publishable key for `SUPABASE_URL` and `SUPABASE_KEY`. Apply the SQL files under `supabase/migrations/` in timestamp order once on a fresh Safw project. The API forwards user authorization or a guest key and row-level policies restrict each record. The optional MongoDB configuration is for local development.
- The free service builds a snapshot of the Sunnah.com index during the build. Runtime file changes are temporary. A full rebuild can take over 20 minutes. Reuse the current build for runtime environment changes.
- Verify `/api/health`, `/api/hadith/v2/books` and `/api/hadith/v2/search?q=prayer`. Check collection totals, references and grades. Test saving and reopening a private note with a test account.
- Set `SAFW_TEST_API_URL` in GitHub Actions variables to run API integration tests against a staging service.

### Vercel (Frontend)
[Safw](https://safw.vercel.app/) uses the `frontend` root. Vercel builds `main` from GitHub. Use the public frontend variables listed above. Keep all provider secrets on the backend.
- Build command: `npm run build`
- Output directory: `build`
- Set `REACT_APP_BACKEND_URL` to `https://safw-backend.onrender.com` without a trailing path. Rebuild after changing client variables.

---

## Project Structure

```
deen/
├── backend/
│   ├── server.py           # Main FastAPI application
│   ├── requirements.txt    # Python dependencies
│   ├── cache/              # Redis caching layer
│   ├── config/             # Dua categories & references
│   ├── core/               # Core models & database config
│   ├── data/               # Static JSON (hadiths, duas)
│   ├── models/             # Pydantic data models
│   ├── routes/             # API route handlers
│   ├── services/           # Business logic (hadith, dua, AI)
│   └── tests/              # Backend test suite
│
├── frontend/
│   ├── public/             # Static assets & PWA manifest
│   └── src/
│       ├── components/     # Reusable UI components
│       ├── context/        # React contexts (AI, Auth)
│       ├── hooks/          # Custom React hooks
│       ├── lib/            # Utilities, API clients, helpers
│       └── pages/          # 24 page components
│
├── .gitignore
├── render.yaml             # Render deployment config
└── README.md
```

---

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/` | GET | Health check |
| `/api/ai/ask` | POST | AI Islamic Q&A |
| `/api/quran/surahs` | GET | List all 114 surahs |
| `/api/quran/surah/{n}` | GET | Surah with translation + audio |
| `/api/quran/editions` | GET | Available translations |
| `/api/quran/tafsirs` | GET | Available tafsir editions |
| `/api/quran/tafsir/{s}/{a}` | GET | Tafsir for specific ayah |
| `/api/quran/search` | GET | Search Quran translations |
| `/api/quran/reciters` | GET | Available audio reciters |
| `/api/health` | GET | API health and indexed Hadith count |
| `/api/hadith/v2/books` | GET | List hadith collections |
| `/api/hadith/v2/{book}/{n}` | GET | Specific hadith detail |
| `/api/hadith/v2/{book}/chapters` | GET | Chapter index |
| `/api/hadith/v2/{book}/chapter/{n}` | GET | Hadiths in chapter |
| `/api/hadith/v2/search` | GET | Search across all hadiths |
| `/api/duas/categories` | GET | Dua categories |
| `/api/duas/category/{id}` | GET | Topics in category |
| `/api/duas/topic/{id}` | GET | Duas in topic |
| `/api/duas/search` | GET | Search duas |

---

## Security

- Rate limiting: 100 requests/minute per IP
- Input validation on all endpoints (empty, too short, too long)
- CORS configured for production domains
- No API keys exposed in responses
- Before launch, verify row-level policies for bookmarks, profiles and analytics. Check cross-account isolation for notes and history with test accounts.

---

## Contributing

This is a personal project. If you'd like to contribute or report issues, please open an issue on GitHub.

---

## License

All rights reserved. This project is not open-source.

---

## Credits

- Quran data: [AlQuran.cloud](https://alquran.cloud) & [Quran.com](https://quran.com)
- Hadith data: [Sunnah.com](https://sunnah.com/developers)
- Dua content: [Hisnul Muslim](https://hisnmuslim.com)
- Prayer calculations: Based on established astronomical algorithms
- AI: Powered by Groq (Llama 3.3) and Google Gemini

---

*Built with ❤️ for the Ummah*
