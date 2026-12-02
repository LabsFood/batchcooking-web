import JsonLd from '@/components/seo/JsonLd'
import { homeGraph } from '@/lib/structured-data'
import Hero from '@/components/home/Hero'
import Concept from '@/components/home/Concept'
import FoodCarousel from '@/components/home/FoodCarousel'
import HowItWorks from '@/components/home/HowItWorks'
import TaxCreditBanner from '@/components/home/TaxCreditBanner'
import ServiceArea from '@/components/home/ServiceArea'
import Testimonials from '@/components/home/Testimonials'
import FAQ from '@/components/home/FAQ'
import JoinUs from '@/components/home/JoinUs'

/* L'accueil de début novembre (état d'avant 93314b1, 16/11 : gamelles qui
   défilent dans « Cuisines du monde »), remis à la demande du client le 02/12.
   « Composez votre menu » reste en surimpression sur les gamelles (version du
   26/11), comme le client l'a demandé.
   Seuls les avis (Testimonials) et la FAQ restent dans leur version actuelle —
   avis signalés comme non vérifiés, FAQ à jour sur le contrôle des avis. Les
   données structurées (SEO) restent. */
export default function HomePage() {
  return (
    <div className="page-transition">
      <JsonLd data={homeGraph()} />
      <Hero />
      <HowItWorks />
      <Concept />
      <FoodCarousel />
      <TaxCreditBanner />
      <ServiceArea />
      <Testimonials />
      <FAQ />
      <JoinUs />
    </div>
  )
}
