// GET /api/voters -> { names: [...] }  (lista de nombres que ya han votado, para elegir)
export async function onRequestGet({ env }) {
  try {
    const { results } = await env.DB.prepare(
      'SELECT voter_id, COUNT(*) AS n FROM votes GROUP BY voter_id ORDER BY LOWER(voter_id)'
    ).all()
    return Response.json({ names: results.map((r) => r.voter_id) })
  } catch (err) {
    return Response.json({ names: [], error: String(err) }, { status: 500 })
  }
}
