'use client'

import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import type { FridgeItem } from '@/lib/api/menu-assistant'
import { UNITS, unitLabel } from '@/lib/recipe-fields'

type Ligne = { id: number; name: string; qty: string; unit: string | null }

/**
 * Ce qu'Artemis a lu sur la photo. Le client corrige avant que rien ne serve : une
 * photo se lit parfois mal, et la quantité y est presque toujours devinée.
 */
export function FrigoLu({
  items,
  occupe,
  onValider,
}: {
  items: FridgeItem[]
  occupe: boolean
  onValider: (items: FridgeItem[]) => void
}) {
  const [lignes, setLignes] = useState<Ligne[]>(() =>
    items.map((item, id) => ({
      id,
      name: item.name,
      qty: item.qty === null ? '' : String(item.qty).replace('.', ','),
      unit: item.unit,
    })),
  )
  const changer = (id: number, patch: Partial<Ligne>) =>
    setLignes((toutes) => toutes.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  const nombre = (texte: string) => {
    const n = Number(texte.replace(',', '.'))
    return Number.isFinite(n) && n > 0 ? n : null
  }
  const pretes = lignes.filter((l) => l.name.trim())

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {lignes.map((ligne) => (
          <li key={ligne.id} className="flex items-center gap-2">
            <input
              value={ligne.name}
              maxLength={60}
              onChange={(e) => changer(ligne.id, { name: e.target.value })}
              aria-label="Produit"
              className="input-base min-w-0 flex-1"
            />
            <input
              value={ligne.qty}
              inputMode="decimal"
              maxLength={7}
              onChange={(e) => changer(ligne.id, { qty: e.target.value.replace(/[^\d.,]/g, '') })}
              aria-label={`Quantité de ${ligne.name || 'ce produit'}`}
              placeholder="–"
              className="input-base !w-16 !px-2 text-center tabular-nums"
            />
            {ligne.unit && ligne.unit !== 'piece' && (
              <span className="w-10 shrink-0 truncate text-[13px] text-ink-soft">
                {unitLabel(ligne.unit, nombre(ligne.qty), UNITS)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setLignes((toutes) => toutes.filter((l) => l.id !== ligne.id))}
              aria-label={`Retirer ${ligne.name || 'cette ligne'}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cream-soft text-navy transition-colors hover:bg-cream-deep"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {lignes.length < 30 && (
        <button
          type="button"
          className="inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-amber-ink"
          onClick={() =>
            setLignes((toutes) => [
              ...toutes,
              { id: Math.max(-1, ...toutes.map((l) => l.id)) + 1, name: '', qty: '', unit: null },
            ])
          }
        >
          <Plus className="h-4 w-4" aria-hidden />
          Ajouter un produit
        </button>
      )}
      <button
        type="button"
        className="btn btn-amber w-full"
        disabled={occupe || pretes.length === 0}
        onClick={() =>
          onValider(
            pretes.map((l) => ({ name: l.name.trim(), qty: nombre(l.qty), unit: l.unit })),
          )
        }
      >
        Trouver un menu avec tout ça
      </button>
    </div>
  )
}
