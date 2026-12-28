'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { WhenField } from '@/components/client/reservation/WhenField'
import { Panneau } from '@/components/client/ma-semaine/Panneau'
import { jourLong } from '@/lib/client/series'

/** Un autre jour pour une seule date : le calendrier de la réservation, dans un panneau. */
export function ChoisirDate({
  prevue,
  chef,
  offerId,
  enCours = false,
  erreur = null,
  onChoisir,
  onClose,
}: {
  /** La date que l'on remplace. */
  prevue: string
  chef: { id: string; displayName: string }
  offerId: string
  enCours?: boolean
  erreur?: string | null
  onChoisir: (startsAt: string) => void
  onClose: () => void
}) {
  const [choix, setChoix] = useState({ date: '', slot: '', startsAt: '' })

  return (
    <Panneau
      open
      onClose={onClose}
      title="Choisir un autre jour"
      description={`À la place du ${jourLong(prevue)}. Les autres dates ne changent pas.`}
      footer={
        <>
          {erreur && (
            <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-red-700">
              {erreur}
            </p>
          )}
          <button
            type="button"
            disabled={!choix.startsAt || enCours}
            onClick={() => onChoisir(choix.startsAt)}
            className="btn btn-primary w-full justify-center disabled:opacity-60"
          >
            {enCours && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {choix.startsAt ? `Prendre le ${jourLong(choix.startsAt)}` : 'Choisissez un créneau'}
          </button>
        </>
      }
    >
      <WhenField
        chefId={chef.id}
        chefName={chef.displayName}
        offerId={offerId}
        date={choix.date}
        slot={choix.slot}
        onPick={setChoix}
        moisInitial={new Date(prevue)}
        empile
      />
    </Panneau>
  )
}
