'use client'

import { motion } from 'framer-motion'
import { AlertTriangle, Loader2, RotateCw } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import type { Fiche } from './types'

/** Le conflit de version, le nom du plat et l’état de l’enregistrement. */
export function Entete({ f }: { f: Fiche }) {
  const {
    conflict, dirty, reloadError, onReload, reload, reloading, dish, variantOfName, headerAlert,
    headerText,
  } = f
  return (
    <>
      {conflict && (
        <div
          role="alert"
          className="flex flex-wrap items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-[13px] leading-relaxed text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              Cette recette a été modifiée ailleurs (un autre onglet, ou Lab’s Food a mis à
              jour un ingrédient). Rechargez pour voir la dernière version.
            </p>
            <p className="mt-1">
              Rien n’a été écrit, et l’enregistrement est suspendu.{' '}
              {dirty
                ? 'Recharger efface les modifications que vous n’avez pas enregistrées sur cette page.'
                : 'Vous n’avez pas de modification en attente sur cette page.'}{' '}
              Relisez surtout les allergènes avant de les confirmer.
            </p>
            {reloadError && <p className="mt-1 font-semibold">{reloadError}</p>}
          </div>
          {onReload && (
            <button
              type="button"
              onClick={reload}
              disabled={reloading}
              className="btn btn-primary text-xs disabled:opacity-55"
            >
              {reloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              ) : (
                <RotateCw className="h-3.5 w-3.5" aria-hidden />
              )}
              Recharger
            </button>
          )}
        </div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative overflow-hidden rounded-3xl bg-navy p-6 text-white lg:p-7"
      >
        <h2 className="relative font-display text-2xl font-bold leading-tight lg:text-3xl">
          {dish ? dish.name : 'Nouveau plat'}
        </h2>
        {dish?.variantOfId && (
          <p className="relative mt-1 flex items-center gap-1 text-xs text-white/80">
            {variantOfName ? `Variante de « ${variantOfName} »` : 'Variante d’un autre de vos plats'}
            <InfoPopover
              label="Qu’est-ce qu’une variante ?"
              className="text-white/70 hover:text-white"
            >
              Une copie d’un de vos plats, faite pour en écrire une autre version. Elle
              reste en brouillon tant que vous ne la publiez pas ; ses allergènes sont à
              confirmer à nouveau, et sa photo est une copie indépendante.
            </InfoPopover>
          </p>
        )}
        <p className="relative mt-1.5 max-w-prose text-sm leading-relaxed text-white/70">
          Le nom et le temps de préparation suffisent pour enregistrer. Le reste
          se complète quand vous voulez — rien n’est public avant publication.
        </p>
        {dish && (
          <p
            role="status"
            className={`relative mt-3 text-xs ${headerAlert ? 'font-semibold text-amber' : 'text-white/80'}`}
          >
            {headerText}
          </p>
        )}
      </motion.div>
    </>
  )
}
