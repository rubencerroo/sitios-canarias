// GET /api/tallies -> { counts: { placeId: { yes, no, yesVoters, noVoters } }, total }
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      `SELECT place_id, voter_id, value FROM votes ORDER BY LOWER(voter_id)`
    ).all()

    const counts = {}
    let total = 0
    for (const r of results) {
      if (!counts[r.place_id]) {
        counts[r.place_id] = { yes: 0, no: 0, yesVoters: [], noVoters: [] }
      }
      if (r.value === 'yes') {
        counts[r.place_id].yes++
        counts[r.place_id].yesVoters.push(r.voter_id)
        total++
      } else if (r.value === 'no') {
        counts[r.place_id].no++
        counts[r.place_id].noVoters.push(r.voter_id)
        total++
      }
    }
    return Response.json({ counts, total })
  } catch (err) {
    return Response.json({ error: String(err), counts: {}, total: 0 }, { status: 500 })
  }
}

