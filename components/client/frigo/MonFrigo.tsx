'use client'

import Link from 'next/link'
import { Download, Loader2, Refrigerator } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { useConservationPdf } from '@/lib/api/bookings'
import { useMarkEaten, type Fridge, type FridgeSession } from '@/lib/api/household'
import { apiMessage } from '@/lib/api/messages'
import { jourEntier } from '@/lib/client/jours'
import { pluriel } from '@/lib/client/menu-semaine'
import { PlatDuFrigo } from './PlatDuFrigo'
import { PlusDansLeFrigo } from './PlusDansLeFrigo'

/** Un plat retiré n'est pas un plat mangé : le frigo est vide, rien de plus. */
const enBref = (fridge: Fridge) =>
  [
    fridge.left > 0 ? `${pluriel(fridge.left, 'plat')} à manger` : 'Plus rien à manger au frigo',
    fridge.eaten > 0 && `${fridge.eaten} mangé${fridge.eaten > 1 ? 's' : ''}`,
  ]
    .filter(Boolean)
    .join(' · ')

export function MonFrigo({ fridge }: { fridge: Fridge }) {
  const marquer = useMarkEaten()
  const toast = useToast()

  const marque = (bookingId: string, mealId: string, eaten: boolean, name: string) =>
    marquer.mutate(
      { bookingId, mealId, eaten },
      {
        onSuccess: () => {
          if (eaten) {
            toast.success(`${name} : mangé`, undefined, {
              label: 'Annuler',
              onClick: () => marquer.mutate({ bookingId, mealId, eaten: false }),
            })
          }
        },
        onError: (e) =>
          toast.error('Le frigo n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
      },
    )
  const enCours = marquer.isPending ? marquer.variables : null

  if (!fridge.sessions.length && !fridge.gone.length) {
    return (
      <div className="panel mx-auto max-w-xl p-8 text-center">
        <h2 className="font-display text-xl font-bold text-navy">Votre frigo est vide</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-mid">
          Dès que votre session est réalisée, vos plats arrivent ici, avec leur date et comment les
          réchauffer.
        </p>
        <Link href="/espace-client/commandes" className="btn btn-outline mt-5">
          Voir mes sessions
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1.5 text-[13px] font-semibold text-mint-ink">
        <Refrigerator className="h-4 w-4 shrink-0" aria-hidden />
        {enBref(fridge)}
      </p>

      {fridge.sessions.map((session) => (
        <section key={session.bookingId} aria-labelledby={`session-${session.bookingId}`}>
          <EnTeteSession session={session} />
          <ul className="grid gap-3 lg:grid-cols-2 lg:gap-4">
            {session.dishes.map((dish) => (
              <PlatDuFrigo
                key={dish.mealId}
                dish={dish}
                session={session.day}
                enCours={
                  enCours?.bookingId === session.bookingId && enCours.mealId === dish.mealId
                }
                occupe={marquer.isPending}
                onMange={() => marque(session.bookingId, dish.mealId, true, dish.name)}
              />
            ))}
          </ul>
        </section>
      ))}

      <PlusDansLeFrigo
        gone={fridge.gone}
        occupe={marquer.isPending}
        onRemettre={(dish) => marque(dish.bookingId, dish.mealId, false, dish.name)}
      />

      <p className="text-[13px] leading-relaxed text-ink-soft">
        Respectez la chaîne du froid : remettez vos plats au réfrigérateur dans les deux heures.
      </p>
    </div>
  )
}

function EnTeteSession({ session }: { session: FridgeSession }) {
  const pdf = useConservationPdf()
  const toast = useToast()
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2
        id={`session-${session.bookingId}`}
        className="text-sm text-ink-mid first-letter:uppercase"
      >
        {jourEntier(session.day)} · {session.chef}
      </h2>
      <button
        type="button"
        className="hit inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-navy underline-offset-4 hover:underline disabled:opacity-50"
        disabled={pdf.isPending}
        onClick={() =>
          pdf.mutate(
            { missionId: session.bookingId, day: session.day },
            {
              onError: (e) =>
                toast.error('La fiche n’est pas téléchargée', apiMessage(e, 'Réessayez dans un instant.')),
            },
          )
        }
      >
        {pdf.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <Download className="h-4 w-4" aria-hidden />
        )}
        Fiche PDF
      </button>
    </div>
  )
}
