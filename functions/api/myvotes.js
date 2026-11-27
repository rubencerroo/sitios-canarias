// GET /api/myvotes?voter=NOMBRE -> { votes: { placeId: 'yes'|'no' } }
export async function onRequestGet({ request, env }) {
  const voter = new URL(request.url).searchParams.get('voter')
  if (!voter) return Response.json({ votes: {} })
  try {
    const { results } = await env.DB.prepare(
      'SELECT place_id, value FROM votes WHERE voter_id = ?'
    ).bind(voter).all()
    const votes = {}
    for (const r of results) votes[r.place_id] = r.value
    return Response.json({ votes })
  } catch (err) {
    return Response.json({ votes: {}, error: String(err) }, { status: 500 })
  }
}
