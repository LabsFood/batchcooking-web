'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { focusField } from '@/lib/chef/readiness'
import { toPayload } from './dish-form/brouillon'
import { sentKeys } from './dish-form/controles'
import { Entete } from './dish-form/Entete'
import { CartePlat } from './dish-form/CartePlat'
import { CarteClassement } from './dish-form/CarteClassement'
import { CarteAllergenes } from './dish-form/CarteAllergenes'
import { CarteRecette } from './dish-form/CarteRecette'
import { CarteConservation } from './dish-form/CarteConservation'
import { PanneauPrete } from './dish-form/PanneauPrete'
import { BarreTelephone } from './dish-form/BarreTelephone'
import { decrireCartes } from './dish-form/cartes'
import { useEtatEnregistrement } from './dish-form/useEtatEnregistrement'
import { useFicheRecette, type DishFormProps } from './dish-form/useFicheRecette'

export default function DishForm(props: DishFormProps) {
  const fiche = useFicheRecette(props)
  const f = { ...fiche, ...decrireCartes(fiche), ...useEtatEnregistrement(fiche) }
  const {
    firstProblem, saveable, saving, autosaving, restoring, conflict, blocked, d, hadRecipe,
    setSubmitted, onSave, withLock, dish, adoptSaved, backHref, confirmLeave,
  } = f

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (firstProblem) focusField(firstProblem)
        if (!saveable || saving || autosaving || restoring || conflict || blocked) return
        const sentDraft = d
        const sentHad = hadRecipe
        setSubmitted({ json: JSON.stringify(toPayload(sentDraft, sentHad)), ...sentKeys(sentDraft) })
        const pending = onSave(withLock(toPayload(sentDraft, sentHad)))
        // La nouvelle version et ce que l'API a normalisé, comme après un enregistrement
        // automatique. Un échec est montré par la page (`error`).
        if (dish && pending) pending.then((res) => adoptSaved(sentDraft, res, sentHad), () => {})
      }}
    >
      {/* Pendant une restauration, tout le formulaire est inerte : une frappe partirait avec la version périmée. */}
      <fieldset disabled={restoring} className="m-0 min-w-0 space-y-6 border-0 p-0">
      <Link
        href={backHref}
        onClick={confirmLeave}
        className="inline-flex items-center gap-2 text-xs text-ink-mid hover:text-navy"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
        Mes plats
      </Link>

      <Entete f={f} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ── Le plat ──────────────────────────────────────────────────────── */}
        <div className="space-y-6 lg:col-span-2">
          <p className="text-xs text-ink-soft">
            <span className="text-red-600" aria-hidden>
              *
            </span>{' '}
            Champ nécessaire pour que la fiche soit Prête.
          </p>
          <CartePlat f={f} />

          {/* ── Classement (§4.8) ────────────────────────────────────────── */}
          <CarteClassement f={f} />

          {/* ── Allergènes ───────────────────────────────────────────────── */}
          <CarteAllergenes f={f} />

          {/* ── Recette ──────────────────────────────────────────────────── */}
          <CarteRecette f={f} />

          {/* ── Après la session ─────────────────────────────────────────── */}
          <CarteConservation f={f} />
        </div>

        {/* ── Prête, version, publication ───────────────────────────────────── */}
        <PanneauPrete f={f} />
      </div>

      {/* Sur un téléphone, la barre suit : un bouton en pied de page longue se
          cherche, et ce formulaire se remplit souvent debout dans une cuisine. */}
      <BarreTelephone f={f} />
      <div aria-hidden className="h-16 lg:hidden" />
      </fieldset>
    </form>
  )
}
