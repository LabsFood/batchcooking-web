import { AlertTriangle } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import { AllergyBadge } from '@/components/shared/AllergyStatus'
import { refLabel, useAllergens, useDiets } from '@/lib/api/referentials'
import type { Booking } from '@/lib/api/bookings'

/** « Four, plaques ; pas de mixeur » : ce que le client a coché dans « Votre cuisine ». */
function Cuisine({ cuisine }: { cuisine: NonNullable<Booking['kitchen']> }) {
  const dire = (present: boolean) =>
    cuisine
      .equipment!.filter((e) => e.available === present)
      .map((e) => e.label.toLowerCase())
      .join(', ')
  const [a, manque] = cuisine.equipment ? [dire(true), dire(false)] : ['', '']
  return (
    <div className="space-y-0.5 text-sm leading-relaxed text-ink">
      {a && <p className="first-letter:uppercase">{a}.</p>}
      {manque && <p>N’a pas : {manque}.</p>}
      {cuisine.notes && <p className="text-ink-mid">« {cuisine.notes} »</p>}
    </div>
  )
}

/** Les allergies d'abord, puis les consignes, les notes et la cuisine du client. */
export function ASavoir({ booking: m }: { booking: Booking }) {
  const diets = useDiets()
  const allergens = useAllergens()
  const allergies = m.allergies ?? []
  const regimes = m.diets ?? []
  const notes = m.clientNotes ?? []
  const cuisine = m.kitchen?.equipment || m.kitchen?.notes ? m.kitchen : null
  if (!m.notes && !m.allergyCheck && !allergies.length && !regimes.length && !notes.length && !cuisine)
    return null

  return (
    <Card title="Ce qu’il faut savoir">
      <div className="space-y-4">
        <div>
          {m.allergyCheck && (
            <p className="mb-2.5">
              <AllergyBadge check={m.allergyCheck} reasons={m.allergyCheckReasons} />
            </p>
          )}
          {(allergies.length > 0 || regimes.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {allergies.map((a) => (
                <span
                  key={a}
                  className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[12px] font-semibold text-red-700"
                >
                  <AlertTriangle className="h-3 w-3" aria-hidden />
                  {refLabel(allergens, a)}
                </span>
              ))}
              {regimes.map((d) => (
                <span
                  key={d}
                  className="rounded-full bg-mint/50 px-3 py-1 text-[12px] text-mint-ink"
                >
                  {refLabel(diets, d)}
                </span>
              ))}
            </div>
          )}
          <p className="mt-2 text-[12px] leading-relaxed text-ink-soft">
            Lues dans le profil du client au moment où vous ouvrez cette fiche.
          </p>
        </div>

        {m.notes && (
          <Bloc titre="Consignes">
            <p className="text-sm leading-relaxed text-ink">{m.notes}</p>
          </Bloc>
        )}
        {notes.length > 0 && (
          <Bloc titre="À prévoir pour cette session">
            <ul className="list-disc space-y-0.5 pl-4 text-sm leading-relaxed text-ink">
              {notes.map((n) => (
                <li key={n.id}>{n.text}</li>
              ))}
            </ul>
          </Bloc>
        )}
        {cuisine && (
          <Bloc titre="Sa cuisine">
            <Cuisine cuisine={cuisine} />
          </Bloc>
        )}
      </div>
    </Card>
  )
}

function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-[var(--line)] pt-3">
      <h3 className="mb-1 text-[13px] font-semibold text-navy">{titre}</h3>
      {children}
    </div>
  )
}
