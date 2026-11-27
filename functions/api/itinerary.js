// GET /api/itinerary -> devuelve { days: [...], plans: [...] }
// POST /api/itinerary -> body: { action: 'add_day' | 'add_plan', ... }
export async function onRequest(context) {
  const { request, env } = context

  // Asegurar que las tablas existen con todas las columnas
  try {
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS itinerary_days (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        date_str TEXT,
        created_by TEXT,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      )
    `).run()

    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS itinerary_plans (
        id TEXT PRIMARY KEY,
        day_id TEXT NOT NULL,
        time_slot TEXT,
        start_time TEXT,
        end_time TEXT,
        location TEXT,
        title TEXT NOT NULL,
        description TEXT,
        created_by TEXT NOT NULL,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      )
    `).run()

    // Intentar añadir columnas si la tabla ya existía de antes
    try { await env.DB.prepare(`ALTER TABLE itinerary_plans ADD COLUMN location TEXT`).run() } catch {}
    try { await env.DB.prepare(`ALTER TABLE itinerary_plans ADD COLUMN start_time TEXT`).run() } catch {}
    try { await env.DB.prepare(`ALTER TABLE itinerary_plans ADD COLUMN end_time TEXT`).run() } catch {}
    try { await env.DB.prepare(`ALTER TABLE itinerary_plans ADD COLUMN badge TEXT`).run() } catch {}
  } catch (err) {
    console.error('Error creando/actualizando tablas de itinerario:', err)
  }

  if (request.method === 'GET') {
    try {
      // Limpiar cualquier dato de prueba o muestra creado por el sistema anteriormente
      try {
        await env.DB.prepare(`DELETE FROM itinerary_days WHERE created_by IN ('Sistema', 'Nacho', 'Grupo') OR id IN ('day_1', 'day_2', 'day_3')`).run()
        await env.DB.prepare(`DELETE FROM itinerary_plans WHERE created_by IN ('Sistema', 'Nacho', 'Grupo') OR id LIKE 'itin_sample_%'`).run()
      } catch {}

      let { results: days } = await env.DB.prepare(`SELECT * FROM itinerary_days ORDER BY created_at ASC, id ASC`).all()
      let { results: plans } = await env.DB.prepare(`SELECT * FROM itinerary_plans ORDER BY COALESCE(start_time, time_slot) ASC, created_at ASC`).all()

      return Response.json({ ok: true, days: days || [], plans: plans || [] })
    } catch (err) {
      return Response.json({ error: String(err) }, { status: 500 })
    }
  }

  if (request.method === 'POST') {
    let body
    try {
      body = await request.json()
    } catch {
      return Response.json({ error: 'JSON inválido' }, { status: 400 })
    }

    const { action, title, dateStr, dayId, timeSlot, startTime, endTime, location, description, createdBy } = body || {}
    if (!createdBy || typeof createdBy !== 'string') {
      return Response.json({ error: 'Falta createdBy' }, { status: 400 })
    }

    try {
      if (action === 'add_day') {
        if (!title || typeof title !== 'string') {
          return Response.json({ error: 'Falta title' }, { status: 400 })
        }
        const id = 'day_' + Date.now()
        await env.DB.prepare(`
          INSERT INTO itinerary_days (id, title, date_str, created_by, created_at)
          VALUES (?, ?, ?, ?, unixepoch())
        `).bind(id, title.trim(), (dateStr || '').trim(), createdBy.trim()).run()

        return Response.json({
          ok: true,
          day: { id, title: title.trim(), date_str: (dateStr || '').trim(), created_by: createdBy.trim() }
        })
      } else if (action === 'add_plan') {
        if (!dayId || !title) {
          return Response.json({ error: 'Faltan dayId o title' }, { status: 400 })
        }
        const id = 'itin_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6)
        const st = (startTime || '').trim()
        const et = (endTime || '').trim()
        const loc = (location || '').trim()
        const ts = timeSlot ? timeSlot.trim() : (st && et ? `${st} - ${et}` : st || et || 'Por definir')

        await env.DB.prepare(`
          INSERT INTO itinerary_plans (id, day_id, start_time, end_time, time_slot, location, title, description, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, unixepoch())
        `).bind(id, dayId, st, et, ts, loc, title.trim(), (description || '').trim(), createdBy.trim()).run()

        return Response.json({
          ok: true,
          plan: { id, day_id: dayId, start_time: st, end_time: et, time_slot: ts, location: loc, title: title.trim(), description: (description || '').trim(), created_by: createdBy.trim() }
        })
      } else {
        return Response.json({ error: 'Acción desconocida' }, { status: 400 })
      }
    } catch (err) {
      return Response.json({ error: String(err) }, { status: 500 })
    }
  }

  return Response.json({ error: 'Method not allowed' }, { status: 405 })
}
