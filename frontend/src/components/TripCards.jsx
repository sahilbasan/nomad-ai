import { useState } from 'react'
import { Bed, Bus, CloudRain, Plane, Star, TrainFront, Wallet, ArrowRightLeft } from 'lucide-react'

const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
const card = 'rounded-2xl border border-line bg-white p-4 shadow-[0_1px_0_#DCE8CA]'
const Estimate = ({ show }) => show ? <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-bold text-moss">Estimate</span> : null

function Hotels({ data }) {
  return (
    <section className={card} aria-label={`Hotels in ${data.destination}`}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><Bed size={16} /> Stays in {data.destination}</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        {data.hotels.map((h) => (
          <article key={h.name} className="flex flex-col rounded-xl border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{h.name}</p>
                <p className="text-xs text-moss">{h.area}</p>
              </div>
              <span className="sage-badge flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold"><Star size={11} fill="#112214" /> {h.rating}</span>
            </div>
            <p className="mt-2 flex flex-wrap gap-1.5">
              {h.amenities.map((a) => <span key={a} className="rounded-full bg-canvas px-2 py-0.5 text-[11px] text-moss">{a}</span>)}
            </p>
            <div className="mt-3 flex items-end justify-between">
              <p><span className="text-lg font-black">{inr(h.price_per_night)}</span><span className="text-xs text-moss"> / night</span></p>
              <Estimate show={h.estimated} />
            </div>
            {data.nights > 0 && <p className="text-xs text-moss">{inr(h.price_per_night * data.nights)} for {data.nights} {data.nights === 1 ? 'night' : 'nights'}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}

const MODES = { train: ['Trains', TrainFront], bus: ['Buses', Bus], flight: ['Flights', Plane] }

function Transport({ data }) {
  const available = Object.keys(MODES).filter((m) => data.options.some((o) => o.mode === m))
  const [mode, setMode] = useState(available[0])
  if (!available.length) {
    return <section className={card}><p className="text-sm text-moss">{data.error || `No direct options found between ${data.origin} and ${data.destination}.`}</p></section>
  }
  const list = data.options.filter((o) => o.mode === mode).sort((a, b) => a.price - b.price)
  const Icon = MODES[mode][1]
  return (
    <section className={card} aria-label={`${data.origin} to ${data.destination}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold"><ArrowRightLeft size={16} /> {data.origin} to {data.destination} <span className="font-medium text-moss">· about {data.distance_km} km</span></h3>
        <div className="flex gap-1 rounded-xl bg-canvas p-1" role="tablist">
          {available.map((m) => {
            const I = MODES[m][1]
            return (
              <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${mode === m ? 'bg-forest text-white' : 'text-moss'}`}>
                <I size={14} /> {MODES[m][0]}
              </button>
            )
          })}
        </div>
      </div>
      <ul className="space-y-2">
        {list.map((o, i) => (
          <li key={`${o.operator}${o.class}`} className="flex items-center gap-3 rounded-xl border border-line p-3">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${i === 0 ? 'bg-lime' : 'bg-canvas'}`}><Icon size={17} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{o.operator} <span className="font-medium text-moss">· {o.class}</span></p>
              <p className="text-xs text-moss">{o.depart} to {o.arrive} · {o.duration}</p>
            </div>
            <div className="text-right">
              <p className="text-base font-black">{inr(o.price)}</p>
              {i === 0 ? <span className="text-[11px] font-bold text-forest">Lowest fare</span> : <Estimate show={o.estimated} />}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-moss">Fares are typical per-person estimates. Confirm on the operator's site before booking.</p>
    </section>
  )
}

const SEGMENTS = ['#112214', '#4A5D4E', '#76FA4E', '#B5D376', '#DCE8CA']

function Budget({ data }) {
  return (
    <section className={card} aria-label="Trip budget">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold"><Wallet size={16} /> Budget for {data.destination}</h3>
        <p className="text-xs text-moss">{data.days} days · {data.travellers} {data.travellers === 1 ? 'traveller' : 'travellers'}</p>
      </div>
      <p className="mt-2 text-3xl font-black tracking-tight">{inr(data.total)}</p>
      <p className="text-xs text-moss">About {inr(data.per_person)} each</p>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-canvas" role="img" aria-label="Budget split">
        {data.items.map((it, i) => <div key={it.label} style={{ width: `${(it.amount / data.total) * 100}%`, background: SEGMENTS[i % SEGMENTS.length] }} />)}
      </div>
      <ul className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {data.items.map((it, i) => (
          <li key={it.label} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-moss"><span className="h-2.5 w-2.5 rounded-full" style={{ background: SEGMENTS[i % SEGMENTS.length] }} />{it.label}</span>
            <span className="font-bold">{inr(it.amount)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Weather({ data }) {
  const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })
  return (
    <section className={card} aria-label={`Weather in ${data.destination}`}>
      <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold"><CloudRain size={16} /> Next 5 days in {data.destination} <Estimate show={data.estimated} /></h3>
      <div className="grid grid-cols-5 gap-2">
        {data.days.map((d) => (
          <div key={d.date} className="rounded-xl bg-canvas p-2 text-center">
            <p className="text-[11px] font-semibold text-moss">{fmt(d.date)}</p>
            <p className="mt-1 text-base font-black">{d.max}°</p>
            <p className="text-xs text-moss">{d.min}°</p>
            <p className="mt-1 text-[11px] font-bold">{d.rain}% rain</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Currency({ data }) {
  return (
    <section className={card}>
      <p className="text-sm text-moss">{data.amount.toLocaleString('en-IN')} {data.from} is about</p>
      <p className="text-2xl font-black">{data.result.toLocaleString('en-IN')} {data.to}</p>
      <p className="text-xs text-moss">1 {data.from} = {data.rate} {data.to} <Estimate show={data.estimated} /></p>
    </section>
  )
}

const RENDERERS = { hotels: Hotels, transport: Transport, budget: Budget, weather: Weather, currency: Currency }

export default function TripCards({ cards = [] }) {
  if (!cards.length) return null
  return (
    <div className="mt-3 space-y-3">
      {cards.map((c, i) => {
        const Card = RENDERERS[c.type]
        return Card ? <Card key={`${c.type}-${i}`} data={c.data} /> : null
      })}
    </div>
  )
}
