import Link from 'next/link'
import { ChevronRight } from 'lucide-react'

/** La porte vers « Ce qu'Artemis retient ». */
export function LienMemoire() {
  return (
    <Link
      href="/espace-client/profil/artemis"
      className="card-shell flex items-center justify-between gap-4 rounded-2xl p-5 transition-colors hover:bg-cream-soft lg:p-6"
    >
      <span>
        <span className="block font-display text-lg font-bold text-navy">
          Ce qu’Artemis retient
        </span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-soft">
          Les goûts repris dans vos menus, d’où ils viennent, et de quoi les effacer.
        </span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-ink-soft" aria-hidden />
    </Link>
  )
}
