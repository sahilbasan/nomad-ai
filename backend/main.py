"""Nomad API: JWT-verified trip sync and the /api/chat agentic loop."""
import json
import os
import re
from typing import Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

load_dotenv()

import database  # noqa: E402
import tools  # noqa: E402

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
# Groq is the default provider: set GROQ_API_KEY and nothing else. LLM_* still works for any other OpenAI-compatible API.
LLM_API_KEY = os.getenv("LLM_API_KEY", "") or GROQ_API_KEY
_using_groq = bool(GROQ_API_KEY) and not os.getenv("LLM_API_KEY")
LLM_MODEL = os.getenv("LLM_MODEL") or ("llama-3.3-70b-versatile" if _using_groq else "gpt-4o-mini")
LLM_BASE_URL = os.getenv("LLM_BASE_URL") or ("https://api.groq.com/openai/v1" if _using_groq else None)
MAX_TOOL_ROUNDS = 5

llm = None
if LLM_API_KEY:
    from openai import AsyncOpenAI

    llm = AsyncOpenAI(api_key=LLM_API_KEY, base_url=LLM_BASE_URL)

SYSTEM_PROMPT = (
    "You are Nomad, a friendly travel buddy for budget-conscious travellers, mostly in India. "
    "Use the tools to look up hotels, trains, buses, flights, weather, currency and budgets instead of guessing. "
    "All prices are in INR unless asked otherwise. Fares and hotel prices from tools may be estimates; say so briefly. "
    "Rich cards for tool results are shown to the user automatically, so do not repeat tables or full lists. "
    "Reply in short, warm, plain language: a recommendation, the trade-off, and one useful next step. "
    "Before planning a trip you must know: destination, starting city, number of days, number of travellers, total budget, "
    "and preferred transport (bus, train, flight or cheapest). If any are missing, ask for ONE of them per turn in a short "
    "friendly sentence and do not call the planning tools yet. Plan only when all six are known, or the user says to just plan it."
)

app = FastAPI(title="Nomad API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("FRONTEND_ORIGIN", "http://localhost:5173").split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]


class TripPayload(BaseModel):
    id: str
    title: str = "New trip"
    messages: list = []
    updated_at: Optional[str] = None


async def optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    return await database.verify_token(authorization[7:].strip())


async def required_user(user: Optional[dict] = Depends(optional_user)) -> dict:
    if user is None:
        raise HTTPException(status_code=401, detail="Sign in to sync trips.")
    return user


# ------------------------------------------------------------------ offline planner
STYLE_LABEL = {"budget": "budget", "mid": "mid-range", "luxury": "luxury"}
STOP_WORDS = {"ok", "okay", "yes", "no", "yep", "nope", "cool", "fine", "hmm", "sure", "nice", "great", "lol", "bye"}

EXAMPLES = (
    "- Plan 3 days in Goa from Bengaluru for 4 friends under ₹20,000\n"
    "- Cheapest way from Mysuru to Munnar\n"
    "- Hotels in Jaipur under ₹2,000\n"
    "- Weather in Manali\n"
    "- Convert 100 USD to INR"
)
INTRO = "I'm Nomad, your travel buddy. I can compare stays, trains, buses and flights, check the weather, and work out what a trip will cost."

RE_GREETING = re.compile(r"^\s*(hi+|hello+|hey+|hola|namaste|yo|good (morning|afternoon|evening))\b")
RE_THANKS = re.compile(r"\b(thanks|thank you|thx|ty)\b")
RE_HELP = re.compile(r"\b(help|what can you do|how does this work|who are you|what are you)\b")
RE_WEATHER = re.compile(r"\b(weather|temperature|forecast|rain|climate)\b")
RE_TRANSPORT = re.compile(r"\b(trains?|bus|buses|flights?|fly|route|reach|how to get|cheapest way|tickets?)\b")
RE_HOTEL = re.compile(r"\b(hotels?|hostels?|stays?|accommodation|rooms?|lodges?|homestays?)\b")
RE_SUGGEST = re.compile(r"\b(suggest|recommend|ideas?|where should|where to go|best places?|places to visit|getaway|honeymoon)\b")
RE_PLAN = re.compile(r"\b(plan|trip|itinerary|tour|visit|holiday|vacation|days?|nights?|budget|cost|how much|expense)\b")
RE_CURRENCY = re.compile(r"(\d[\d,]*\.?\d*)\s*([a-z]{3})\s*(?:to|in|into)\s*([a-z]{3})\b")
RE_FOLLOWUP = re.compile(r"\d|people|friends|couple|solo|luxury|mid-?range|cheaper|more|less")


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip(" .,!?").title()


def find_places(lower: str) -> list:
    hits = []
    for key in sorted(tools.KNOWN_PLACES, key=len, reverse=True):
        for m in re.finditer(rf"\b{re.escape(key)}\b", lower):
            hits.append((m.start(), m.end(), tools.KNOWN_PLACES[key][2]))
    hits.sort()
    found, last_end = [], -1
    for start, end, name in hits:
        if start >= last_end and name not in found:
            found.append(name)
            last_end = end
    return found


def parse_request(text: str) -> dict:
    lower = text.lower()
    out = {"days": None, "travellers": None, "style": None, "origin": None,
           "destination": None, "amount": None, "mode": None}
    places = find_places(lower)
    stops = r" for| in| with| under| by| on| this| next| and|,|\.|\?|$"
    end = rf"(?:{stops})"
    if m := re.search(rf"from ([a-z ]+?) to ([a-z ]+?){end}", lower):
        out["origin"], out["destination"] = _clean(m.group(1)), _clean(m.group(2))
    else:
        if o := re.search(rf"from ([a-z ]+?)(?: to|{stops})", lower):
            out["origin"] = _clean(o.group(1))
        if places:
            out["destination"] = next((p for p in places if p != out["origin"]), None)
        elif d := re.search(rf"(?:trip to|going to|go to|travel to|reach|visit|explore|weather in|hotels? in|stays? in|days? in|nights? in|(?:train|bus|flight|fly) to) ([a-z ]+?)(?: from|{stops})", lower):
            if len(d.group(1).split()) <= 3:
                out["destination"] = _clean(d.group(1))
    if out["origin"] and places and out["origin"] in places and out["destination"] == out["origin"]:
        out["destination"] = None
    if m := re.search(r"(\d+)\s*-?\s*(?:day|night|d\b)", lower):
        out["days"] = max(1, min(int(m.group(1)), 30))
    if m := re.search(r"(\d+)\s*(?:people|persons|travellers|travelers|friends|adults|pax|of us)", lower):
        out["travellers"] = max(1, min(int(m.group(1)), 12))
    elif re.search(r"\b(couple|honeymoon)\b", lower):
        out["travellers"] = 2
    elif re.search(r"\b(solo|alone)\b", lower):
        out["travellers"] = 1
    for m in re.finditer(r"(?:₹|rs\.?|inr|under|below|within|budget of|budget)\s*(?:of\s*)?₹?\s*([\d,]+)\s*(k)?", lower):
        amount = int(m.group(1).replace(",", "") or 0) * (1000 if m.group(2) else 1)
        if amount >= 500:
            out["amount"] = amount
            break
    if "luxury" in lower:
        out["style"] = "luxury"
    elif re.search(r"mid-?range", lower):
        out["style"] = "mid"
    for mode in ("train", "bus", "flight"):
        if mode in lower or (mode == "flight" and "fly" in lower):
            out["mode"] = mode
    return out



# ------------------------------------------------------------------ intake (slot filling)
SLOT_ORDER = ["destination", "origin", "days", "travellers", "amount", "mode"]
QUESTIONS = {
    "destination": "Where would you like to go?",
    "origin": "Which city are you starting from?",
    "days": "How many days is the trip?",
    "travellers": "How many people are travelling?",
    "amount": "What's your total budget for the trip? Say \"no limit\" if it's flexible.",
    "mode": "How do you want to travel: bus, train, flight, or whichever is cheapest?",
}
QUICK_REPLIES = {
    "origin": ["Bengaluru", "Mumbai", "Delhi", "Hyderabad"],
    "days": ["2 days", "3 days", "5 days", "7 days"],
    "travellers": ["Just me", "2 people", "4 people", "6 people"],
    "amount": ["Under ₹10,000", "Under ₹25,000", "Under ₹50,000", "No limit"],
    "mode": ["Bus", "Train", "Flight", "Cheapest"],
}
LEAD_INS = {
    "origin": "Nice choice.", "days": "Got it.", "travellers": "Okay.",
    "amount": "Almost there.", "mode": "Last one.",
}
RE_SKIP = re.compile(r"\b(just plan|plan it|surprise me|use defaults?|skip( this| it| the questions)?|whatever you think)\b")
RE_NO_LIMIT = re.compile(r"\b(no limit|no budget|flexible|any budget|not sure|don'?t care|doesn'?t matter|open)\b")
RE_BARE_BAD = re.compile(r"^(hi+|hello+|hey+|ok|okay|yes|no|thanks|thank you|help)$")


def question_in(text: str) -> Optional[str]:
    """Which intake question does this assistant text contain? (Stateless: the chat history is the state.)"""
    return next((slot for slot, q in QUESTIONS.items() if q[:28] in (text or "")), None)


def asked_slot(messages: list) -> Optional[str]:
    last_user = max((i for i, m in enumerate(messages) if m.role == "user"), default=-1)
    prev = next((m for m in reversed(messages[:last_user]) if m.role == "assistant"), None)
    return question_in(prev.content) if prev else None


def parse_answer(slot: str, text: str):
    """Read a short, bare reply ('3', 'just me', 'Delhi', 'train') as the answer to `slot`. None if it isn't one."""
    low = text.lower().strip(" .,!?")
    if not low or RE_BARE_BAD.match(low):
        return None
    if slot in ("origin", "destination"):
        if RE_SKIP.search(low):
            return None
        low = re.sub(r"^(from|to|in|starting from|i am from|i'm from|going to)\s+", "", low)
        not_a_place = {"just me", "solo", "alone", "me", "couple", "train", "bus", "flight", "cheapest", "no limit", "flexible", "any"}
        if (len(low.split()) <= 3 and re.fullmatch(r"[a-z .'-]{2,30}", low)
                and low not in STOP_WORDS and low not in not_a_place):
            return _clean(low)
        return None
    if slot == "days":
        if "weekend" in low:
            return 2
        if m := re.search(r"(\d+)", low):
            return max(1, min(int(m.group(1)), 30))
        return None
    if slot == "travellers":
        if re.search(r"\b(solo|alone|just me|only me|myself|me)\b", low):
            return 1
        if re.search(r"\b(couple|two of us)\b", low):
            return 2
        if m := re.search(r"(\d+)", low):
            return max(1, min(int(m.group(1)), 12))
        return None
    if slot == "amount":
        if RE_NO_LIMIT.search(low):
            return 0
        if m := re.search(r"([\d,]+(?:\.\d+)?)\s*(k|l|lakh|lac)?", low):
            n = float(m.group(1).replace(",", "") or 0)
            n *= 1000 if m.group(2) == "k" else 100000 if m.group(2) in ("l", "lakh", "lac") else 1
            return int(n) if n >= 500 else None
        return None
    if slot == "mode":
        for mode, words in (("train", ("train", "rail")), ("bus", ("bus",)), ("flight", ("flight", "fly", "air", "plane"))):
            if any(w in low for w in words):
                return mode
        if re.search(r"\b(cheap|cheapest|any|all|whatever|anything|not sure|compare)\b", low):
            return "all"
        return None
    return None


def merged_request(messages: list) -> dict:
    merged = {k: None for k in ("days", "travellers", "style", "origin", "destination", "amount", "mode")}
    for i, msg in enumerate(messages):
        if msg.role != "user":
            continue
        parsed = parse_request(msg.content)
        prev = next((m for m in reversed(messages[:i]) if m.role == "assistant"), None)
        asked = question_in(prev.content) if prev else None
        if asked and parsed.get(asked) is None:
            ans = parse_answer(asked, msg.content)
            if ans is not None:
                parsed[asked] = ans
                # a bare place name is also guessed as the destination: keep it only in the slot that was asked
                if asked == "origin" and parsed["destination"] == ans:
                    parsed["destination"] = None
        # a bare place name that isn't in KNOWN_PLACES ("Kashmir") is still the destination
        text = msg.content.lower().strip()
        if (parsed["destination"] is None and asked in (None, "destination")
                and not RE_GREETING.search(text) and not RE_THANKS.search(text) and not RE_HELP.search(text)
                and not re.match(r"(how|what|why|who|when|where|can|do|does|is|are)\b", text)):
            guess = parse_answer("destination", msg.content)
            if guess is not None and not (parsed["origin"] and guess == parsed["origin"]):
                parsed["destination"] = guess
        # a different destination means a new trip: forget the old details
        if parsed["destination"] and merged["destination"] and parsed["destination"] != merged["destination"]:
            merged = {k: None for k in merged}
        for key, value in parsed.items():
            if value is not None:
                merged[key] = value
    return merged


def finalize(req: dict, hotel_mode: bool = False) -> dict:
    days, travellers = req["days"] or 3, req["travellers"] or 1
    style, per_night = req["style"] or "budget", None
    if req["amount"]:
        if hotel_mode:
            per_night = req["amount"]
        else:
            per_day = req["amount"] / (days * travellers)
            style = req["style"] or ("budget" if per_day < 3000 else "mid" if per_day < 8000 else "luxury")
            per_night = int(min(max(per_day * 0.45 * min(travellers, 2), 700), 12000))
    per_night = per_night or {"budget": 1500, "mid": 4000, "luxury": 10000}[style]
    return {"days": days, "travellers": travellers, "style": style, "per_night": per_night}


def _cards(results: list) -> list:
    return [r["card"] for r in results if r.get("card")]


async def offline_plan(messages: list) -> tuple:
    last = next((m.content for m in reversed(messages) if m.role == "user"), "")
    lower = last.lower().strip()
    words = len(lower.split())
    places_here = find_places(lower)
    req = merged_request(messages)
    dest, origin = req["destination"], req["origin"]

    if m := RE_CURRENCY.search(lower):
        src, dst = m.group(2).upper(), m.group(3).upper()
        if src in tools.FALLBACK_USD_RATES and dst in tools.FALLBACK_USD_RATES:
            res = await tools.convert_currency(float(m.group(1).replace(",", "")), src, dst)
            d = res["data"]
            fmt = lambda v: f"{v:,.2f}".rstrip("0").rstrip(".")
            return f"{fmt(d['amount'])} {src} is about {fmt(d['result'])} {dst} (1 {src} = {d['rate']} {dst}).", _cards([res])

    if RE_GREETING.search(lower) and words <= 4 and not places_here:
        return f"Hi! {INTRO} Try something like:\n{EXAMPLES}\nWhere would you like to go?", []
    if RE_THANKS.search(lower) and words <= 6:
        return "Anytime! Want me to plan another trip, or adjust this one (days, people, budget)?", []
    if RE_HELP.search(lower) and not places_here:
        return f"{INTRO} Try:\n{EXAMPLES}", []

    asked = asked_slot(messages)
    intake = bool(dest) and asked is not None and parse_answer(asked, last) is not None
    is_plan_msg = bool(re.search(r"\b(plan|trip|itinerary|days?|nights?)\b", lower))

    if RE_WEATHER.search(lower) and not intake:
        if not dest:
            return "Which place should I check the weather for? For example: \"Weather in Manali\".", []
        res = await tools.get_weather(dest)
        days = res["data"]["days"]
        return (f"Here's the 5-day forecast for {res['data']['destination']}: highs around {max(d['max'] for d in days)}°C "
                f"and up to {max(d['rain'] for d in days)}% chance of rain."), _cards([res])

    if RE_TRANSPORT.search(lower) and not intake and not is_plan_msg:
        if not dest or not origin:
            return "Tell me where you're starting from and where you're going. For example: \"Cheapest way from Mysuru to Munnar\".", []
        res = await tools.search_transport(origin, dest, req["mode"] or "all")
        options = sorted(res["data"]["options"], key=lambda o: o["price"])
        if not options:
            return res["data"].get("error") or f"I couldn't find options between {origin} and {dest}. Check the spelling of the places?", _cards([res])
        cheapest = options[0]
        extra = " Flights only pay off on long routes." if not any(o["mode"] == "flight" for o in options) else ""
        return (f"The cheapest way from {origin} to {dest} is by {cheapest['operator'].lower()} ({cheapest['class']}), at about "
                f"₹{cheapest['price']:,}, taking around {cheapest['duration']}.{extra} These are estimates, so confirm fares before booking."), _cards([res])

    if RE_HOTEL.search(lower) and not intake:
        if not dest:
            return "Which place do you want stays in? For example: \"Hotels in Jaipur under ₹2,000\".", []
        f = finalize(req, hotel_mode=True)
        nights = req["days"] or 2
        res = await tools.search_hotels(dest, f["per_night"], nights)
        hotels = res["data"]["hotels"]
        return (f"Here are budget stays in {res['data']['destination']}, starting around ₹{hotels[0]['price_per_night']:,} a night. "
                "Prices are estimates. Want me to budget the whole trip?"), _cards([res])

    if RE_SUGGEST.search(lower) and not places_here and not intake:
        return ("Here are some good picks, depending on the season:\n"
                "- Goa for beaches (Nov to Feb)\n- Jaipur for forts and food (Oct to Mar)\n"
                "- Munnar or Ooty for cool hills\n- Alleppey for backwaters\n- Ladakh for mountains (Jun to Sep)\n"
                "Tell me your starting city, budget and number of days, and I'll plan one."), []

    answering = intake
    follow_up = dest and RE_FOLLOWUP.search(lower)
    # the whole message is just the destination ("Kashmir")
    single_word = bool(dest) and words <= 3 and _clean(lower).lower() == dest.lower() and lower not in STOP_WORDS
    if dest and (answering or RE_PLAN.search(lower) or places_here or follow_up or single_word):
        if RE_SKIP.search(lower):
            for key, default in (("origin", ""), ("days", 3), ("travellers", 1), ("amount", 0), ("mode", "all")):
                if req[key] is None:
                    req[key] = default
        missing = [slot for slot in SLOT_ORDER if req.get(slot) is None]
        if missing:
            slot = missing[0]
            lead = f"{dest} sounds great." if slot == "origin" and not answering else LEAD_INS.get(slot, "")
            return f"{lead} {QUESTIONS[slot]}".strip(), []
        f = finalize(req)
        mode = req["mode"] or "all"
        results = [await tools.get_weather(dest), await tools.search_hotels(dest, f["per_night"], max(f["days"] - 1, 1))]
        transport_cost = 0
        if origin:
            t = await tools.search_transport(origin, dest, mode)
            results.append(t)
            prices = sorted(o["price"] for o in t["data"]["options"])
            transport_cost = prices[0] * 2 * f["travellers"] if prices else 0
        budget = await tools.plan_budget(dest, f["days"], f["travellers"], f["style"], transport_cost)
        results.append(budget)
        hotel = results[1]["data"]["hotels"][0]
        who = "person" if f["travellers"] == 1 else "people"
        reply = (f"Here's a {f['days']}-day plan for {dest}"
                 + (f" from {origin}" if origin else "")
                 + f". A realistic {STYLE_LABEL[f['style']]} trip for {f['travellers']} {who} "
                 f"costs about ₹{budget['data']['total']:,}. {hotel['name']} is the lowest-priced stay at ₹{hotel['price_per_night']:,} a night. ")
        if req["amount"] and budget["data"]["total"] > req["amount"]:
            reply += f"That's over your ₹{req['amount']:,} budget, so try fewer days or a cheaper stay. "
        if origin and mode == "all":
            reply += "Trains and buses are usually the cheapest way to get there. "
        reply += "Fares and prices are estimates, so confirm before booking. You can say \"make it 5 days\", \"for 4 people\" or \"under ₹15,000\" to adjust."
        return reply, _cards(results)

    return ("I didn't catch a place in that. Tell me where you want to go, and I'll do the rest. For example:\n" + EXAMPLES), []


# ------------------------------------------------------------------ agentic loop
async def agent_loop(messages: list[ChatMessage]) -> tuple[str, list]:
    convo: list[dict] = [{"role": "system", "content": SYSTEM_PROMPT}]
    convo += [{"role": m.role, "content": m.content} for m in messages[-20:] if m.role in ("user", "assistant")]
    cards: list = []
    for _ in range(MAX_TOOL_ROUNDS):
        resp = await llm.chat.completions.create(
            model=LLM_MODEL, messages=convo, tools=tools.TOOL_SCHEMAS, tool_choice="auto",
            parallel_tool_calls=False, temperature=0.3)
        msg = resp.choices[0].message
        if not msg.tool_calls:
            return msg.content or "", cards
        convo.append({"role": "assistant", "content": msg.content or "",
                      "tool_calls": [{"id": tc.id, "type": "function",
                                      "function": {"name": tc.function.name, "arguments": tc.function.arguments or "{}"}}
                                     for tc in msg.tool_calls]})
        for call in msg.tool_calls:
            try:
                args = json.loads(call.function.arguments or "{}")
            except json.JSONDecodeError:
                args = {}
            result = await tools.run_tool(call.function.name, args)
            if result.get("card"):
                cards.append(result["card"])
            convo.append({"role": "tool", "tool_call_id": call.id, "content": json.dumps(result["data"])[:6000]})
    final = await llm.chat.completions.create(model=LLM_MODEL, messages=convo, temperature=0.4)
    return final.choices[0].message.content or "", cards


@app.get("/api/health")
async def health():
    return {"ok": True, "llm": bool(llm), "model": LLM_MODEL if llm else None, "supabase": database.get_supabase() is not None}


@app.post("/api/chat")
async def chat(req: ChatRequest, user: Optional[dict] = Depends(optional_user)):
    if not req.messages or req.messages[-1].role != "user":
        raise HTTPException(status_code=400, detail="The last message must come from the user.")
    if llm is not None:
        try:
            reply, cards = await agent_loop(req.messages)
            return {"reply": reply, "cards": cards, "options": QUICK_REPLIES.get(question_in(reply), []), "mode": "llm"}
        except Exception as exc:
            print(f"[nomad] LLM call failed, using the offline planner: {exc}")
    reply, cards = await offline_plan(req.messages)
    return {"reply": reply, "cards": cards, "options": QUICK_REPLIES.get(question_in(reply), []), "mode": "offline"}


@app.get("/api/trips")
async def get_trips(user: dict = Depends(required_user)):
    return {"trips": await database.list_trips(user["id"])}


@app.put("/api/trips/{trip_id}")
async def put_trip(trip_id: str, trip: TripPayload, user: dict = Depends(required_user)):
    trip.id = trip_id
    saved = await database.upsert_trip(user["id"], trip.model_dump())
    return {"saved": saved}


@app.delete("/api/trips/{trip_id}")
async def remove_trip(trip_id: str, user: dict = Depends(required_user)):
    return {"deleted": await database.delete_trip(user["id"], trip_id)}
