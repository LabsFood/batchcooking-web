#!/usr/bin/env node
/* ─────────────────────────────────────────────────────────────────────────────
   Obtenir les variables GBP_* des avis Google de l'accueil (une seule fois).

   Avant :
   1. L'accès aux API Business Profile est accordé au projet Google Cloud
      (quota de 300 requêtes par minute, et non 0, sur « My Business Account
      Management API »).
   2. Dans ce projet, les API « My Business Account Management », « My Business
      Business Information » et « Google My Business » sont activées.
   3. Écran de consentement OAuth en « Interne » (organisation labsfood.fr) :
      un jeton d'une appli « Externe » en test expire au bout de 7 jours.
   4. Un ID client OAuth de type « Application de bureau » existe.

   Puis, avec un compte propriétaire ou gestionnaire de la fiche :
     GBP_CLIENT_ID=… GBP_CLIENT_SECRET=… node scripts/gbp-jeton.mjs

   Le navigateur s'ouvre sur la page d'accord de Google ; une fois accepté, le
   script affiche GBP_REFRESH_TOKEN et GBP_LOCATION pour chaque fiche du compte.
   Ces valeurs sont secrètes : à poser dans Railway, jamais dans le dépôt.
   ───────────────────────────────────────────────────────────────────────────── */

import { createServer } from 'node:http'
import { exec } from 'node:child_process'

const clientId = process.env.GBP_CLIENT_ID
const clientSecret = process.env.GBP_CLIENT_SECRET
if (!clientId || !clientSecret) {
  console.error('Il faut GBP_CLIENT_ID et GBP_CLIENT_SECRET (ID client « Application de bureau »).')
  process.exit(1)
}

const PORT = 53682
const redirect = `http://127.0.0.1:${PORT}`
const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
url.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: redirect,
  response_type: 'code',
  scope: 'https://www.googleapis.com/auth/business.manage',
  access_type: 'offline',
  prompt: 'consent',
}).toString()

const code = await new Promise((resolve, reject) => {
  const server = createServer((req, res) => {
    const recu = new URL(req.url ?? '/', redirect)
    const c = recu.searchParams.get('code')
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(c ? 'C’est bon, vous pouvez fermer cet onglet.' : 'Accord refusé ou incomplet.')
    server.close()
    c ? resolve(c) : reject(new Error(recu.searchParams.get('error') ?? 'pas de code'))
  }).listen(PORT, '127.0.0.1', () => {
    console.log(`\nOuvrez cette adresse si le navigateur ne s'ouvre pas :\n${url}\n`)
    const ouvrir = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'start ""' : 'xdg-open'
    exec(`${ouvrir} "${url}"`)
  })
})

const jeton = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirect,
    grant_type: 'authorization_code',
  }),
}).then((r) => r.json())
if (!jeton.refresh_token) {
  console.error('Pas de refresh token :', jeton)
  process.exit(1)
}

const auth = { Authorization: `Bearer ${jeton.access_token}` }
const { accounts = [] } = await fetch('https://mybusinessaccountmanagement.googleapis.com/v1/accounts', {
  headers: auth,
}).then((r) => r.json())

console.log(`\nGBP_REFRESH_TOKEN=${jeton.refresh_token}\n`)
for (const compte of accounts) {
  const { locations = [] } = await fetch(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${compte.name}/locations?readMask=name,title,metadata`,
    { headers: auth },
  ).then((r) => r.json())
  for (const lieu of locations) {
    const placeId = lieu.metadata?.placeId ?? '?'
    console.log(`${lieu.title} (Place ID ${placeId})`)
    console.log(`  GBP_LOCATION=${compte.name}/${lieu.name}\n`)
  }
}
