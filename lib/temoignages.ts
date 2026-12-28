import type { Testimonial } from '@/types'

/** Témoignages recueillis avant l'ouverture des avis sur le site. */
export const TESTIMONIALS: Testimonial[] = [
  {
    id: 't1',
    clientName: 'Ted',
    clientCity: 'Côte d\'Azur',
    rating: 5,
    text:
      'Expérience appétissante avec Lab\'s Food. En tant qu\'inculte de la cuisine, j\'ai commandé trois plats pour découvrir : fondue de poireaux riz et saumon, bœuf aux oignons, poulet basquaise et plantain vapeur. Le programme prévu a bien été respecté, le rendu était clean et bien organisé. Une semaine avec de la bouffe à la maison validée, de quoi souffler des McDo ! Service au top, cheffe de bonne humeur, à recommander.',
    date: '2026',
    planUsed: 'essentiel',
    verified: true,
  },
  {
    id: 't2',
    clientName: 'Ghislain & Raissa B.',
    clientCity: 'Côte d\'Azur',
    rating: 5,
    text:
      'Nous avons fait appel à Lab\'s Food après la naissance de notre fille pour nous faire du batch cooking et tout s\'est parfaitement bien déroulé. Les plats choisis ont été respectés à la lettre. En bonus, nous avons eu droit à un cleaning complet de la cuisine. Nous vous le recommandons vivement.',
    date: '2026',
    planUsed: 'confort',
    verified: true,
  },
  {
    id: 't3',
    clientName: 'Joe W.',
    clientCity: 'Côte d\'Azur',
    rating: 5,
    text:
      'J\'ai fait appel à Lab\'s Food car j\'étais débordée avec les enfants (maman solo de 3). J\'ai pu manger pendant 3 jours sans me poser la question de savoir « qu\'est-ce que je cuisine aujourd\'hui ? ». Ce fut une belle expérience que j\'ai renouvelée et que je recommande à 10 000 %.',
    date: '2026',
    planUsed: 'essentiel',
    verified: true,
  },
  // Plats et prestations du chef — repris du site principal (lib/content.ts, avis « service »).
  // Ni note ni ville dans la source : on n'en ajoute pas.
  {
    id: 't4',
    clientName: 'Junior',
    text:
      'J\'ai eu l\'occasion de goûter plusieurs plats d\'Ivy et je n\'ai jamais été déçu. Une cuisine généreuse, savoureuse et faite avec passion. On sent le soin apporté aux détails. Foncez les yeux fermés, elle gère de fou.',
    date: '2026',
    verified: false,
  },
  {
    id: 't5',
    clientName: 'Franck',
    text:
      'Très bon plat fait par Ivy. Avec passion et amour. La qualité est irréprochable. Je recommande à 100 %.',
    date: '2026',
    verified: false,
  },
  {
    id: 't6',
    clientName: 'Jennifer',
    text:
      'En tant que Béninoise, j\'ai été conquise par le ndolè de Lab\'s Food. J\'y ai retrouvé réconfort, amour et le goût du 237. Excellent !',
    date: '2026',
    verified: false,
  },
  {
    id: 't7',
    clientName: 'Daryl Wilfried',
    text:
      'Le ndolé du chef à couper le souffle. Une réelle extase pour les papilles gustatives.',
    date: '2026',
    verified: false,
  },
  {
    id: 't8',
    clientName: 'Arthur Tenkam',
    text:
      'J\'ai contacté Lab\'s Food pour un plantain poulet DG et vraiment ma satisfaction était à 100 %. Merci encore Lab\'s Food !',
    date: '2026',
    verified: false,
  },
  {
    id: 't9',
    clientName: 'David Carpentier',
    text:
      'Un service au top ! Les goûts et les saveurs vous font voyager depuis votre salon.',
    date: '2026',
    verified: false,
  },
  {
    id: 't10',
    clientName: 'Steve Enygma',
    text:
      'Des plats savoureux et un service qui réchauffent le cœur.',
    date: '2026',
    verified: false,
  },
  {
    id: 't11',
    clientName: 'Ange',
    text:
      'Je me suis régalée. Dites-vous qu\'au début je me disais « qu\'est-ce que celle-ci a encore fabriqué ? » En tout cas sa créativité est à saluer, et rassurez-vous, le goût suit.',
    date: '2026',
    verified: false,
  },
  {
    id: 't12',
    clientName: 'Kelian',
    text:
      'Le riz de Lab\'s Food ? D\'en parler ? Vous n\'êtes pas prêts !',
    date: '2026',
    verified: false,
  },
]
