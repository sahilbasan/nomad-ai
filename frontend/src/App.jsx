import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring } from 'framer-motion'
import { ArrowUp, AudioLines, Menu } from 'lucide-react'
import { supabase } from './supabaseClient'
import Sidebar, { CompassMark } from './components/Sidebar'
import AuthModal from './components/AuthModal'
import ExploreSection from './components/ExploreSection'
import TripCards from './components/TripCards'
import VoiceModal from './components/VoiceModal'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const STORE = 'nomad.trips.v1'

const SUGGESTIONS = [
  'Plan 3 days in Goa from Bengaluru for 4 friends under ₹20,000',
  'Cheapest way from Mysuru to Munnar this weekend',
  'Budget stays in Jaipur for 2 nights',
  'What will a 5-day trip to Ladakh cost?',
]

const WELCOME_PHRASES = [
  'Where to next?',
  'Weekend in Goa?',
  'Road trip to Ladakh?',
  'Escape to Munnar?',
]

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`)

function loadLocal() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || []
  } catch {
    return []
  }
}

function RichText({ text }) {
  return (
    <div className="space-y-2 leading-relaxed">
      {text.split('\n').map((line, i) => {
        if (!line.trim()) return null
        const bullet = /^\s*[-*•]\s+/.test(line)
        const parts = line.replace(/^\s*[-*•]\s+/, '').split(/(\*\*[^*]+\*\*)/g)
          .map((p, j) => (p.startsWith('**') ? <strong key={j}>{p.slice(2, -2)}</strong> : p))
        return bullet ? <li key={i} className="ml-5 list-disc">{parts}</li> : <p key={i}>{parts}</p>
      })}
    </div>
  )
}

function Typing() {
  return (
    <div className="flex items-center gap-1.5 py-2" role="status" aria-label="Nomad is thinking">
      {[0, 1, 2].map((i) => <span key={i} className="typing-dot h-2 w-2 rounded-full bg-moss" style={{ animationDelay: `${i * 0.15}s` }} />)}
    </div>
  )
}

function WelcomeHeader() {
  const [phraseIdx, setPhraseIdx] = useState(0)
  const [text, setText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    const current = WELCOME_PHRASES[phraseIdx]
    const delay = isDeleting ? 45 : text.length === current.length ? 1800 : 85

    const timer = setTimeout(() => {
      if (!isDeleting && text.length < current.length) {
        setText(current.slice(0, text.length + 1))
      } else if (!isDeleting && text.length === current.length) {
        setIsDeleting(true)
      } else if (isDeleting && text.length > 0) {
        setText(current.slice(0, text.length - 1))
      } else {
        setIsDeleting(false)
        setPhraseIdx((prev) => (prev + 1) % WELCOME_PHRASES.length)
      }
    }, delay)

    return () => clearTimeout(timer)
  }, [text, isDeleting, phraseIdx])

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      <motion.div
        animate={{ rotate: [0, 10, -8, 0] }}
        transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
        className="inline-block"
      >
        <CompassMark size={52} />
      </motion.div>

      <h1 className="wordmark mt-5 min-h-[1.15em] text-5xl leading-[1.02] md:text-6xl">
        {text}
        <motion.span
          animate={{ opacity: [1, 0] }}
          transition={{ duration: 0.55, repeat: Infinity, repeatType: 'reverse' }}
          className="ml-1 inline-block h-[0.85em] w-[4px] translate-y-[2px] rounded-full bg-lime align-baseline"
          aria-hidden="true"
        />
      </h1>
    </motion.div>
  )
}

function AmbientRippleBackdrop({ ripples, cursorX, cursorY, active }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <motion.div
        animate={{ x: [0, 35, -20, 0], y: [0, -25, 20, 0], scale: [1, 1.08, 0.96, 1] }}
        transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[#76FA4E]/25 blur-[110px]"
      />
      <motion.div
        animate={{ x: [0, -40, 25, 0], y: [0, 30, -20, 0], scale: [1, 0.94, 1.06, 1] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-32 -right-24 h-[480px] w-[480px] rounded-full bg-[#B5D376]/35 blur-[120px]"
      />
      <div className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 rounded-full bg-[#76FA4E]/15 blur-[95px]" />

      <div className="absolute inset-0 bg-canvas/55 backdrop-blur-2xl" />

      <motion.div
        style={{ x: cursorX, y: cursorY }}
        animate={{ opacity: active ? 1 : 0 }}
        transition={{ duration: 0.25 }}
        className="absolute -left-36 -top-36 h-72 w-72 rounded-full bg-[#76FA4E]/25 blur-3xl"
      />

      <AnimatePresence>
        {ripples.map((r) => (
          <motion.span
            key={r.id}
            initial={{ opacity: 0.55, scale: 0.15 }}
            animate={{ opacity: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.35, ease: [0.16, 1, 0.3, 1] }}
            style={{ left: r.x - 110, top: r.y - 110 }}
            className="absolute h-[220px] w-[220px] rounded-full border border-[#76FA4E]/60 shadow-[0_0_24px_rgba(118,250,78,0.25)]"
          />
        ))}
      </AnimatePresence>
    </div>
  )
}

export default function App() {
  const [session, setSession] = useState(null)
  const [conversations, setConversations] = useState(loadLocal)
  const [activeId, setActiveId] = useState(null)
  const [view, setView] = useState('chat')
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [ripples, setRipples] = useState([])
  const [hoveringCanvas, setHoveringCanvas] = useState(false)
  const endRef = useRef(null)
  const areaRef = useRef(null)
  const lastRippleRef = useRef(0)

  const rawX = useMotionValue(-500)
  const rawY = useMotionValue(-500)
  const cursorX = useSpring(rawX, { stiffness: 120, damping: 22 })
  const cursorY = useSpring(rawY, { stiffness: 120, damping: 22 })

  const user = session?.user || null
  const token = session?.access_token
  const active = conversations.find((c) => c.id === activeId) || null
  const messages = active?.messages || []

  const spawnRipple = useCallback((x, y) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
    setRipples((prev) => [...prev.slice(-10), { id, x, y }])
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id))
    }, 1400)
  }, [])

  const handleCanvasMove = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    rawX.set(x)
    rawY.set(y)

    const now = performance.now()
    if (now - lastRippleRef.current > 140) {
      lastRippleRef.current = now
      spawnRipple(x, y)
    }
  }, [rawX, rawY, spawnRipple])

  const handleCanvasClick = useCallback((e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    spawnRipple(e.clientX - rect.left, e.clientY - rect.top)
  }, [spawnRipple])

  useEffect(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(conversations))
    } catch {
      /* storage full or unavailable */
    }
  }, [conversations])

  useEffect(() => {
    if (!supabase) return undefined
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      if (next) {
        setAuthOpen(false)
        if (window.location.hash.includes('access_token') || window.location.search.includes('code=')) {
          window.history.replaceState({}, '', window.location.pathname)
        }
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const authed = useCallback((extra = {}) => ({ ...extra, ...(token ? { Authorization: `Bearer ${token}` } : {}) }), [token])

  const pushRemote = useCallback((record) => {
    if (!token) return
    fetch(`${API}/api/trips/${record.id}`, {
      method: 'PUT', headers: authed({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id: record.id, title: record.title, messages: record.messages, updated_at: new Date(record.updatedAt).toISOString() }),
    }).catch(() => {})
  }, [token, authed])

  useEffect(() => {
    if (!token) return
    fetch(`${API}/api/trips`, { headers: authed() })
      .then((r) => (r.ok ? r.json() : { trips: [] }))
      .then(({ trips }) => {
        const remote = trips.map((t) => ({ id: t.id, title: t.title, messages: t.messages || [], updatedAt: Date.parse(t.updated_at) || Date.now() }))
        setConversations((local) => {
          const byId = new Map(local.map((c) => [c.id, c]))
          remote.forEach((r) => { const l = byId.get(r.id); if (!l || r.updatedAt > l.updatedAt) byId.set(r.id, r) })
          const remoteIds = new Set(remote.map((r) => r.id))
          local.filter((c) => !remoteIds.has(c.id)).forEach(pushRemote)
          return [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt)
        })
      })
      .catch(() => {})
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages.length, busy])

  const commit = (record) => setConversations((prev) => [record, ...prev.filter((c) => c.id !== record.id)])

  const send = async (text, fresh = false) => {
    const content = text.trim()
    if (!content || busy) return ''
    const base = fresh ? null : active
    const id = base?.id || uid()
    const title = base?.title || content.slice(0, 48)
    const withUser = [...(base?.messages || []), { role: 'user', content }]
    commit({ id, title, messages: withUser, updatedAt: Date.now() })
    setActiveId(id)
    setView('chat')
    setInput('')
    setBusy(true)
    let reply
    try {
      const res = await fetch(`${API}/api/chat`, {
        method: 'POST', headers: authed({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ messages: withUser.map(({ role, content: c }) => ({ role, content: c })) }),
      })
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      reply = { role: 'assistant', content: data.reply, cards: data.cards || [], options: data.options || [] }
    } catch {
      reply = { role: 'assistant', error: true, content: `I can't reach the Nomad server at ${API}. Start the backend (uvicorn main:app --reload in /backend) and send that again.` }
    }
    const record = { id, title, messages: [...withUser, reply], updatedAt: Date.now() }
    commit(record)
    setBusy(false)
    if (!reply.error) pushRemote(record)
    return reply.content
  }

  const remove = (id) => {
    setConversations((prev) => prev.filter((c) => c.id !== id))
    if (id === activeId) setActiveId(null)
    if (token) fetch(`${API}/api/trips/${id}`, { method: 'DELETE', headers: authed() }).catch(() => {})
  }

  const googleSignIn = async () => {
    setMenuOpen(false)
    if (!supabase) { setAuthOpen(true); return }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google', options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } },
    })
    if (error) setAuthOpen(true)
  }

  const startNew = () => { setActiveId(null); setView('chat'); setMenuOpen(false) }
  const planFromExplore = (prompt) => send(prompt, true)

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) }
  }
  const grow = (e) => {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`
  }

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar
        conversations={conversations} activeId={activeId} view={view} user={user} open={menuOpen}
        onNew={startNew} onSelect={(id) => { setActiveId(id); setView('chat'); setMenuOpen(false) }} onDelete={remove}
        onExplore={() => { setView('explore'); setMenuOpen(false) }}
        onSignIn={() => { setAuthOpen(true); setMenuOpen(false) }}
        onGoogle={googleSignIn} onSignOut={() => supabase?.auth.signOut()} onClose={() => setMenuOpen(false)}
      />

      <main
        onMouseMove={handleCanvasMove}
        onMouseEnter={() => setHoveringCanvas(true)}
        onMouseLeave={() => setHoveringCanvas(false)}
        onClick={handleCanvasClick}
        className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-canvas"
      >
        {view !== 'explore' && (
          <AmbientRippleBackdrop
            ripples={ripples}
            cursorX={cursorX}
            cursorY={cursorY}
            active={hoveringCanvas}
          />
        )}

        <button onClick={() => setMenuOpen(true)} className="absolute left-3 top-3 z-20 rounded-xl bg-white/90 p-2.5 text-forest shadow md:hidden" aria-label="Open menu">
          <Menu size={20} />
        </button>

        {view === 'explore' ? (
          <ExploreSection onPlan={planFromExplore} />
        ) : (
          <>
            <div ref={areaRef} className="scroll-soft relative z-10 flex-1 overflow-y-auto px-4 pb-4 pt-16 md:px-8 md:pt-8">
              {messages.length === 0 ? (
                <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center pb-10">
                  <WelcomeHeader />
                  <p className="mt-3 max-w-md text-base text-moss">Tell me where you're headed. I'll compare stays, trains, buses and flights, and work out what it will cost.</p>
                  <div className="mt-8 grid gap-3 sm:grid-cols-2">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="rounded-2xl border border-line/80 bg-white/75 p-4 text-left text-sm font-semibold leading-snug backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-forest hover:bg-white/95 hover:shadow-md"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mx-auto max-w-3xl space-y-6">
                  {messages.map((m, i) => (
                    <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
                      className={m.role === 'user' ? 'flex justify-end' : 'flex gap-3'}>
                      {m.role === 'user' ? (
                        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-forest px-4 py-2.5 text-sm text-white shadow-sm">{m.content}</div>
                      ) : (
                        <>
                          <div className="mt-0.5 shrink-0"><CompassMark size={28} /></div>
                          <div className="min-w-0 flex-1 text-sm">
                            <div className={m.error ? 'rounded-xl bg-red-50/90 px-3 py-2 text-red-700 backdrop-blur-sm' : ''}><RichText text={m.content} /></div>
                            <TripCards cards={m.cards} />
                            {i === messages.length - 1 && !busy && m.options?.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {m.options.map((o) => (
                                  <button key={o} onClick={() => send(o)}
                                    className="rounded-full border border-line bg-white/80 px-4 py-2 text-sm font-semibold text-forest backdrop-blur-sm transition-colors hover:border-forest hover:bg-lime">
                                    {o}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </motion.div>
                  ))}
                  {busy && <div className="flex gap-3"><div className="shrink-0"><CompassMark size={28} /></div><Typing /></div>}
                  <div ref={endRef} />
                </div>
              )}
            </div>

            <div className="relative z-10 px-4 pb-4 md:px-8 md:pb-6">
              <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-3xl border border-line/80 bg-white/80 p-2 pl-5 shadow-sm backdrop-blur-md focus-within:border-forest focus-within:bg-white/95">
                <textarea
                  value={input} onChange={grow} onKeyDown={onKey} rows={1} aria-label="Message Nomad"
                  placeholder="Ask about a trip, a route or a budget"
                  className="max-h-40 flex-1 resize-none bg-transparent py-2.5 text-sm outline-none placeholder:text-moss/60"
                />
                <button
                  type="button"
                  onClick={() => setVoiceOpen(true)}
                  disabled={busy}
                  aria-label="Talk to Nomad Live"
                  title="Nomad Live Voice"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-forest transition-all hover:scale-105 hover:border-forest hover:bg-lime/40 disabled:opacity-40"
                >
                  <AudioLines size={19} strokeWidth={2.3} />
                </button>
                <button onClick={() => send(input)} disabled={!input.trim() || busy} aria-label="Send"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime text-forest transition-colors hover:bg-lime-hover disabled:opacity-40">
                  <ArrowUp size={20} strokeWidth={3} />
                </button>
              </div>
            </div>
          </>
        )}
      </main>

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}

      <AnimatePresence>
        {voiceOpen && (
          <VoiceModal
            onClose={() => setVoiceOpen(false)}
            onTurn={(spokenText) => send(spokenText)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}