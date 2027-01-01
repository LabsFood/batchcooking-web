'use client'

import { useState } from 'react'
import { Globe2, LogOut, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import ChefPage, { Card } from '@/components/chef/ChefPage'
import SupprimerOuPause from '@/components/chef/palier/SupprimerOuPause'
import ChangePassword from '@/components/shared/ChangePassword'
import LigneNotifications from '@/components/shared/notifications/LigneNotifications'
import LigneInstaller from '@/components/shared/installation/LigneInstaller'
import { useInstallation } from '@/lib/installation/installation'
import { useAuth } from '@/lib/auth-context'

export default function ChefSettingsPage() {
  const { user, signOut } = useAuth()
  const router = useRouter()
  const installation = useInstallation()
  const [changingPassword, setChangingPassword] = useState(false)

  return (
    <ChefPage title="Paramètres" subtitle="Compte, notifications, langue et données.">
      <div className="space-y-5 max-w-3xl">
        <Card title="Mon compte">
          <div className="space-y-3">
            {/* Ville et voie SAP venaient d'un profil fictif (« Nice »), le même
                pour chaque batch cooker : retirés tant que l'API ne les rend pas. */}
            <Field label="Nom" value={user?.name || '—'} />
            <Field label="Email" value={user?.email || '—'} />
          </div>
        </Card>

        <Card title="Liste de courses">
          <Link href="/espace-chef/parametres/produits-de-base" className="btn btn-outline w-full justify-start text-sm">
            Mes produits de base (ce que j’apporte toujours)
          </Link>
        </Card>

        {installation && (
          <Card title="Application">
            <LigneInstaller />
          </Card>
        )}

        <Card title="Notifications">
          <LigneNotifications espace="chef" />
        </Card>

        <Card title="Langue">
          <div className="flex items-center gap-3">
            <Globe2 className="w-4 h-4 text-amber-ink" />
            <select className="input-base max-w-xs" defaultValue="fr">
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
          <p className="text-xs text-ink-soft mt-2">
            Les traductions complètes arrivent dans une prochaine version.
          </p>
        </Card>

        <Card title="Sécurité & données">
          <div className="space-y-3">
            <button
              onClick={() => setChangingPassword((v) => !v)}
              aria-expanded={changingPassword}
              className="btn btn-outline w-full justify-start text-sm"
            >
              <ShieldCheck className="w-4 h-4" /> Changer mon mot de passe
            </button>
            {changingPassword && (
              <div className="space-y-3 rounded-2xl border border-[rgba(31,42,55,0.08)] p-4">
                <ChangePassword />
              </div>
            )}
            <button
              onClick={() => {
                signOut()
                router.push('/')
              }}
              className="btn btn-outline w-full justify-start text-sm"
            >
              <LogOut className="w-4 h-4" /> Me déconnecter
            </button>
            <div className="flex flex-wrap items-start gap-3">
              <SupprimerOuPause />
            </div>
            <p className="text-xs text-ink-soft leading-relaxed">
              La suppression est définitive. Vos prestations passées sont conservées de
              façon anonymisée pour des raisons comptables et légales.
            </p>
          </div>
        </Card>
      </div>
    </ChefPage>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 border-b border-[rgba(31,42,55,0.06)] last:border-0">
      <span className="text-xs uppercase tracking-wide text-ink-soft">{label}</span>
      <span className="text-sm font-semibold text-navy text-right">{value}</span>
    </div>
  )
}
