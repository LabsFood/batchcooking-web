'use client'
import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { SignIn } from '@clerk/nextjs'
import AuthLayout from '@/components/auth/AuthLayout'
import AuthSkeleton from '@/components/shared/AuthSkeleton'
import { clerkAuthAppearance } from '@/lib/clerk-appearance'
import ClerkWidgetGate from '@/components/shared/ClerkWidgetGate'
import { avecRetour, destinationConnexion } from '@/lib/auth/retour'

const IMAGE =
  'https://images.unsplash.com/photo-1547592180-85f173990554?w=1200&auto=format&fit=crop&q=80'

function LoginInner() {
  const params = useSearchParams()
  /* Gardée pour les étapes de Clerk (mot de passe, code e-mail), qui changent
     d'adresse sans garder `?next=` : voir `lib/auth/retour.ts`. Lue une fois. */
  const [next] = useState(() => destinationConnexion(params, '/auth/login', '/apres-connexion'))
  const versInscription = avecRetour('/auth/register', next === '/apres-connexion' ? null : next)

  return (
    <AuthLayout
      title="Bon retour"
      lead="Clients et batch cookers se connectent ici : votre espace s’ouvre selon votre profil."
      image={IMAGE}
      asideTitle="Deux profils, une seule connexion."
      points={[
        {
          titre: 'Clients',
          texte: 'Vos sessions, vos menus, votre liste de courses et vos factures.',
        },
        {
          titre: 'Batch cookers',
          texte: 'Vos demandes, votre agenda, vos documents et vos revenus.',
        },
      ]}
      footer={
        <>
          {/* Une première connexion avec Google crée un compte client. */}
          <p className="text-xs leading-relaxed text-ink-soft">
            Une première connexion avec Google crée un compte client et vaut acceptation des{' '}
            <Link href="/cgu" className="font-semibold text-amber-ink underline-offset-4 hover:underline">
              CGU
            </Link>{' '}
            et de la{' '}
            <Link
              href="/confidentialite"
              className="font-semibold text-amber-ink underline-offset-4 hover:underline"
            >
              politique de confidentialité
            </Link>
            .
          </p>
          <p>
            Pas encore de compte ?{' '}
            <Link href={versInscription} className="font-semibold text-amber-ink underline-offset-4 hover:underline">
              Créer mon compte client
            </Link>
          </p>
        </>
      }
    >
      <ClerkWidgetGate>
        <SignIn
          appearance={clerkAuthAppearance}
          signInUrl="/auth/login"
          signUpUrl={versInscription}
          forceRedirectUrl={next}
          /* Google sur un compte qui n'existe pas encore : Clerk bascule sur
             l'inscription, qui prend cette destination-ci, pas la précédente. */
          signUpForceRedirectUrl={next === '/apres-connexion' ? '/espace-client' : next}
        />
      </ClerkWidgetGate>
    </AuthLayout>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <LoginInner />
    </Suspense>
  )
}
