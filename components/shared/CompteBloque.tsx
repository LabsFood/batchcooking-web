'use client'

import Link from 'next/link'
import { Lock } from 'lucide-react'
import Logo from '@/components/shared/Logo'
import { ApiError } from '@/lib/api/client'

/** L'équipe a bloqué ce compte : l'API refuse tout, il ne sert à rien de réessayer. */
export const estCompteBloque = (error: unknown) =>
  error instanceof ApiError &&
  error.status === 403 &&
  (error.body as { code?: unknown } | null)?.code === 'ACCOUNT_BLOCKED'

/**
 * À la place de l'espace client, de l'espace cuisinier et de l'aiguillage.
 *
 * `signOut` vient de l'appelant : `useAuth` ici relirait `/me` au montage, l'erreur
 * s'effacerait le temps de la réponse, et l'écran se remonterait sans fin.
 */
export default function CompteBloque({ signOut }: { signOut: () => void }) {
  return (
    <div className="flex min-h-[calc(100vh-var(--lf-dev-banner))] flex-col items-center justify-center gap-8 bg-cream px-4 py-12">
      <Logo size="md" />
      <main className="w-full max-w-lg rounded-2xl border border-[rgba(31,42,55,0.08)] bg-paper p-7 sm:p-10">
        <span className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-amber">
          <Lock className="h-6 w-6" aria-hidden />
        </span>
        <h1 className="font-display text-[28px] font-bold leading-tight tracking-[-0.02em] text-navy">
          Votre compte est bloqué
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-mid">
          Vous ne pouvez plus utiliser votre espace pour le moment. Si vous pensez que c’est une
          erreur, écrivez-nous : nous vous répondrons.
        </p>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row">
          <Link href="/contact" className="btn btn-primary">
            Nous écrire
          </Link>
          <button type="button" onClick={signOut} className="btn btn-outline">
            Se déconnecter
          </button>
        </div>
      </main>
    </div>
  )
}
