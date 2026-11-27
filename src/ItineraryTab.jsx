import { useEffect, useState } from 'react'
import { fetchItinerary, addItineraryDay, addItineraryPlan } from './api.js'
import { PLACES } from './data/places.js'

function VoteButtons({ value, onVote, disabled }) {
  return (
    <div className="flex gap-2">
      <button
        onClick={(e) => { e.stopPropagation(); onVote(value === 'yes' ? null : 'yes') }}
        disabled={disabled}
        className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-50 ${
          value === 'yes'
            ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/20'
            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
        }`}
      >
        ✅ ¡Me apunto!
      </button>
      <button
        onClick={(e) => { e.stopPropagation(); onVote(value === 'no' ? null : 'no') }}
        disabled={disabled}
        className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95 disabled:opacity-50 ${
          value === 'no'
            ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
            : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
        }`}
      >
        🙅 No lo veo
      </button>
    </div>
  )
}

export default function ItineraryTab({ tallies, myVotes, onVote, disabled }) {
  const [days, setDays] = useState([])
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)

  // Estados de formularios para añadir días y planes
  const [showAddDay, setShowAddDay] = useState(false)
  const [newDayTitle, setNewDayTitle] = useState('')
  const [newDayDate, setNewDayDate] = useState('')

  const [activePlanModalDay, setActivePlanModalDay] = useState(null)
  const [newPlanTitle, setNewPlanTitle] = useState('')
  const [newPlanLocation, setNewPlanLocation] = useState('')
  const [newPlanStart, setNewPlanStart] = useState('12:00')
  const [newPlanEnd, setNewPlanEnd] = useState('17:00')
  const [newPlanDesc, setNewPlanDesc] = useState('')
  const [saving, setSaving] = useState(false)

  const loadData = async () => {
    setLoading(true)
    const data = await fetchItinerary()
    setDays(data.days || [])
    setPlans(data.plans || [])
    setLoading(false)
  }

  useEffect(() => {
    loadData()
  }, [])

  const formatDateSpanish = (dateVal) => {
    if (!dateVal) return ''
    try {
      const [y, m, d] = dateVal.split('-')
      const date = new Date(y, m - 1, d)
      return date.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
    } catch {
      return dateVal
    }
  }

  const handleAddDay = async (e) => {
    e.preventDefault()
    if ((!newDayTitle.trim() && !newDayDate) || saving) return
    setSaving(true)
    const formattedDate = formatDateSpanish(newDayDate)
    const titleToSave = newDayTitle.trim() || `Jornada: ${formattedDate}`
    const res = await addItineraryDay(titleToSave, formattedDate)
    if (res.ok && res.day) {
      setDays((prev) => [...prev, res.day])
      setNewDayTitle('')
      setNewDayDate('')
      setShowAddDay(false)
    }
    setSaving(false)
  }

  const handleAddPlan = async (e) => {
    e.preventDefault()
    if (!newPlanTitle.trim() || !activePlanModalDay || saving) return
    setSaving(true)
    const res = await addItineraryPlan({
      dayId: activePlanModalDay,
      title: newPlanTitle.trim(),
      description: newPlanDesc.trim(),
      location: newPlanLocation.trim(),
      startTime: newPlanStart.trim(),
      endTime: newPlanEnd.trim(),
    })
    if (res.ok && res.plan) {
      setPlans((prev) => [...prev, res.plan])
      setNewPlanTitle('')
      setNewPlanLocation('')
      setNewPlanStart('12:00')
      setNewPlanEnd('17:00')
      setNewPlanDesc('')
      setActivePlanModalDay(null)
    }
    setSaving(false)
  }

  if (loading && days.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-slate-400 font-semibold animate-pulse">
        Cargando itinerario y planes del grupo… 🗓️
      </div>
    )
  }

  return (
    <div className="space-y-8 animate-fadeup">
      {/* Cabecera y botón de añadir día */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl shadow-sm ring-1 ring-slate-200">
        <div>
          <h2 className="text-2xl font-black text-slate-900">🗓️ Planificación por Días y Horas (+/-)</h2>
          <p className="text-sm text-slate-500 mt-1">
            Organiza el viaje eligiendo fechas en el calendario y horas reales. Nadie puede borrar planes: votad ✅ o 🙅 para decidir el itinerario ideal entre todos.
          </p>
        </div>
        <button
          onClick={() => setShowAddDay(true)}
          className="shrink-0 flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-teal-600/30 transition hover:bg-teal-700 active:scale-95"
        >
          <span>➕</span> Añadir Día
        </button>
      </div>

      {/* Grid de días */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
        {days.map((day) => {
          const dayPlans = plans
            .filter((p) => p.day_id === day.id)
            .sort((a, b) => {
              const timeA = a.start_time || a.time_slot || '23:59'
              const timeB = b.start_time || b.time_slot || '23:59'
              return timeA.localeCompare(timeB)
            })
          return (
            <div key={day.id} className="flex flex-col rounded-3xl bg-slate-100/80 p-5 shadow-sm ring-1 ring-slate-200/80 transition hover:shadow-md">
              {/* Cabecera del día */}
              <div className="mb-4 border-b border-slate-200/80 pb-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black text-lg text-slate-800">{day.title}</h3>
                  {day.date_str && (
                    <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-800 capitalize">
                      📅 {day.date_str}
                    </span>
                  )}
                </div>
                {day.created_by && (
                  <div className="text-[11px] font-semibold text-slate-400 mt-1">
                    👤 Creado por {day.created_by}
                  </div>
                )}
              </div>

              {/* Lista de planes de ese día */}
              <div className="space-y-4 flex-1">
                {dayPlans.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                    Aún no hay planes para este día. ¡Propón una actividad! 👇
                  </div>
                ) : (
                  dayPlans.map((plan) => {
                    const tally = tallies[plan.id] || {}
                    const yes = tally.yes || 0
                    const no = tally.no || 0
                    const myVote = myVotes[plan.id] || null

                    const timeLabel = plan.start_time && plan.end_time
                      ? `${plan.start_time} - ${plan.end_time}`
                      : plan.time_slot || plan.start_time || plan.end_time || 'Por definir'

                    return (
                      <div key={plan.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 transition hover:shadow">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-700">
                            ⏰ {timeLabel}
                          </span>
                          <span className="text-[11px] font-bold text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">
                            👤 {plan.created_by || 'Grupo'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <h4 className="font-extrabold text-sm text-slate-800">{plan.title}</h4>
                          {(plan.badge || plan.title.includes('SOLAS') || plan.description?.includes('SOLAS')) && (
                            <span className="inline-flex items-center rounded-full bg-pink-500 px-2.5 py-0.5 text-[10px] font-black text-white shadow-sm shadow-pink-500/30 animate-pulse">
                              👑 SOLAS
                            </span>
                          )}
                        </div>
                        
                        {plan.location && (
                          <div className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 bg-teal-50/80 px-2 py-0.5 rounded-md mb-2">
                            📍 {plan.location}
                          </div>
                        )}

                        {plan.description && (
                          <p className="text-xs text-slate-500 mb-3 leading-relaxed">{plan.description}</p>
                        )}

                        {/* Botones de votación */}
                        <div className="mt-3 pt-2 border-t border-slate-100">
                          <VoteButtons value={myVote} onVote={(v) => onVote(plan.id, v)} disabled={disabled} />
                        </div>

                        {/* Votantes visibles (quién vota qué) */}
                        {(tally.yesVoters?.length > 0 || tally.noVoters?.length > 0) && (
                          <div className="mt-3 flex flex-col gap-1.5 rounded-xl bg-slate-50 p-2 text-[11px]">
                            {tally.yesVoters?.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="font-bold text-emerald-700">✅ A favor ({yes}):</span>
                                {tally.yesVoters.map((v, i) => (
                                  <span key={i} className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                                    {v}
                                  </span>
                                ))}
                              </div>
                            )}
                            {tally.noVoters?.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1">
                                <span className="font-bold text-rose-700">🙅 Pasan ({no}):</span>
                                {tally.noVoters.map((v, i) => (
                                  <span key={i} className="rounded-md bg-rose-100 px-1.5 py-0.5 font-semibold text-rose-800">
                                    {v}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              {/* Botón añadir plan al día */}
              <button
                onClick={() => setActivePlanModalDay(day.id)}
                className="mt-4 w-full rounded-2xl border-2 border-dashed border-teal-500/40 bg-teal-50/50 py-2.5 text-xs font-bold text-teal-700 transition hover:bg-teal-100 active:scale-95"
              >
                ➕ Añadir plan a este día
              </button>
            </div>
          )
        })}
      </div>

      {/* MODAL: AÑADIR DÍA */}
      {showAddDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeup" onClick={() => setShowAddDay(false)}>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-black text-slate-900 mb-1">➕ Añadir Nuevo Día</h3>
            <p className="text-xs text-slate-500 mb-4">Elige una fecha en el calendario o dale un nombre.</p>

            <form onSubmit={handleAddDay} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Fecha del calendario</label>
                <input
                  type="date"
                  value={newDayDate}
                  onChange={(e) => setNewDayDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Título o nota del día (opcional)</label>
                <input
                  type="text"
                  value={newDayTitle}
                  onChange={(e) => setNewDayTitle(e.target.value)}
                  placeholder="Ej: Excursión al Norte y Gáldar"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddDay(false)}
                  className="flex-1 rounded-xl bg-slate-100 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={(!newDayTitle.trim() && !newDayDate) || saving}
                  className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-600/30 hover:bg-teal-700 disabled:opacity-50"
                >
                  {saving ? 'Guardando…' : 'Crear Día'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: AÑADIR PLAN */}
      {activePlanModalDay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fadeup" onClick={() => setActivePlanModalDay(null)}>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl overflow-y-auto max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-black text-slate-900 mb-1">➕ Proponer Plan para el Día</h3>
            <p className="text-xs text-slate-500 mb-4">Nadie podrá borrarlo: el grupo votará si está de acuerdo.</p>

            <form onSubmit={handleAddPlan} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Título del plan</label>
                <input
                  type="text"
                  value={newPlanTitle}
                  onChange={(e) => setNewPlanTitle(e.target.value)}
                  placeholder="Ej: Baño y comer pescadito frente al mar"
                  required
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Lugar / Sitio</label>
                <input
                  type="text"
                  list="places-list"
                  value={newPlanLocation}
                  onChange={(e) => setNewPlanLocation(e.target.value)}
                  placeholder="Ej: Playa de Las Canteras / El Terreno / Agaete"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
                <datalist id="places-list">
                  {PLACES.map((p) => <option key={p.id} value={p.name} />)}
                </datalist>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Hora inicio</label>
                  <input
                    type="time"
                    value={newPlanStart}
                    onChange={(e) => setNewPlanStart(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Hora fin</label>
                  <input
                    type="time"
                    value={newPlanEnd}
                    onChange={(e) => setNewPlanEnd(e.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Qué hacer / Detalles</label>
                <textarea
                  value={newPlanDesc}
                  onChange={(e) => setNewPlanDesc(e.target.value)}
                  placeholder="Ej: Paseo por la avenida, baño en la playa y reservar arroz en terraza con vistas al mar..."
                  rows={3}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-200"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActivePlanModalDay(null)}
                  className="flex-1 rounded-xl bg-slate-100 py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!newPlanTitle.trim() || saving}
                  className="flex-1 rounded-xl bg-teal-600 py-2.5 text-sm font-bold text-white shadow-md shadow-teal-600/30 hover:bg-teal-700 disabled:opacity-50"
                >
                  {saving ? 'Guardando…' : 'Proponer Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
