import { useCallback, useEffect, useState } from 'react'
import { AnimatePresence, motion, motionValue, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { ArrowRight, Bookmark, ChevronLeft, ChevronRight, Star } from 'lucide-react'

import ladakhBg from '../../public/destinations/ladakh-bg.jpg'
import ladakhCard from '../../public/destinations/ladakh-card.jpg'
import goaBg from '../../public/destinations/goa-bg.jpg'
import goaCard from '../../public/destinations/goa-card.jpg'
import jaipurBg from '../../public/destinations/jaipur-bg.jpg'
import jaipurCard from '../../public/destinations/jaipur-card.jpg'
import munnarBg from '../../public/destinations/munnar-bg.jpg'
import munnarCard from '../../public/destinations/munnar-card.jpg'
import baliBg from '../../public/destinations/bali-bg.jpg'
import baliCard from '../../public/destinations/bali-card.jpg'

const THEMES = {
  mountain: {
    sky: ['#7FB2DE', '#F6E8CF'], sun: '#FFF3C4', colors: ['#9DB4CC', '#5C7690', '#22384A'],
    paths: ['M0 560 L200 380 L360 520 L560 300 L780 540 L980 360 L1200 560 L1400 400 L1600 540 V900 H0Z',
      'M0 660 L240 470 L420 620 L640 450 L860 650 L1120 480 L1340 660 L1600 520 V900 H0Z',
      'M0 790 L300 640 L520 770 L800 620 L1060 780 L1360 650 L1600 770 V900 H0Z'],
  },
  beach: {
    sky: ['#FF9F6B', '#FFE9BE'], sun: '#FFF6D6', colors: ['#52B9C6', '#2A93A8', '#F2D49B'],
    paths: ['M0 600 H1600 V900 H0Z',
      'M0 690 Q200 650 400 690 T800 690 T1200 690 T1600 690 V900 H0Z',
      'M0 800 Q400 745 800 800 T1600 790 V900 H0Z'],
  },
  dunes: {
    sky: ['#F4A261', '#FBE3B1'], sun: '#FFF1CF', colors: ['#E9B872', '#C98A4B', '#8E5A2E'],
    paths: ['M0 650 Q300 520 620 620 T1240 600 T1600 650 V900 H0Z',
      'M0 730 Q360 610 760 710 T1600 700 V900 H0Z',
      'M0 830 Q420 730 900 810 T1600 800 V900 H0Z'],
  },
  water: {
    sky: ['#BFE3D0', '#F3F8E4'], sun: '#FFFBE0', colors: ['#7FB59A', '#3E8E86', '#1F5B57'],
    paths: ['M0 610 Q100 520 200 610 T400 600 T600 610 T800 590 T1000 610 T1200 600 T1400 610 T1600 600 V900 H0Z',
      'M0 660 H1600 V900 H0Z',
      'M0 810 Q400 765 800 810 T1600 800 V900 H0Z'],
  },
  hills: {
    sky: ['#CFE8F2', '#F2F7E6'], sun: '#FFFBE0', colors: ['#A8CC8A', '#6FA35C', '#2F6B3E'],
    paths: ['M0 570 Q300 450 640 550 T1300 530 T1600 570 V900 H0Z',
      'M0 660 Q350 550 760 650 T1600 630 V900 H0Z',
      'M0 780 Q400 690 900 770 T1600 750 V900 H0Z'],
  },
}

export const DESTINATIONS = [
  {
    id: 'ladakh',
    name: 'LADAKH',
    region: 'Jammu & Kashmir',
    theme: 'mountain',
    bgImage: ladakhBg,
    cardImage: ladakhCard,
    rating: 5,
    line: 'High passes, blue lakes and monasteries above the clouds.',
    season: 'Jun to Sep',
    cost: '₹16,000',
    days: 6,
  },
  {
    id: 'goa',
    name: 'GOA',
    region: 'Konkan Coast',
    theme: 'beach',
    bgImage: goaBg,
    cardImage: goaCard,
    rating: 5,
    line: 'Quiet southern beaches, shack lunches and old Portuguese lanes.',
    season: 'Nov to Feb',
    cost: '₹9,000',
    days: 4,
  },
  {
    id: 'jaipur',
    name: 'JAIPUR',
    region: 'Rajasthan',
    theme: 'dunes',
    bgImage: jaipurBg,
    cardImage: jaipurCard,
    rating: 4,
    line: 'Hill forts, bazaars and sunsets over the Aravallis.',
    season: 'Oct to Mar',
    cost: '₹8,000',
    days: 3,
  },
  {
    id: 'munnar',
    name: 'MUNNAR',
    region: 'Kerala',
    theme: 'hills',
    bgImage: munnarBg,
    cardImage: munnarCard,
    rating: 5,
    line: 'Tea slopes, mist at sunrise and cool evenings.',
    season: 'Sep to May',
    cost: '₹8,500',
    days: 3,
  },
  {
    id: 'bali',
    name: 'BALI',
    region: 'Indonesia',
    theme: 'beach',
    bgImage: baliBg,
    cardImage: baliCard,
    rating: 5,
    line: 'Rice terraces, surf towns and temples by the sea.',
    season: 'Apr to Oct',
    cost: '₹45,000',
    days: 6,
  },
]

const ZERO = motionValue(0)

function Layer({ d, fill, depth, px, py }) {
  const x = useTransform(px, (v) => v * depth)
  const y = useTransform(py, (v) => v * depth * 0.5)
  return <motion.path d={d} fill={fill} style={{ x, y }} />
}

export function Scene({ theme, image, alt = '', px = ZERO, py = ZERO, drift = false }) {
  const [imgError, setImgError] = useState(false)
  const imgX = useTransform(px, (v) => v * -18)
  const imgY = useTransform(py, (v) => v * -10)

  useEffect(() => {
    setImgError(false)
  }, [image])

  if (image && !imgError) {
    return (
      <motion.img
        src={image}
        alt={alt}
        onError={() => setImgError(true)}
        style={{ x: imgX, y: imgY }}
        className="absolute inset-0 h-full w-full object-cover"
      />
    )
  }

  const t = THEMES[theme]
  const gid = `sky-${theme}-${drift ? 'l' : 's'}`
  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sky[0]} />
          <stop offset="1" stopColor={t.sky[1]} />
        </linearGradient>
      </defs>
      <rect width="1600" height="900" fill={`url(#${gid})`} />
      <circle cx="1180" cy="290" r="110" fill={t.sun} opacity="0.9" />
      {drift && (
        <g style={{ animation: 'drift 24s ease-in-out infinite alternate' }} opacity="0.7" fill="#fff">
          <ellipse cx="420" cy="230" rx="150" ry="26" />
          <ellipse cx="520" cy="205" rx="90" ry="24" />
          <ellipse cx="1000" cy="150" rx="120" ry="20" />
        </g>
      )}
      {t.paths.map((d, i) => <Layer key={i} d={d} fill={t.colors[i]} depth={(i + 1) * -14} px={px} py={py} />)}
    </svg>
  )
}

export default function ExploreSection({ onPlan }) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [saved, setSaved] = useState({})
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const px = useSpring(mx, { stiffness: 60, damping: 18 })
  const py = useSpring(my, { stiffness: 60, damping: 18 })

  const count = DESTINATIONS.length
  const dest = DESTINATIONS[index]

  const upcomingCards = Array.from({ length: count - 1 }, (_, offset) => {
    const targetIndex = (index + 1 + offset) % count
    return { ...DESTINATIONS[targetIndex], targetIndex }
  })

  const go = useCallback((step) => setIndex((i) => (i + step + count) % count), [count])

  const toggleSave = (e, id) => {
    e.stopPropagation()
    setSaved((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const timer = setInterval(() => go(1), 7000)
    return () => clearInterval(timer)
  }, [paused, go])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 2)
    my.set(((e.clientY - r.top) / r.height - 0.5) * 2)
  }

  return (
    <section
      className="relative h-full w-full overflow-hidden bg-forest select-none"
      aria-roledescription="carousel"
      aria-label="Explore destinations"
      onMouseMove={onMove}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* 1. Fullscreen Exploded Background View */}
      <AnimatePresence initial={false}>
        <motion.div
          key={dest.id}
          className="absolute -inset-[3%]"
          initial={{ opacity: 0, scale: 1.12 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        >
          <Scene theme={dest.theme} image={dest.bgImage} alt={dest.name} px={px} py={py} drift />
        </motion.div>
      </AnimatePresence>

      {/* Atmospheric Readability Vignettes */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-forest/90 via-forest/40 to-transparent" />

      {/* 2. Left Vertical Timeline & Slide Counter (01 / 05) */}
      <div className="absolute bottom-8 left-5 top-24 z-20 hidden flex-col items-center justify-between md:flex lg:left-8">
        <div className="relative flex flex-1 flex-col items-center justify-between py-4">
          <div className="absolute inset-y-4 w-[1.5px] bg-white/25" />
          {DESTINATIONS.map((d, i) => {
            const active = i === index
            return (
              <button
                key={d.id}
                onClick={() => setIndex(i)}
                aria-label={`Jump to ${d.name}`}
                className="relative z-10 flex h-5 w-5 items-center justify-center"
              >
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    active ? 'h-3 w-3 bg-lime ring-4 ring-white/20' : 'h-1.5 w-1.5 bg-white/60 hover:bg-white'
                  }`}
                />
              </button>
            )
          })}
        </div>

        <div className="mt-4 -rotate-90 font-mono text-xs tracking-widest text-white/80">
          <span className="font-bold text-white">{String(index + 1).padStart(2, '0')}</span>
          <span className="mx-1 text-white/40">/</span>
          <span>{String(count).padStart(2, '0')}</span>
        </div>
      </div>

      {/* 3. Main Split Content: Left Hero Details + Right Portrait Card Deck */}
      <div className="relative z-10 flex h-full flex-col justify-end pb-20 pl-6 pr-0 md:flex-row md:items-center md:justify-between md:pb-0 md:pl-20 lg:pl-24">
        {/* Left Hero Typography & Explore CTA */}
        <div className="max-w-lg pr-6 md:max-w-xl" aria-live="polite">
          <AnimatePresence mode="wait">
            <motion.div
              key={dest.id}
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -24 }}
              transition={{ duration: 0.45, ease: 'easeOut' }}
            >
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime">
                {dest.region}
              </p>
              <h2 className="wordmark mt-1 text-6xl font-black tracking-tight text-white drop-shadow-sm sm:text-7xl lg:text-8xl">
                {dest.name}
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-white/85 sm:text-base">
                {dest.line}
              </p>
              <p className="mt-2.5 text-xs font-medium text-white/65">
                Best in {dest.season} · {dest.days}-day trip from {dest.cost}
              </p>

              <button
                onClick={() => onPlan(`Plan a ${dest.days}-day budget trip to ${dest.name}`)}
                className="mt-7 inline-flex items-center gap-3 rounded-xl bg-lime px-6 py-3.5 text-sm font-extrabold text-forest shadow-lg transition-all hover:scale-[1.02] hover:bg-lime-hover"
              >
                Explore <ArrowRight size={16} />
              </button>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Right Portrait Cards Strip */}
        <div className="mt-8 flex items-end gap-5 overflow-hidden pl-1 md:mt-0 md:w-[46%] lg:w-[44%]">
          <AnimatePresence initial={false}>
            {upcomingCards.slice(0, 3).map((card, idx) => {
              const isNext = idx === 0
              const isSaved = !!saved[card.id]
              return (
                <motion.div
                  layout
                  key={card.id}
                  onClick={() => setIndex(card.targetIndex)}
                  initial={{ opacity: 0, x: 60 }}
                  animate={{
                    opacity: isNext ? 1 : 0.85,
                    x: 0,
                    scale: isNext ? 1 : 0.94,
                  }}
                  exit={{ opacity: 0, x: -40 }}
                  whileHover={{ y: -6, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 240, damping: 24 }}
                  className="group w-44 shrink-0 cursor-pointer sm:w-52 lg:w-56"
                >
                  {/* Card Header: Region + 5 Stars */}
                  <div className="mb-2.5 px-0.5">
                    <p className="truncate text-sm font-bold text-white drop-shadow">
                      {card.region}
                    </p>
                    <div className="mt-1 flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, starIdx) => (
                        <Star
                          key={starIdx}
                          size={10}
                          className={
                            starIdx < card.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'fill-white/25 text-white/25'
                          }
                        />
                      ))}
                    </div>
                  </div>

                  {/* Portrait Card Frame */}
                  <div
                    className={`relative h-64 w-full overflow-hidden rounded-2xl border shadow-2xl sm:h-72 lg:h-80 ${
                      isNext ? 'border-white/40' : 'border-white/20'
                    }`}
                  >
                    <Scene theme={card.theme} image={card.cardImage || card.bgImage} alt={card.name} />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/15 transition-opacity group-hover:opacity-90" />

                    {/* Top-Right Circular Bookmark Badge */}
                    <button
                      type="button"
                      onClick={(e) => toggleSave(e, card.id)}
                      aria-label={`Bookmark ${card.name}`}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white text-forest shadow-md transition-transform hover:scale-110"
                    >
                      <Bookmark
                        size={14}
                        className={isSaved ? 'fill-forest text-forest' : 'text-forest'}
                      />
                    </button>

                    {/* Bottom Card Destination Label */}
                    <div className="absolute bottom-3.5 left-4 right-4">
                      <p className="text-xs font-extrabold tracking-wider text-white">
                        {card.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-white/75">
                        {card.days} Days · {card.cost}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* 4. Bottom-Center Circular Carousel Controls */}
      <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3">
        <button
          onClick={() => go(-1)}
          aria-label="Previous destination"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30"
        >
          <ChevronLeft size={18} />
        </button>
        <button
          onClick={() => go(1)}
          aria-label="Next destination"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md transition hover:bg-white/30"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  )
}