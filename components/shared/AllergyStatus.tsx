'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { ApiError } from '@/lib/api/client'
import { useReplaceConflictingMeal, type Booking } from '@/lib/api/bookings'
import { useAllergens } from '@/lib/api/referentials'
import type { AllergyCheck, AllergyReason } from '@/lib/api/types'
import { REASON_TEXT, reasonText } from '@/lib/reason-codes'

/**
 * Recettes lot 1 : où en est la vérification des allergies d'une prestation.
 * Jamais « OK » : « vérifiées » seulement quand l'API le dit, sinon pourquoi pas.
 */
export function AllergyBadge({
  check,
  reasons = [],
}: {
  check?: AllergyCheck
  reasons?: AllergyReason[]
}) {
  if (!check) return null
  if (check === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-mint px-2 py-0.5 text-xs font-semibold text-mint-ink">
        <ShieldCheck className="h-3 w-3 shrink-0" aria-hidden /> Allergies vérifiées
      </span>
    )
  }
  const conflict = reasons.includes('ALLERGEN_CONFLICT')
  // Réservé en connaissance de cause (29/11) : à savoir, plus à remplacer.
  const accepte = !conflict && reasons.includes('ALLERGEN_ACKNOWLEDGED')
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${
          conflict ? 'bg-red-100 text-red-800' : 'bg-amber/20 text-navy'
        }`}
      >
        <ShieldAlert className="h-3 w-3 shrink-0" aria-hidden />
        {conflict
          ? 'Plat à remplacer'
          : accepte
            ? 'Allergène accepté par le client'
            : 'Allergies non vérifiées'}
      </span>
      <InfoPopover label="Pourquoi ce statut ?">
        {reasons.map((r) => REASON_TEXT[r]).join(' ')}
      </InfoPopover>
    </span>
  )
}

interface Candidate {
  id: string
  name: string
  allergens: string[]
}

/**
 * Les plats qui contiennent un allergène du client, et leur remplacement. Possible
 * même quand le menu est figé, pour ces plats-là seulement ; l'API revérifie le plat
 * choisi.
 *
 * Deux cas (29/11) : une allergie déclarée après la validation du menu, le plat est à
 * remplacer ; un plat réservé en connaissance de cause, il est seulement signalé et
 * peut être remplacé.
 */
export function AllergyConflicts({
  booking,
  side,
  candidates,
}: {
  booking: Booking
  side: 'client' | 'chef'
  candidates: Candidate[]
}) {
  const conflicts = booking.allergyConflicts ?? []
  const allergens = useAllergens()
  const label = (code: string) => allergens.find((a) => a.code === code)?.label ?? code
  const aRemplacer = conflicts.filter((c) => !c.acknowledged)
  const acceptes = conflicts.filter((c) => c.acknowledged)

  const lignes = (liste: typeof conflicts) =>
    liste.map((c) => (
      <ConflictRow
        key={c.mealId}
        bookingId={booking.id}
        side={side}
        name={booking.meals?.find((m) => m.mealId === c.mealId)?.name ?? 'Un plat'}
        mealId={c.mealId}
        allergens={c.allergens.map(label)}
        options={candidates.filter(
          (d) =>
            !booking.meals?.some((m) => m.mealId === d.id) &&
            !d.allergens.some((a) => c.allergens.includes(a)),
        )}
      />
    ))

  return (
    <>
      {aRemplacer.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-900">
          <p className="flex flex-wrap items-center gap-1 font-semibold">
            <AlertTriangle className="h-4 w-4" aria-hidden />
            {aRemplacer.length > 1 ? 'Des plats sont' : 'Un plat est'} à remplacer
            <InfoPopover label="Pourquoi remplacer ce plat ?">
              {side === 'client' ? 'Vous avez' : 'Le client a'} déclaré une allergie après la
              validation du menu, et ce plat contient l’allergène. Il doit être remplacé ; c’est
              possible même quand le menu est figé, pour ce plat seulement.
              {side === 'chef' && ' C’est le client qui choisit le plat de remplacement.'}
            </InfoPopover>
          </p>
          {lignes(aRemplacer)}
        </div>
      )}
      {acceptes.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-amber/60 bg-amber-soft/60 p-4 text-[13px] text-navy">
          <p className="flex flex-wrap items-center gap-1 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-ink" aria-hidden />
            {side === 'client' ? 'Réservé en connaissance de cause' : 'Allergène : le client a été prévenu'}
            <InfoPopover label="Que veut dire cette alerte ?">
              {side === 'client' ? 'Vous avez été prévenu' : 'Le client a été prévenu'} que ce
              plat contient un allergène déclaré, et l’a réservé quand même, par exemple pour
              une autre personne. Le remplacer reste possible.
              {side === 'chef' && ' En cas de doute, écrivez-lui avant la session.'}
            </InfoPopover>
          </p>
          {lignes(acceptes)}
        </div>
      )}
    </>
  )
}

function ConflictRow({
  bookingId,
  side,
  name,
  mealId,
  allergens,
  options,
}: {
  bookingId: string
  side: 'client' | 'chef'
  name: string
  mealId: string
  allergens: string[]
  options: Candidate[]
}) {
  const toast = useToast()
  const replace = useReplaceConflictingMeal('client')
  const [to, setTo] = useState('')
  return (
    <div className="space-y-2 rounded-xl bg-paper/70 p-3">
      <p>
        <span className="font-semibold">{name}</span> contient : {allergens.join(', ')}
      </p>
      {side === 'chef' ? (
        // La réservation est celle du client (06/12) : il choisit, le batch cooker suggère
        // et reçoit une alerte dès que le plat a changé.
        <p className="text-[12px]">
          Votre client choisit le plat de remplacement. Suggérez-lui un plat depuis la{' '}
          <Link href="/espace-chef/messagerie" className="font-semibold underline underline-offset-2">
            messagerie
          </Link>{' '}
          : vous serez prévenu dès qu’il l’aura remplacé.
        </p>
      ) : options.length ? (
        <div className="flex flex-wrap gap-2">
          <select
            value={to}
            onChange={(e) => setTo(e.target.value)}
            aria-label={`Remplacer ${name} par`}
            className="input-base min-w-0 flex-1 text-[13px]"
          >
            <option value="">Choisir un plat de remplacement…</option>
            {options.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={!to || replace.isPending}
            onClick={() =>
              replace.mutate(
                { id: bookingId, from: mealId, to },
                {
                  onSuccess: () => toast.success('Plat remplacé', `${name} n’est plus au menu.`),
                  onError: (e) =>
                    toast.error(
                      'Le plat n’a pas été remplacé',
                      reasonText(e instanceof ApiError ? e.body : null) ??
                        'Réessayez dans un instant.',
                    ),
                },
              )
            }
            className="btn btn-primary px-3 py-1.5 text-xs disabled:opacity-50"
          >
            {replace.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            Remplacer
          </button>
        </div>
      ) : (
        <p className="text-[12px]">
          Aucun autre plat publié ne convient : écrivez au batch cooker depuis la messagerie.
        </p>
      )}
    </div>
  )
}
