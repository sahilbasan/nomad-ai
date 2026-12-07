<<<<<<< HEAD
# Nomad. Your travel buddy

Monorepo: `backend/` (FastAPI) and `frontend/` (React + Vite + Tailwind).

## Run it

```bash
# backend (use a virtualenv; a system PyJWT can conflict with supabase)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload          # http://localhost:8000

# frontend
cd frontend
cp .env.example .env
npm install
npm run dev                        # http://localhost:5173
```

With no keys set, Nomad still works: the backend uses its built-in planner
(try "3 days in Goa from Bengaluru for 4 friends under ₹20,000") and trips are
kept in localStorage as a guest.

## Optional: sign-in and trip sync (Supabase)

1. Create a Supabase project and run `supabase/schema.sql` in the SQL editor.
2. Authentication > Providers: enable **Email**, and **Google** (add your Google OAuth client ID and secret).
3. Authentication > URL Configuration: add `http://localhost:5173` to the redirect URLs.
4. `frontend/.env`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
5. `backend/.env`: `SUPABASE_URL`, and `SUPABASE_KEY` set to the **service-role** key (not the anon key).

## Optional: real LLM and hotel names

- **Groq:** put `GROQ_API_KEY=...` in `backend/.env` and restart. That alone turns on the tool-calling agent, using `llama-3.3-70b-versatile` at `https://api.groq.com/openai/v1`. Set `LLM_MODEL` to change the model. Check `http://localhost:8000/api/health` to see `"llm": true`.
- Any other OpenAI-compatible provider: set `LLM_API_KEY`, `LLM_MODEL` and `LLM_BASE_URL` instead.
- If a Groq call fails (rate limit, bad key), the backend logs it and falls back to the offline planner, so chat keeps working.
- `GEOAPIFY_API_KEY` gives real hotel names. Hotel prices stay estimates, and trains, buses and flights are always estimated from distance and badged "Estimate".

## Place lookup

Places are resolved with Open-Meteo's free geocoder (no key needed), preferring India and the most populous match,
with a built-in list of popular cities as an offline fallback. `GEOAPIFY_API_KEY` is only for real hotel names.
=======
# nomad-ai
Nomad — Your travel buddy: An AI-powered full-stack travel planner built with React, FastAPI, and Supabase that crafts budget-optimized itineraries, compares stays, trains, buses, and flights, and features an interactive destination showcase.

# Nomad. — Your Travel Buddy 🌍

An AI-powered conversational travel planner built with **React**, **FastAPI**, and **Supabase**. Plan end-to-end trips by budget, compare stays, trains, buses, and flights, check live weather and currency rates, and browse destinations through an interactive Explore showcase.

## ✨ Key Features
- **AI Budget & Itinerary Planner:** Extracts destination, dates, travelers, and budget constraints from natural prompts to generate day-by-day plans.
- **Multi-Modal Travel Comparison:** Compares budget hotels, trains, buses, and flights with clear budget breakdowns.
- **Interactive Explore Showcase:** Full-bleed animated destination carousel that launches trip planning in one click.
- **Live Weather & Currency:** Integrates real-time weather forecasts and currency conversion with offline fallback support.
- **Authentication & Trip Sync:** Supports Gmail (Google OAuth) and Email/Password login via Supabase, plus guest mode with local storage.

## 🛠️ Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, Framer Motion, Lucide Icons, Supabase Auth
- **Backend:** Python, FastAPI, OpenAI-compatible Tool Calling (OpenRouter / Groq), SQLite
- **APIs:** Geoapify, Open-Meteo, ExchangeRate-API

## 🚀 Quick Start

### 1. Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn main:app --reload
>>>>>>> d113ec5119b6ab2d31f898e33f94e1e9a0da545c
