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
