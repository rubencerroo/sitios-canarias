// Cliente de la API + identidad por NOMBRE (un voto por persona, elegida al entrar).

const NAME_KEY = 'gc_voter_name'
const VOTES_KEY = 'gc_votes' // cache local de los votos de esta persona

export function getVoterName() {
  return localStorage.getItem(NAME_KEY) || null
}

export function setVoterName(name) {
  const clean = (name || '').trim()
  if (!clean) return null
  localStorage.setItem(NAME_KEY, clean)
  return clean
}

export function clearVoterName() {
  localStorage.removeItem(NAME_KEY)
  localStorage.removeItem(VOTES_KEY)
}

export function getLocalVotes() {
  try {
    return JSON.parse(localStorage.getItem(VOTES_KEY) || '{}')
  } catch {
    return {}
  }
}

export function setLocalVotes(votes) {
  localStorage.setItem(VOTES_KEY, JSON.stringify(votes || {}))
}

function setLocalVote(placeId, value) {
  const votes = getLocalVotes()
  if (value === null) delete votes[placeId]
  else votes[placeId] = value
  setLocalVotes(votes)
}

// Lista de nombres que ya han votado (para elegir al entrar).
export async function fetchVoters() {
  try {
    const res = await fetch('/api/voters')
    if (!res.ok) return []
    const data = await res.json()
    return data.names || []
  } catch {
    return []
  }
}

// Votos previos de una persona (al reutilizar su nombre).
export async function fetchMyVotes(name) {
  try {
    const res = await fetch(`/api/myvotes?voter=${encodeURIComponent(name)}`)
    if (!res.ok) return {}
    const data = await res.json()
    return data.votes || {}
  } catch {
    return {}
  }
}

// Devuelve { counts: { placeId: {yes, no} }, total }
export async function fetchTallies() {
  const res = await fetch('/api/tallies')
  if (!res.ok) throw new Error('No se pudieron cargar los votos')
  return res.json()
}

// value: 'yes' | 'no' | null (null = quitar voto)
export async function sendVote(placeId, value) {
  const voterId = getVoterName()
  if (!voterId) throw new Error('Falta el nombre del votante')
  const res = await fetch('/api/vote', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ voterId, placeId, value }),
  })
  if (!res.ok) throw new Error('No se pudo registrar el voto')
  setLocalVote(placeId, value)
  return res.json()
}

// Itinerario: cargar y añadir días/planes con fallback local
const DAYS_KEY = 'gc_itinerary_days'
const PLANS_KEY = 'gc_itinerary_plans'

function getLocalDays() {
  try {
    const d = JSON.parse(localStorage.getItem(DAYS_KEY) || 'null')
    if (d) return d.filter(x => !['Sistema', 'Nacho', 'Grupo'].includes(x.created_by) && !['day_1', 'day_2', 'day_3'].includes(x.id))
  } catch {}
  return []
}

function getLocalPlans() {
  try {
    const p = JSON.parse(localStorage.getItem(PLANS_KEY) || 'null')
    if (p) return p.filter(x => !['Sistema', 'Nacho', 'Grupo'].includes(x.created_by) && !String(x.id).startsWith('itin_sample_'))
  } catch {}
  return []
}

export async function fetchItinerary() {
  try {
    const res = await fetch('/api/itinerary')
    if (!res.ok) throw new Error('Falló el servidor')
    const data = await res.json()
    localStorage.setItem(DAYS_KEY, JSON.stringify(data.days || []))
    localStorage.setItem(PLANS_KEY, JSON.stringify(data.plans || []))
    return data
  } catch {
    return { days: getLocalDays(), plans: getLocalPlans() }
  }
}

export async function addItineraryDay(title, dateStr) {
  const createdBy = getVoterName() || 'Anónimo'
  try {
    const res = await fetch('/api/itinerary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add_day', title, dateStr, createdBy }),
    })
    if (!res.ok) throw new Error()
    return await res.json()
  } catch {
    const days = getLocalDays()
    const newDay = { id: 'day_' + Date.now(), title, date_str: dateStr, created_by: createdBy }
    days.push(newDay)
    localStorage.setItem(DAYS_KEY, JSON.stringify(days))
    return { ok: true, day: newDay }
  }
}

export async function addItineraryPlan({ dayId, title, description, location, startTime, endTime, timeSlot }) {
  const createdBy = getVoterName() || 'Anónimo'
  const st = (startTime || '').trim()
  const et = (endTime || '').trim()
  const loc = (location || '').trim()
  const ts = timeSlot ? timeSlot.trim() : (st && et ? `${st} - ${et}` : st || et || 'Por definir')

  try {
    const res = await fetch('/api/itinerary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'add_plan', dayId, title, description, location: loc, startTime: st, endTime: et, timeSlot: ts, createdBy }),
    })
    if (!res.ok) throw new Error()
    return await res.json()
  } catch {
    const plans = getLocalPlans()
    const newPlan = { id: 'itin_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6), day_id: dayId, start_time: st, end_time: et, time_slot: ts, location: loc, title, description, created_by: createdBy }
    plans.push(newPlan)
    localStorage.setItem(PLANS_KEY, JSON.stringify(plans))
    return { ok: true, plan: newPlan }
  }
}
