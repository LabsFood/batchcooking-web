import { allergenesInconnus, type AllergenesDuPlat } from '@/lib/allergenes'
import { refLabel } from '@/lib/api/referentials'

/**
 * Les allergènes d'un plat, tous : une liste coupée se lit comme une liste complète
 * (cahier du 23/12). « Sans allergène » attend la confirmation du batch cooker.
 *
 * `confirmes` : absent pour une proposition Lab's Food, l'API n'en dit rien.
 */
export function PastillesAllergenes({
  dish,
  libelles,
  confirmes = true,
}: {
  dish: AllergenesDuPlat
  libelles: { code: string; label: string }[]
  confirmes?: boolean
}) {
  if (allergenesInconnus(dish)) {
    return <PastilleAttention>Allergènes non déclarés</PastilleAttention>
  }
  if (dish.allergensNone) {
    return confirmes ? (
      <span className="rounded-full bg-cream-soft px-2 py-0.5 text-xs text-navy">Sans allergène</span>
    ) : (
      <PastilleAttention>Allergènes à confirmer</PastilleAttention>
    )
  }
  return (
    <>
      {[...dish.allergens.map((code) => refLabel(libelles, code)), ...(dish.customAllergens ?? [])].map(
        (nom) => (
          <span key={nom} className="rounded-full bg-red-50 px-2 py-0.5 text-xs text-red-700">
            {nom}
          </span>
        ),
      )}
    </>
  )
}

const PastilleAttention = ({ children }: { children: string }) => (
  <span className="rounded-full bg-amber-soft px-2 py-0.5 text-xs font-semibold text-[#8B6200]">
    {children}
  </span>
)
