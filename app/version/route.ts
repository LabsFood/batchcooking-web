/** La version en ligne, comparée par `NouvelleVersion` à celle de la page ouverte. */
export function GET() {
  return Response.json(
    { version: process.env.NEXT_PUBLIC_VERSION_SITE },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
