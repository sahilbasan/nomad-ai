import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Mic, MicOff, Send, Volume2, X } from 'lucide-react'

function playTone(type = 'open') {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    const notes = type === 'open' ? [523.25, 659.25, 783.99] : [659.25, 440]
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.08)

      gain.gain.setValueAtTime(0.001, now + idx * 0.08)
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.08 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.38)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.08)
      osc.stop(now + idx * 0.08 + 0.4)
    })
  } catch {
    /* Ignore if audio context is blocked */
  }
}

function cleanForSpeech(text) {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[*#_`~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
}

export default function VoiceModal({ onClose, onTurn }) {
  const [status, setStatus] = useState('listening') // 'listening' | 'thinking' | 'speaking' | 'muted' | 'unsupported'
  const [transcript, setTranscript] = useState('')
  const [replyText, setReplyText] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [level, setLevel] = useState(0)
  const [morphTick, setMorphTick] = useState(0)

  const recognitionRef = useRef(null)
  const audioStreamRef = useRef(null)
  const rafRef = useRef(null)
  const activeRef = useRef(true)
  const statusRef = useRef('listening')
  const transcriptRef = useRef('')
  const onTurnRef = useRef(onTurn)

  useEffect(() => {
    onTurnRef.current = onTurn
  }, [onTurn])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    const interval = setInterval(() => {
      setMorphTick((t) => t + 1)
    }, 320)
    return () => clearInterval(interval)
  }, [])

  const startMicMeter = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioStreamRef.current = stream
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      const ctx = new AudioCtx()
      const src = ctx.createMediaStreamSource(stream)
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 256
      src.connect(analyser)
      const data = new Uint8Array(analyser.frequencyBinCount)

      const loop = () => {
        if (!activeRef.current) return
        analyser.getByteFrequencyData(data)
        let sum = 0
        for (let i = 0; i < data.length; i++) sum += data[i]
        const avg = sum / data.length / 128
        setLevel((prev) => prev * 0.65 + Math.min(1, avg * 1.8) * 0.35)
        rafRef.current = requestAnimationFrame(loop)
      }
      loop()
    } catch {
      setErrorMsg('Microphone permission blocked. Allow mic access in your browser address bar.')
    }
  }, [])

  const speak = useCallback((text, onDone) => {
    if (!('speechSynthesis' in window)) {
      onDone?.()
      return
    }
    window.speechSynthesis.cancel()
    const utter = new SpeechSynthesisUtterance(cleanForSpeech(text))
    utter.rate = 1.03
    utter.pitch = 1.02

    const voices = window.speechSynthesis.getVoices()
    const preferred =
      voices.find((v) => /en-IN/i.test(v.lang)) ||
      voices.find((v) => /Google|Natural|Aria|Jenny/i.test(v.name)) ||
      voices.find((v) => /en/i.test(v.lang))
    if (preferred) utter.voice = preferred

    const pulse = setInterval(() => {
      setLevel(0.35 + Math.random() * 0.55)
    }, 140)

    utter.onend = () => {
      clearInterval(pulse)
      setLevel(0)
      onDone?.()
    }
    utter.onerror = () => {
      clearInterval(pulse)
      setLevel(0)
      onDone?.()
    }

    window.speechSynthesis.speak(utter)
  }, [])

  const processSpokenText = useCallback(async (spoken, resumeListening) => {
    const clean = spoken.trim()
    if (!clean) {
      resumeListening()
      return
    }

    setStatus('thinking')
    setLevel(0.15)
    try {
      const answer = await onTurnRef.current(clean)
      if (!activeRef.current) return
      setReplyText(answer || '')
      setStatus('speaking')
      speak(answer || 'Here is what I found.', () => {
        if (activeRef.current && statusRef.current !== 'muted') {
          setReplyText('')
          resumeListening()
        }
      })
    } catch {
      if (activeRef.current) resumeListening()
    }
  }, [speak])

  const startListening = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setStatus('unsupported')
      return
    }

    try {
      recognitionRef.current?.abort()
    } catch {
      /* ignore */
    }

    const rec = new SpeechRecognition()
    rec.lang = 'en-IN'
    rec.interimResults = true
    rec.continuous = false
    recognitionRef.current = rec

    let finalPhrase = ''
    transcriptRef.current = ''

    rec.onstart = () => {
      if (activeRef.current) {
        setStatus('listening')
        setTranscript('')
        setErrorMsg('')
      }
    }

    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript
        if (e.results[i].isFinal) finalPhrase += piece
        else interim += piece
      }
      const currentText = (finalPhrase || interim).trim()
      transcriptRef.current = currentText
      setTranscript(currentText)
    }

    rec.onerror = (e) => {
      if (!activeRef.current || statusRef.current === 'muted') return
      if (e.error === 'not-allowed') {
        setErrorMsg('Microphone permission denied. Enable it in browser site settings.')
        setStatus('muted')
        return
      }
      if (e.error === 'network') {
        setErrorMsg('Speech service requires Chrome or Edge with internet access.')
        return
      }
      if (e.error === 'no-speech' || e.error === 'aborted') {
        setTimeout(() => {
          if (activeRef.current && statusRef.current === 'listening') startListening()
        }, 300)
      }
    }

    rec.onend = () => {
      if (!activeRef.current || statusRef.current === 'muted' || statusRef.current === 'thinking') return
      const spoken = (finalPhrase || transcriptRef.current).trim()
      if (!spoken) {
        setTimeout(() => {
          if (activeRef.current && statusRef.current === 'listening') startListening()
        }, 250)
        return
      }
      processSpokenText(spoken, startListening)
    }

    try {
      rec.start()
    } catch {
      /* ignore rapid restart */
    }
  }, [processSpokenText])

  // Run ONLY once on mount and clean up ONLY on unmount
  useEffect(() => {
    activeRef.current = true
    playTone('open')
    startMicMeter()
    const boot = setTimeout(() => startListening(), 250)

    return () => {
      activeRef.current = false
      clearTimeout(boot)
      cancelAnimationFrame(rafRef.current)
      window.speechSynthesis?.cancel()
      try {
        recognitionRef.current?.abort()
      } catch {
        /* ignore */
      }
      audioStreamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleClose = () => {
    playTone('close')
    onClose()
  }

  const toggleMute = () => {
    if (status === 'muted') {
      startListening()
    } else {
      window.speechSynthesis?.cancel()
      try {
        recognitionRef.current?.abort()
      } catch {
        /* ignore */
      }
      setLevel(0)
      setStatus('muted')
    }
  }

  const sendCapturedNow = () => {
    const current = transcriptRef.current.trim()
    if (!current) return
    try {
      recognitionRef.current?.abort()
    } catch {
      /* ignore */
    }
    processSpokenText(current, startListening)
  }

  const shapes = [
    '54% 46% 42% 58% / 60% 45% 55% 40%',
    '42% 58% 62% 38% / 44% 62% 38% 56%',
    '60% 40% 48% 52% / 52% 38% 62% 48%',
    '46% 54% 38% 62% / 58% 52% 48% 42%',
  ]
  const activeRadius =
    status === 'listening' || status === 'speaking'
      ? shapes[morphTick % shapes.length]
      : '50% 50% 50% 50% / 50% 50% 50% 50%'

  const dynamicScale =
    status === 'speaking'
      ? 1.06 + level * 0.28
      : status === 'listening'
        ? 1 + level * 0.24
        : status === 'thinking'
          ? 0.94
          : 0.92

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-forest/80 px-6 py-10 text-white backdrop-blur-2xl select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Nomad Live Voice"
    >
      <div className="flex w-full max-w-2xl items-center justify-between">
        <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 backdrop-blur-md">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              status === 'muted'
                ? 'bg-white/40'
                : 'animate-pulse bg-lime shadow-[0_0_12px_#76FA4E]'
            }`}
          />
          <span className="text-xs font-bold tracking-wider text-white/90 uppercase">
            {status === 'listening' && 'Nomad Live · Listening'}
            {status === 'thinking' && 'Planning your trip...'}
            {status === 'speaking' && 'Nomad is speaking'}
            {status === 'muted' && 'Microphone paused'}
            {status === 'unsupported' && 'Open in Chrome or Edge'}
          </span>
        </div>

        <button
          onClick={handleClose}
          aria-label="Close voice mode"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition hover:bg-white/20"
        >
          <X size={20} />
        </button>
      </div>

      <div className="relative flex flex-col items-center justify-center">
        <motion.div
          animate={{
            scale: status === 'speaking' ? [1.2, 1.45, 1.2] : [1.05, 1.22, 1.05],
            opacity: status === 'muted' ? 0.12 : 0.32,
          }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute h-64 w-64 rounded-full bg-lime blur-3xl"
        />

        <motion.div
          animate={{
            borderRadius: activeRadius,
            scale: dynamicScale * 1.14,
            rotate: status === 'thinking' ? 360 : morphTick * 28,
          }}
          transition={{
            borderRadius: { duration: 0.45, ease: 'easeInOut' },
            scale: { type: 'spring', stiffness: 180, damping: 16 },
            rotate: { duration: status === 'thinking' ? 2.4 : 0.8, ease: 'linear' },
          }}
          className="pointer-events-none absolute h-52 w-52 border-2 border-lime/45 bg-lime/10 backdrop-blur-sm"
        />

        <motion.div
          animate={{
            borderRadius: activeRadius,
            scale: dynamicScale,
            rotate: -morphTick * 18,
          }}
          transition={{
            borderRadius: { duration: 0.4, ease: 'easeInOut' },
            scale: { type: 'spring', stiffness: 220, damping: 15 },
            rotate: { duration: 0.8, ease: 'easeOut' },
          }}
          style={{
            background:
              status === 'speaking'
                ? 'radial-gradient(circle at 30% 30%, #B8FF9E, #76FA4E 55%, #2D6A36 100%)'
                : 'radial-gradient(circle at 30% 30%, #98FF78, #76FA4E 60%, #1F4D26 100%)',
          }}
          className="relative flex h-44 w-44 items-center justify-center shadow-[0_0_60px_rgba(118,250,78,0.45)]"
        >
          <div className="flex items-center gap-1.5">
            {[0.6, 1, 0.75, 0.9, 0.55].map((mult, idx) => (
              <motion.span
                key={idx}
                animate={{
                  height:
                    status === 'muted'
                      ? 8
                      : Math.max(10, Math.min(48, 12 + level * 46 * mult)),
                }}
                transition={{ type: 'spring', stiffness: 300, damping: 18 }}
                className="w-1.5 rounded-full bg-forest"
              />
            ))}
          </div>
        </motion.div>

        <div className="mt-10 max-w-lg text-center">
          {errorMsg ? (
            <p className="rounded-xl bg-red-500/20 px-4 py-2 text-sm text-red-200">
              {errorMsg}
            </p>
          ) : transcript && status !== 'speaking' ? (
            <p className="text-lg font-semibold leading-snug text-white">
              “{transcript}”
            </p>
          ) : replyText && status === 'speaking' ? (
            <p className="line-clamp-3 text-base leading-relaxed text-sage">
              {cleanForSpeech(replyText)}
            </p>
          ) : (
            <p className="text-sm text-white/65">
              {status === 'unsupported'
                ? 'Open http://localhost:5173 in Google Chrome or Microsoft Edge for voice.'
                : 'Ask about trains, hotels, or a weekend itinerary...'}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        <button
          onClick={toggleMute}
          aria-label={status === 'muted' ? 'Unmute microphone' : 'Mute microphone'}
          className={`flex h-14 w-14 items-center justify-center rounded-full border transition ${
            status === 'muted'
              ? 'border-red-400/50 bg-red-500/20 text-red-200 hover:bg-red-500/30'
              : 'border-white/25 bg-white/15 text-white hover:bg-white/25'
          }`}
        >
          {status === 'muted' ? <MicOff size={22} /> : <Mic size={22} />}
        </button>

        {status === 'listening' && transcript.trim().length > 0 && (
          <button
            onClick={sendCapturedNow}
            aria-label="Send spoken message now"
            className="flex items-center gap-2 rounded-full bg-lime px-5 py-3.5 text-sm font-extrabold text-forest shadow-lg transition hover:bg-lime-hover"
          >
            <Send size={16} /> Send now
          </button>
        )}

        {status === 'speaking' && (
          <button
            onClick={() => {
              window.speechSynthesis?.cancel()
              setReplyText('')
              startListening()
            }}
            aria-label="Interrupt and speak"
            className="flex items-center gap-2 rounded-full bg-lime px-5 py-3.5 text-sm font-extrabold text-forest shadow-lg transition hover:bg-lime-hover"
          >
            <Volume2 size={18} /> Interrupt
          </button>
        )}

        <button
          onClick={handleClose}
          aria-label="End voice session"
          className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white shadow-lg transition hover:bg-red-600"
        >
          <X size={22} />
        </button>
      </div>
    </motion.div>
  )
}