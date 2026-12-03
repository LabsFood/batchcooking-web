'use client'

import { useState } from 'react'
import { Card } from '@/components/chef/ChefPage'

/**
 * Le lien de sa vitrine, à mettre sur Instagram, Facebook ou une carte de
 * visite. Une adresse lisible, qui ne change pas : son prénom, sa ville.
 */
export default function LienPublic({ path, enLigne }: { path: string; enLigne: boolean }) {
  const [copie, setCopie] = useState(false)
  const url = `https://www.labsfood.fr${path}`
  return (
    <Card title="Le lien de ma vitrine">
      <p className="text-[13px] leading-relaxed text-ink-mid">
        Mettez-le dans votre bio Instagram, sur Facebook ou sur vos cartes : vos clients
        tombent directement sur votre carte et réservent avec vous.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate rounded-xl border border-[var(--line)] bg-cream-soft px-3 py-2.5 text-sm text-navy">
          {url.replace('https://', '')}
        </span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(url).catch(() => {})
            setCopie(true)
            setTimeout(() => setCopie(false), 2000)
          }}
          className="btn btn-primary px-4 py-2.5 text-xs"
        >
          {copie ? 'Lien copié' : 'Copier le lien'}
        </button>
        <a href={path} target="_blank" rel="noreferrer" className="btn btn-outline px-4 py-2.5 text-xs">
          Voir ma vitrine
        </a>
      </div>
      {!enLigne && (
        <p className="mt-2 text-xs text-ink-soft">
          Votre vitrine est hors ligne : le lien affichera « page introuvable » tant que vous ne la remettez pas en ligne.
        </p>
      )}
    </Card>
  )
}
