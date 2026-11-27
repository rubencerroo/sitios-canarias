import { useEffect, useMemo, useRef, useState } from 'react'
import { PLACES, CATEGORIES } from './data/places.js'
import InteractiveMap from './InteractiveMap.jsx'
import ItineraryTab from './ItineraryTab.jsx'
import {
  fetchTallies, sendVote, getLocalVotes, setLocalVotes,
  getVoterName, setVoterName, clearVoterName, fetchVoters, fetchMyVotes,
} from './api.js'

const CAT_STYLES = {
  amber: 'bg-amber-100 text-amber-800 ring-amber-200',
  violet: 'bg-violet-100 text-violet-800 ring-violet-200',
  emerald: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  rose: 'bg-rose-100 text-rose-800 ring-rose-200',
  sky: 'bg-sky-100 text-sky-800 ring-sky-200',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-800 ring-fuchsia-200',
  orange: 'bg-orange-100 text-orange-800 ring-orange-200',
}

// Carrusel de fotos con flechas, puntos y contador. Si no hay fotos, muestra un placeholder bonito.
const EMPTY_STYLES = {
  nuestro: { grad: 'from-fuchsia-500 via-pink-500 to-rose-500', emoji: '💎', t1: 'Sitio nuestro', t2: 'Añade vuestras fotos' },
  plan: { grad: 'from-violet-700 via-fuchsia-700 to-indigo-800', emoji: '🍸', t1: 'Ocio nocturno', t2: 'Foto próximamente' },
  default: { grad: 'from-slate-500 to-slate-700', emoji: '📷', t1: 'Sin foto', t2: 'Foto próximamente' },
}

function Carousel({ images, alt, aspect = 'aspect-[4/3]', rounded = '', category, onTap }) {
  const [i, setI] = useState(0)
  const list = images || []
  const move = (d) => setI((p) => (p + d + list.length) % list.length)
  const arrow = (d) => (e) => { e.stopPropagation(); move(d) }

  // Gestos táctiles: deslizar para cambiar de foto; toque simple para abrir.
  const startX = useRef(null)
  const startY = useRef(null)
  const swiped = useRef(false)
  const onTouchStart = (e) => { const t = e.touches[0]; startX.current = t.clientX; startY.current = t.clientY; swiped.current = false }
  const onTouchMove = (e) => {
    if (startX.current == null) return
    const t = e.touches[0]
    if (Math.abs(t.clientX - startX.current) > 8 && Math.abs(t.clientX - startX.current) > Math.abs(t.clientY - startY.current)) swiped.current = true
  }
  const onTouchEnd = (e) => {
    if (startX.current == null) return
    const dx = e.changedTouches[0].clientX - startX.current
    const dy = e.changedTouches[0].clientY - startY.current
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { move(dx < 0 ? 1 : -1); swiped.current = true }
    startX.current = null
  }
  const handleClick = () => {
    if (swiped.current) { swiped.current = false; return } // fue un swipe, no abrir
    onTap && onTap()
  }

  const touchProps = { onTouchStart, onTouchMove, onTouchEnd, onClick: handleClick }

  if (list.length === 0) {
    const s = EMPTY_STYLES[category] || EMPTY_STYLES.default
    return (
      <div {...touchProps} className={`relative grid ${aspect} cursor-pointer place-items-center overflow-hidden bg-gradient-to-br ${s.grad} ${rounded}`}>
        <div className="text-center text-white">
          <div className="text-5xl">{s.emoji}</div>
          <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/80">{s.t1}</div>
          <div className="mt-0.5 text-[11px] text-white/70">{s.t2}</div>
        </div>
      </div>
    )
  }
  return (
    <div {...touchProps} className={`relative ${aspect} cursor-pointer touch-pan-y select-none overflow-hidden ${rounded}`}>
      <img
        src={list[i]}
        alt={alt}
        loading="lazy"
        draggable={false}
        className="h-full w-full object-cover transition duration-500"
        onError={(e) => { e.currentTarget.style.opacity = 0.15 }}
      />
      {list.length > 1 && (
        <>
          <button onClick={arrow(-1)} aria-label="Anterior"
            className="absolute left-1.5 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60 group-hover:grid sm:grid sm:opacity-0 sm:group-hover:opacity-100">‹</button>
          <button onClick={arrow(1)} aria-label="Siguiente"
            className="absolute right-1.5 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60 group-hover:grid sm:grid sm:opacity-0 sm:group-hover:opacity-100">›</button>
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5">
            {list.map((_, k) => (
              <span key={k} className={`rounded-full transition-all ${k === i ? 'h-2 w-4 bg-white' : 'h-2 w-2 bg-white/60'}`} />
            ))}
          </div>
          <div className="absolute right-2 top-2 z-10 rounded-full bg-black/50 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
            📷 {i + 1}/{list.length}
          </div>
        </>
      )}
    </div>
  )
}

function CategoryBadge({ cat }) {
  const c = CATEGORIES[cat]
  if (!c) return null
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${CAT_STYLES[c.color]}`}>
      <span>{c.emoji}</span> {c.label}
    </span>
  )
}

function VoteButtons({ value, onVote, disabled }) {
  return (
    <div className="flex gap-2">
      <button
        onClick={(e) => { e.stopPropagation(); onVote(value === 'yes' ? null : 'yes') }}
        disabled={disabled}
        className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold transition active:scale-95 disabled:opacity-50 ${
          value === 'yes'
            ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
        }`}
      >
        ✅ ¡Quiero ir!
      </button>
      <button
        onClick={(e) => { e.stopPropagation(); onVote(value === 'no' ? null : 'no') }}
        disabled={disabled}
        className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold transition active:scale-95 disabled:opacity-50 ${
          value === 'no'
            ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
            : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
        }`}
      >
        🙅 Paso
      </button>
    </div>
  )
}

function PlaceCard({ place, tally, myVote, onVote, onOpen, disabled }) {
  const yes = tally?.yes || 0
  const no = tally?.no || 0
  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition hover:shadow-xl hover:-translate-y-0.5 animate-fadeup">
      <div className="relative">
        <Carousel images={place.images} alt={place.name} aspect="aspect-[4/3]" category={place.category} onTap={onOpen} />
        {/* Capa de título: no bloquea el gesto (pointer-events-none) para poder deslizar */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
          <div className="absolute left-3 top-3"><CategoryBadge cat={place.category} /></div>
          {yes > 0 && (
            <div className="absolute right-3 top-10 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-emerald-700 backdrop-blur">
              ✅ {yes}
            </div>
          )}
          <div className="absolute bottom-0 left-0 right-0 p-3 text-left text-white">
            <h3 className="text-lg font-extrabold leading-tight drop-shadow">{place.name}</h3>
            <p className="text-xs font-medium text-white/80">📍 {place.zone}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <p className="text-sm text-slate-600">{place.short}</p>
        <div className="mt-auto space-y-2">
          <VoteButtons value={myVote} onVote={(v) => onVote(place.id, v)} disabled={disabled} />
          {(yes + no > 0) && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-rose-100">
                <div className="h-full bg-emerald-400" style={{ width: `${(yes / (yes + no)) * 100}%` }} />
              </div>
              <span>{yes}/{yes + no} a favor</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function PlaceModal({ place, tally, myVote, onVote, onClose, disabled }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = '' }
  }, [onClose])

  if (!place) return null
  const yes = tally?.yes || 0
  const no = tally?.no || 0
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl animate-fadeup"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="group relative">
          {place.video ? (
            <div className="aspect-video w-full overflow-hidden rounded-t-3xl bg-black">
              <iframe
                className="h-full w-full"
                src={`https://www.youtube.com/embed/${place.video}`}
                title={place.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : (
            <Carousel images={place.images} alt={place.name} aspect="aspect-[16/10]" rounded="sm:rounded-t-3xl" category={place.category} />
          )}
          <button
            onClick={onClose}
            className="absolute left-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
          >
            ✕
          </button>
        </div>

        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge cat={place.category} />
            {place.tags.map((t) => (
              <span key={t} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">#{t}</span>
            ))}
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">{place.name}</h2>
            <p className="text-sm font-medium text-slate-500">📍 {place.zone}</p>
          </div>
          <p className="leading-relaxed text-slate-700">{place.description}</p>

          <div className="flex flex-col gap-3 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-4">
              <div className="text-center">
                <div className="text-2xl font-extrabold text-emerald-600">{yes}</div>
                <div className="text-xs font-medium text-slate-500">quieren ir</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-extrabold text-rose-500">{no}</div>
                <div className="text-xs font-medium text-slate-500">pasan</div>
              </div>
              <a
                href={place.maps}
                target="_blank"
                rel="noreferrer"
                className="ml-auto rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-sky-600"
              >
                🗺️ Ver en Maps
              </a>
            </div>
            {(tally?.yesVoters?.length > 0 || tally?.noVoters?.length > 0) && (
              <div className="flex flex-col gap-1.5 border-t border-slate-200/60 pt-2.5 text-xs">
                {tally?.yesVoters?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-emerald-700">✅ Quieren ir ({yes}):</span>
                    {tally.yesVoters.map((voter, idx) => (
                      <span key={idx} className="rounded-full bg-emerald-100/80 px-2.5 py-0.5 font-semibold text-emerald-800">
                        {voter}
                      </span>
                    ))}
                  </div>
                )}
                {tally?.noVoters?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-rose-700">🙅 Pasan ({no}):</span>
                    {tally.noVoters.map((voter, idx) => (
                      <span key={idx} className="rounded-full bg-rose-100/80 px-2.5 py-0.5 font-semibold text-rose-800">
                        {voter}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <VoteButtons value={myVote} onVote={(v) => onVote(place.id, v)} disabled={disabled} />
        </div>
      </div>
    </div>
  )
}

function Ranking({ places, tallies }) {
  const [hiddenVoters, setHiddenVoters] = useState(new Set())

  const allVoters = useMemo(() => {
    const set = new Set()
    Object.values(tallies).forEach((t) => {
      t.yesVoters?.forEach((v) => set.add(v))
      t.noVoters?.forEach((v) => set.add(v))
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [tallies])

  const ranked = useMemo(() => {
    return [...places]
      .map((p) => {
        const t = tallies[p.id] || {}
        const yesVoters = (t.yesVoters || []).filter((v) => !hiddenVoters.has(v))
        const noVoters = (t.noVoters || []).filter((v) => !hiddenVoters.has(v))
        return {
          ...p,
          yes: yesVoters.length,
          no: noVoters.length,
          yesVoters,
          noVoters,
        }
      })
      .filter((p) => p.yes + p.no > 0)
      .sort((a, b) => b.yes - a.yes || a.no - b.no)
  }, [places, tallies, hiddenVoters])

  const medals = ['🥇', '🥈', '🥉']
  return (
    <div>
      {allVoters.length > 0 && (
        <div className="mb-6 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-500">
            <span>👤 FILTRAR POR VOTANTES (pulsa para desmarcar y ocultar sus votos):</span>
            {hiddenVoters.size > 0 && (
              <button
                onClick={() => setHiddenVoters(new Set())}
                className="rounded-lg bg-teal-50 px-2 py-1 text-teal-700 ring-1 ring-teal-200 hover:bg-teal-100"
              >
                Mostrar todos ({hiddenVoters.size} ocultos)
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {allVoters.map((voter) => {
              const isHidden = hiddenVoters.has(voter)
              return (
                <button
                  key={voter}
                  onClick={() => {
                    setHiddenVoters((prev) => {
                      const next = new Set(prev)
                      if (next.has(voter)) next.delete(voter)
                      else next.add(voter)
                      return next
                    })
                  }}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                    !isHidden
                      ? 'bg-teal-600 text-white shadow-sm ring-1 ring-teal-600 hover:bg-teal-700'
                      : 'bg-slate-100 text-slate-400 ring-1 ring-slate-300 hover:bg-slate-200 line-through'
                  }`}
                >
                  <span>{!isHidden ? '✓' : '✕'}</span>
                  <span>{voter}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {ranked.length === 0 ? (
        <p className="rounded-2xl bg-white p-6 text-center text-slate-500 ring-1 ring-slate-200">
          {hiddenVoters.size > 0
            ? 'No hay votos visibles con los filtros de votantes actuales.'
            : 'Aún no hay votos. ¡Sé el primero en votar! 👆'}
        </p>
      ) : (
        <ol className="space-y-3">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex flex-col rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:shadow-md">
              <div className="flex items-center gap-3">
                <div className="w-8 shrink-0 text-center text-xl font-black text-slate-400">{medals[i] || i + 1}</div>
                {p.images?.[0]
                  ? <img src={p.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                  : <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-pink-500 text-xl">💎</div>}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-slate-800">{p.name}</div>
                  <div className="text-xs text-slate-500">📍 {p.zone}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-extrabold text-emerald-600">✅ {p.yes}</div>
                  {p.no > 0 && <div className="text-xs text-rose-400">🙅 {p.no}</div>}
                </div>
              </div>

              {(p.yesVoters?.length > 0 || p.noVoters?.length > 0) && (
                <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 text-xs">
                  {p.yesVoters?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-emerald-700">✅ Quieren ir ({p.yes}):</span>
                      {p.yesVoters.map((voter, idx) => (
                        <span key={idx} className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          {voter}
                        </span>
                      ))}
                    </div>
                  )}
                  {p.noVoters?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-rose-700">🙅 Pasan ({p.no}):</span>
                      {p.noVoters.map((voter, idx) => (
                        <span key={idx} className="rounded-full bg-rose-50 px-2.5 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-200">
                          {voter}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

// Portada de entrada: elige tu nombre (de la lista o nuevo). Un voto por persona.
function NameGate({ onEnter }) {
  const [names, setNames] = useState(null)
  const [input, setInput] = useState('')

  useEffect(() => { fetchVoters().then(setNames) }, [])

  const enter = (n) => {
    const clean = (n || '').trim()
    if (clean.length < 2) return
    onEnter(clean)
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-gradient-to-br from-cyan-600 via-teal-600 to-emerald-600 p-4">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl animate-fadeup sm:p-8">
        <div className="mb-1 text-center text-5xl">🏝️</div>
        <h1 className="text-center text-2xl font-black text-slate-900">Gran Canaria</h1>
        <p className="mt-2 text-center text-sm text-slate-500">
          Antes de votar, dinos quién eres. Así sabemos quién quiere ir a cada sitio. 🗳️
        </p>

        {names && names.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">Ya han entrado</div>
            <div className="flex flex-wrap gap-2">
              {names.map((n) => (
                <button
                  key={n}
                  onClick={() => enter(n)}
                  className="rounded-full bg-teal-50 px-3.5 py-1.5 text-sm font-semibold text-teal-700 ring-1 ring-teal-200 transition hover:bg-teal-100 active:scale-95"
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5">
          <div className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-400">
            {names && names.length > 0 ? 'O entra con un nombre nuevo' : 'Escribe tu nombre'}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); enter(input) }} className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tu nombre"
              maxLength={24}
              autoFocus
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
            />
            <button
              type="submit"
              disabled={input.trim().length < 2}
              className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700 disabled:opacity-40"
            >
              Entrar →
            </button>
          </form>
          {names === null && <div className="mt-3 text-center text-xs text-slate-400">Cargando nombres…</div>}
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [name, setName] = useState(getVoterName())
  const [tallies, setTallies] = useState({})
  const [myVotes, setMyVotes] = useState(getLocalVotes())
  const [filter, setFilter] = useState('all')
  const [openId, setOpenId] = useState(null)
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const [tab, setTab] = useState('explorar') // explorar | ranking

  async function load() {
    try {
      const data = await fetchTallies()
      setTallies(data.counts || {})
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }

  useEffect(() => {
    load()
    const t = setInterval(load, 15000) // refresco del ranking cada 15s
    return () => clearInterval(t)
  }, [])

  // Al entrar con un nombre: guardarlo y cargar sus votos previos (si reutiliza nombre).
  async function handleEnter(chosen) {
    const clean = setVoterName(chosen)
    if (!clean) return
    setName(clean)
    const serverVotes = await fetchMyVotes(clean)
    setMyVotes(serverVotes)
    setLocalVotes(serverVotes)
    load()
  }

  function handleChangeName() {
    clearVoterName()
    setMyVotes({})
    setName(null)
  }

  async function handleVote(placeId, value) {
    // Optimista
    const prev = myVotes[placeId] || null
    setMyVotes((m) => { const n = { ...m }; if (value === null) delete n[placeId]; else n[placeId] = value; return n })
    setTallies((t) => {
      const cur = { yes: 0, no: 0, yesVoters: [], noVoters: [], ...(t[placeId] || {}) }
      let yV = cur.yesVoters ? [...cur.yesVoters] : []
      let nV = cur.noVoters ? [...cur.noVoters] : []
      if (prev === 'yes') { cur.yes = Math.max(0, cur.yes - 1); yV = yV.filter(v => v !== name) }
      if (prev === 'no') { cur.no = Math.max(0, cur.no - 1); nV = nV.filter(v => v !== name) }
      if (value === 'yes') { cur.yes++; if (!yV.includes(name)) yV.push(name) }
      if (value === 'no') { cur.no++; if (!nV.includes(name)) nV.push(name) }
      return { ...t, [placeId]: { ...cur, yesVoters: yV, noVoters: nV } }
    })
    setBusy(true)
    try {
      await sendVote(placeId, value)
    } catch {
      setOffline(true)
    } finally {
      setBusy(false)
      load()
    }
  }

  const filtered = useMemo(
    () => (filter === 'all' ? PLACES : PLACES.filter((p) => p.category === filter)),
    [filter]
  )

  const totalVotes = Object.values(tallies).reduce((s, t) => s + (t.yes || 0) + (t.no || 0), 0)
  const myCount = Object.keys(myVotes).length
  const openPlace = PLACES.find((p) => p.id === openId)

  if (!name) return <NameGate onEnter={handleEnter} />

  return (
    <div className="min-h-screen">
      {/* HERO */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cyan-600 via-teal-600 to-emerald-600" />
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, white 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
        <div className="relative mx-auto max-w-6xl px-4 py-12 text-center text-white sm:py-16">
          <div className="mb-3 text-5xl">🏝️</div>
          <h1 className="text-4xl font-black tracking-tight sm:text-6xl">Gran Canaria</h1>
          <div className="mt-4 flex items-center justify-center gap-2 text-sm">
            <span className="rounded-full bg-white/25 px-4 py-1.5 font-bold backdrop-blur">👋 Hola, {name}</span>
            <button onClick={handleChangeName} className="rounded-full bg-white/10 px-3 py-1.5 font-medium text-white/80 backdrop-blur transition hover:bg-white/20">cambiar</button>
          </div>
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-sm">
            <span className="rounded-full bg-white/20 px-4 py-1.5 font-semibold backdrop-blur">{PLACES.length} sitios</span>
            <span className="rounded-full bg-white/20 px-4 py-1.5 font-semibold backdrop-blur">{totalVotes} votos totales</span>
            <span className="rounded-full bg-white/20 px-4 py-1.5 font-semibold backdrop-blur">Has votado {myCount}</span>
          </div>
        </div>
      </header>

      {offline && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-800">
          ⚠️ Modo local: la base de datos no responde. Tus votos se guardan en este dispositivo.
        </div>
      )}

      {/* TABS */}
      <div className="sticky top-0 z-30 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl gap-1 px-4 overflow-x-auto no-scrollbar">
          {[['explorar', '🧭 Explorar'], ['ranking', '🏆 Ranking'], ['mapa', '🗺️ Mapa'], ['planificacion', '🗓️ Planificación']].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`relative px-4 py-3 text-sm font-bold whitespace-nowrap transition ${tab === k ? 'text-teal-600' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {label}
              {tab === k && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-teal-500" />}
            </button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-8">
        {tab === 'explorar' ? (
          <>
            {/* FILTROS */}
            <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
              <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>Todos</FilterChip>
              {Object.entries(CATEGORIES).map(([k, c]) => (
                <FilterChip key={k} active={filter === k} onClick={() => setFilter(k)}>
                  {c.emoji} {c.label}
                </FilterChip>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => (
                <PlaceCard
                  key={p.id}
                  place={p}
                  tally={tallies[p.id]}
                  myVote={myVotes[p.id] || null}
                  onVote={handleVote}
                  onOpen={() => setOpenId(p.id)}
                  disabled={busy}
                />
              ))}
            </div>
          </>
        ) : tab === 'ranking' ? (
          <div className="mx-auto max-w-2xl">
            <h2 className="mb-1 text-2xl font-black text-slate-900">🏆 Los más votados</h2>
            <p className="mb-5 text-sm text-slate-500">Ordenados por votos "¡Quiero ir!". Se actualiza solo.</p>
            <Ranking places={PLACES} tallies={tallies} />
          </div>
        ) : tab === 'mapa' ? (
          <div>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-black text-slate-900">🗺️ Mapa de Gran Canaria</h2>
                <p className="text-sm text-slate-500">Haz clic en los iconos para explorar y ver quién ha votado cada sitio.</p>
              </div>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                <FilterChip active={filter === 'all'} onClick={() => setFilter('all')}>Todos</FilterChip>
                {Object.entries(CATEGORIES).map(([k, c]) => (
                  <FilterChip key={k} active={filter === k} onClick={() => setFilter(k)}>
                    {c.emoji} {c.label}
                  </FilterChip>
                ))}
              </div>
            </div>
            <InteractiveMap places={filtered} tallies={tallies} onOpen={(id) => setOpenId(id)} />
          </div>
        ) : (
          <ItineraryTab tallies={tallies} myVotes={myVotes} onVote={handleVote} disabled={busy} />
        )}
      </main>


      {openPlace && (
        <PlaceModal
          place={openPlace}
          tally={tallies[openPlace.id]}
          myVote={myVotes[openPlace.id] || null}
          onVote={handleVote}
          onClose={() => setOpenId(null)}
          disabled={busy}
        />
      )}
    </div>
  )
}

function FilterChip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
        active ? 'bg-teal-600 text-white shadow' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  )
}
