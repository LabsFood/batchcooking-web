import type { ReactNode } from 'react'
import { ArrowRight, type LucideIcon } from 'lucide-react'

/** Avant → après, dans une fenêtre de confirmation. */
export function Passage({ label, avant, apres }: { label: string; avant: string; apres: string }) {
  return (
    <div className="flex items-center gap-2 border-t border-[color:var(--line)] py-3 text-sm">
      <dt className="flex-1 text-ink-mid">{label}</dt>
      <dd className="flex items-center gap-2 tabular-nums">
        <span className="text-ink-soft">{avant}</span>
        <ArrowRight className="h-3.5 w-3.5 text-ink-soft" aria-label="devient" />
        <strong className="text-navy">{apres}</strong>
      </dd>
    </div>
  )
}

export function Passages({ children }: { children: ReactNode }) {
  return <dl className="mt-3">{children}</dl>
}

/** Une conséquence, avec son icône. */
export function Effet({ Icon, children }: { Icon: LucideIcon; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-[13px] leading-relaxed text-ink-mid">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-terra" aria-hidden />
      <span>{children}</span>
    </li>
  )
}

export function Effets({ children }: { children: ReactNode }) {
  return (
    <ul className="space-y-2.5 border-t border-[color:var(--line)] pt-4 first:mt-3">{children}</ul>
  )
}
