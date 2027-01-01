'use client'

import { useState } from 'react'
import { UtensilsCrossed } from 'lucide-react'
import type { WeekCard } from '@/lib/api/menus'

/* ── Carte d'un batch cooker ───────────────────────────────────────────────── */

export function Avatar({ card, className }: { card: WeekCard; className: string }) {
  // Une photo qui ne charge pas (lien expiré, fichier retiré) laissait un trou
  // à la place du visage : on retombe sur les initiales.
  const [casse, setCasse] = useState(false)
  if (card.chef.avatarUrl && !casse) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        loading="lazy"
        decoding="async"
        src={card.chef.avatarUrl}
        alt=""
        onError={() => setCasse(true)}
        className={`${className} shrink-0 rounded-full object-cover`}
      />
    )
  }
  const lettres =
    card.chef.displayName
      .split(/\s+/)
      .map((n) => n[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  return (
    <span
      aria-hidden
      className={`${className} flex shrink-0 items-center justify-center rounded-full bg-navy font-display font-bold text-amber`}
    >
      {lettres}
    </span>
  )
}

export function DishThumb({
  dish,
  className,
}: {
  dish: { imageUrl: string | null }
  className: string
}) {
  // Même repli que l'avatar : pas de case vide quand la photo ne répond pas.
  const [casse, setCasse] = useState(false)
  if (dish.imageUrl && !casse) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        loading="lazy"
        decoding="async"
        src={dish.imageUrl}
        alt=""
        onError={() => setCasse(true)}
        className={`${className} bg-cream-soft object-cover`}
      />
    )
  }
  return (
    <span
      aria-hidden
      className={`${className} flex items-center justify-center bg-cream-soft text-ink-soft`}
    >
      <UtensilsCrossed className="h-4 w-4" />
    </span>
  )
}
