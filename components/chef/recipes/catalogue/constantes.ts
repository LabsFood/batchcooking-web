import type { Onglet } from '@/components/shared/Onglets'
import { LayoutGrid, List } from 'lucide-react'
import type { Vue } from '@/lib/chef/vue'
import type { DishStatus, Suggestions } from '@/lib/api/chef-catalog'

/* ─────────────────────────────────────────────────────────────────────────────
   Mes plats et mes menus.

   Un plat naît en brouillon et ne devient public qu'à la publication : rien
   n'échappe au chef. Un menu se compose de ses propres plats, et le publier
   publie ce qu'il contient.

   L'écran dit toujours **ce qui manque pour publier** plutôt que de griser un
   bouton sans raison : c'est la seule question qu'on se pose devant un
   brouillon. Et les gestes qui sortent de l'écran — publier, dépublier,
   supprimer, adopter — passent par une phrase qui dit ce qu'ils entraînent.
   ───────────────────────────────────────────────────────────────────────────── */

export type Tab = 'dishes' | 'menus' | 'suggestions'

export const PERIODS = [
  { id: 'week', label: 'Semaine' },
  { id: 'month', label: 'Mois' },
] as const

export const STATUS_STYLE: Record<DishStatus, { dot: string; text: string }> = {
  draft: { dot: 'bg-ink-soft/50', text: 'text-ink-soft' },
  published: { dot: 'bg-mint-deep', text: 'text-mint-ink' },
  suspended: { dot: 'bg-red-500', text: 'text-red-700' },
  archived: { dot: 'bg-ink-soft/40', text: 'text-ink-soft' },
}

export const VUES: Onglet<Vue>[] = [
  { id: 'cartes', label: 'Cartes', Icon: LayoutGrid },
  { id: 'liste', label: 'Liste', Icon: List },
]

// ── Propositions Lab's Food ─────────────────────────────────────────────────

export type SuggestionDish = Suggestions['dishes'][number]

export type SuggestionMenu = Suggestions['menus'][number]
