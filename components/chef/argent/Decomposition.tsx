import type { ReactNode } from 'react'
import { eurosExacts, tauxDit, type PrixDetaille } from '@/lib/chef/argent'
import { cn } from '@/lib/utils'

/**
 * Sous un prix client TTC : le HT, la TVA, la part de Lab’s Food, puis ce que le batch
 * cooker encaisse. La même partout où un batch cooker lit un prix.
 */
export function Decomposition({
  prix,
  net = 'Vous encaissez',
  sombre,
  frais,
  className,
}: {
  prix: Omit<PrixDetaille, 'ttcCents' | 'vatRateBps'> & { vatRateBps: number | null }
  /** « Vous encaisserez » quand rien n'est encore payé, « Net encaissé » pour un mois. */
  net?: string
  /** Sur un fond marine. */
  sombre?: boolean
  /** Une ligne de plus avant le net : les frais CESU. */
  frais?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'space-y-0.5 text-[13px] leading-relaxed tabular-nums',
        sombre ? 'text-white/70' : 'text-ink-mid',
        className,
      )}
    >
      <p>
        {eurosExacts(prix.htCents)} HT
        {prix.vatCents > 0 &&
          ` · TVA ${prix.vatRateBps != null ? `${tauxDit(prix.vatRateBps)} ` : ''}${eurosExacts(prix.vatCents)}`}
      </p>
      <p>Part Lab’s Food −{eurosExacts(prix.partCents)}</p>
      {frais}
      <p className={cn('font-bold', sombre ? 'text-white' : 'text-navy')}>
        {net} {eurosExacts(prix.netCents)}
        {net.startsWith('Vous') && ' net'}
      </p>
    </div>
  )
}
