// POST /api/vote  body: { voterId, placeId, value: 'yes' | 'no' | null }
// Registra/actualiza/elimina el voto de una persona para un sitio.
export async function onRequestPost({ request, env }) {
  let body
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'JSON inválido' }, { status: 400 })
  }

  const { voterId, placeId, value } = body || {}
  if (!voterId || !placeId || typeof voterId !== 'string' || typeof placeId !== 'string') {
    return Response.json({ error: 'Faltan voterId o placeId' }, { status: 400 })
  }
  if (value !== 'yes' && value !== 'no' && value !== null) {
    return Response.json({ error: 'value debe ser yes, no o null' }, { status: 400 })
  }

  try {
    if (value === null) {
      await env.DB.prepare('DELETE FROM votes WHERE voter_id = ? AND place_id = ?')
        .bind(voterId, placeId).run()
    } else {
      await env.DB.prepare(
        `INSERT INTO votes (voter_id, place_id, value, updated_at)
         VALUES (?, ?, ?, unixepoch())
         ON CONFLICT(voter_id, place_id)
         DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).bind(voterId, placeId, value).run()
    }

    const { results } = await env.DB.prepare(
      `SELECT voter_id, value FROM votes WHERE place_id = ? ORDER BY LOWER(voter_id)`
    ).bind(placeId).all()

    const tally = { yes: 0, no: 0, yesVoters: [], noVoters: [] }
    for (const r of results) {
      if (r.value === 'yes') {
        tally.yes++
        tally.yesVoters.push(r.voter_id)
      } else if (r.value === 'no') {
        tally.no++
        tally.noVoters.push(r.voter_id)
      }
    }

    return Response.json({
      ok: true,
      placeId,
      tally,
    })
  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 })
  }
}
