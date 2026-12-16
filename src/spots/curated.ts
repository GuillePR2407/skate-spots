import type { Coordinates, Spot } from './types'

/** Centro del mapa al abrir la aplicación: el casco antiguo de Barcelona. */
export const START_CENTER: Coordinates = { lat: 41.3874, lng: 2.1686 }

/** Fuentes de cada spot en docs/spot-sources.md. */
export const CURATED_SPOTS: readonly Spot[] = [
  {
    id: 'macba', name: 'MACBA', city: 'Barcelona', country: 'Spain',
    lat: 41.38276, lng: 2.16707, type: 'plaza', status: 'modified', source: 'curated',
    obstacles: ['ledge', 'stairs'],
    description:
      'The most famous street spot in the city: smooth ground, one long ledge and the Big 3 steps. Works on the museum extension have fenced off part of the square, so check what is open.',
  },
  {
    id: 'universitat', name: 'Plaça de la Universitat', city: 'Barcelona', country: 'Spain',
    lat: 41.38566, lng: 2.16394, type: 'plaza', status: 'active', source: 'curated',
    obstacles: ['ledge'],
    description:
      'Three long granite ledges back to back on very smooth ground, a short push from MACBA. People sit on the ledges during the day, so go early.',
  },
  {
    id: 'sants', name: 'Sants Station', city: 'Barcelona', country: 'Spain',
    lat: 41.37993, lng: 2.14166, type: 'plaza', status: 'modified', source: 'curated',
    obstacles: [],
    description:
      'Closed for works. Skaters used this square for more than 40 years, until it was fenced off and their obstacles removed. The city has promised them space in the new square.',
  },
  {
    id: 'espanya-industrial', name: "Parc de l'Espanya Industrial", city: 'Barcelona', country: 'Spain',
    lat: 41.37775, lng: 2.14092, type: 'street', status: 'active', source: 'curated',
    obstacles: ['ledge', 'gap'],
    description:
      'Across the road from Sants Station: white ledges and a water gap around the big metal dragon slide.',
  },
  {
    id: 'paral-lel', name: 'Paral·lel (Tres Xemeneies)', city: 'Barcelona', country: 'Spain',
    lat: 41.37433, lng: 2.17211, type: 'plaza', status: 'active', source: 'curated',
    obstacles: ['ledge', 'stairs', 'manual-pad'],
    description:
      'Classic plaza under the three chimneys, with manual pads, ledges, stairs and graffiti walls. Remodelled over the years, still a regular meeting point.',
  },
  {
    id: 'auditori', name: "L'Auditori Bank", city: 'Barcelona', country: 'Spain',
    lat: 41.39854, lng: 2.18566, type: 'street', status: 'active', source: 'curated',
    obstacles: ['ledge', 'bank'],
    description:
      'Bank and ledge next to the concert hall. The ledge has skate stoppers, which some people grind like a rail.',
  },
  {
    id: 'arc-de-triomf', name: 'Arc de Triomf', city: 'Barcelona', country: 'Spain',
    lat: 41.39104, lng: 2.18064, type: 'street', status: 'active', source: 'curated',
    obstacles: [],
    description:
      'The wide promenade by the arch, popular for flatground and longboarding.',
  },
  {
    id: 'ciutadella', name: 'Ciutadella Skateplaza', city: 'Barcelona', country: 'Spain',
    lat: 41.38531, lng: 2.18653, type: 'plaza', status: 'active', source: 'curated',
    obstacles: ['ledge'],
    description:
      'Legal skate plaza beside Ciutadella Park, built like a street spot with flat ground and long black granite ledges.',
  },
  {
    id: 'barceloneta-bank', name: 'Barceloneta Bank', city: 'Barcelona', country: 'Spain',
    lat: 41.38082, lng: 2.18587, type: 'street', status: 'active', source: 'curated',
    obstacles: ['ledge', 'bank'],
    description:
      "Grindable ledges right outside the Museu d'Història de Catalunya, by the old port.",
  },
  {
    id: 'odissea', name: "Plaça de l'Odissea Volcanoes", city: 'Barcelona', country: 'Spain',
    lat: 41.37596, lng: 2.183, type: 'street', status: 'active', source: 'curated',
    obstacles: ['bank'],
    description:
      'Smooth brick volcanoes near the Aquarium, in the old port.',
  },
  {
    id: 'hotel-w', name: 'Hotel W (Hotel Vela)', city: 'Barcelona', country: 'Spain',
    lat: 41.36757, lng: 2.18967, type: 'street', status: 'active', source: 'curated',
    obstacles: ['ledge'],
    description:
      'Ledges and wave-like transitions by the sea, next to the sail-shaped hotel at the end of Barceloneta.',
  },
  {
    id: 'barceloneta-seafront', name: 'Barceloneta Seafront', city: 'Barcelona', country: 'Spain',
    lat: 41.37933, lng: 2.19297, type: 'street', status: 'active', source: 'curated',
    obstacles: [],
    description:
      'Smooth beachside promenade for cruising. Best at sunrise or sunset, when it is less crowded.',
  },
  {
    id: 'picnic-diy', name: 'Picnic DIY', city: 'Barcelona', country: 'Spain',
    lat: 41.39485, lng: 2.20375, type: 'diy', status: 'active', source: 'curated',
    obstacles: ['ledge', 'manual-pad', 'ramp'],
    description:
      'Built by skaters in an old paddling pool in Poblenou: ledges, manual pads, pole jams and tight quarter pipes that change over time.',
  },
  {
    id: 'mar-bella', name: 'Mar Bella Skatepark', city: 'Barcelona', country: 'Spain',
    lat: 41.39806, lng: 2.21026, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['ledge', 'rail', 'bowl'],
    description:
      'Nearly 3,000 m² on the beachfront, with a street area, a snake run and bowls of different depths. It gets busy, and sand can make it slippery.',
  },
  {
    id: 'forum-skatepark', name: 'Fòrum Skatepark', city: 'Barcelona', country: 'Spain',
    lat: 41.40745, lng: 2.22051, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['ledge', 'rail', 'bank', 'bowl'],
    description:
      'Concrete park by the sea, with an open bowl, a bank with a ledge, and rails.',
  },
  {
    id: 'forum-plaza', name: 'Fòrum Plaza', city: 'Barcelona', country: 'Spain',
    lat: 41.41092, lng: 2.22203, type: 'plaza', status: 'active', source: 'curated',
    obstacles: ['ledge', 'stairs'],
    description:
      'Huge open plaza with white ledges, stairs and a ledge to wallride. It hosts big festivals, so check that it is open.',
  },
  {
    id: 'forum-waves', name: 'Port Fòrum Waves', city: 'Sant Adrià de Besòs', country: 'Spain',
    lat: 41.41231, lng: 2.23014, type: 'street', status: 'active', source: 'curated',
    obstacles: [],
    description:
      'Undulating waves of paving by the marina, best with soft wheels.',
  },
  {
    id: 'les-corts', name: 'Àurea Cuadrado (Les Corts)', city: 'Barcelona', country: 'Spain',
    lat: 41.37721, lng: 2.10921, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['stairs', 'rail', 'manual-pad', 'ramp'],
    description:
      'Street-style park under an overpass, with benches, stairs, flats and ramps. Shaded, and usually quieter than the central spots.',
  },
  {
    id: 'via-favencia', name: 'Via Favència (Guineueta)', city: 'Barcelona', country: 'Spain',
    lat: 41.44325, lng: 2.17093, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['ledge', 'stairs', 'rail', 'bowl'],
    description:
      'Transition paradise in Nou Barris: three bowls, a long snake run and a street zone with ledges and rails.',
  },
  {
    id: 'baro-de-viver', name: 'Baró de Viver (Trinitat)', city: 'Barcelona', country: 'Spain',
    lat: 41.4499, lng: 2.19981, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['rail', 'bank', 'manual-pad', 'gap', 'ramp', 'bowl'],
    description:
      'Beginner-friendly park below the Trinitat interchange, with banks, rails, manual pads and smooth, flowing concrete.',
  },
  {
    id: 'la-marina', name: 'La Marina Skatepark', city: 'Barcelona', country: 'Spain',
    lat: 41.35649, lng: 2.1407, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['stairs', 'rail', 'hubba', 'bowl'],
    description:
      'Opened in 2019, 3,000 m² for all levels: a large street section with stairs, rails and hubbas, and a bowl with a spine. Good lights at night.',
  },
  {
    id: 'agora', name: 'Skate Agora', city: 'Badalona', country: 'Spain',
    lat: 41.45666, lng: 2.26192, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['stairs', 'rail', 'hubba', 'ramp'],
    description:
      'Street plaza opposite the beach, 5,000 m², designed by California Skateparks and opened in 2015. Hubbas, rails and quarter pipes.',
  },
  {
    id: 'can-zam', name: 'Can Zam Skatepark', city: 'Santa Coloma de Gramenet', country: 'Spain',
    lat: 41.45416, lng: 2.20262, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: [],
    description:
      'Concrete skatepark on Avinguda Pallaresa, across the river from Baró de Viver.',
  },
  {
    id: 'cornella', name: 'Cornellà Skatepark', city: 'Cornellà de Llobregat', country: 'Spain',
    lat: 41.3575, lng: 2.07163, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['ledge'],
    description:
      'Street course that flows around a central transition area, with a vert wall and very smooth ledges.',
  },
  {
    id: 'el-prat', name: 'El Prat Skatepark', city: 'El Prat de Llobregat', country: 'Spain',
    lat: 41.32771, lng: 2.08867, type: 'skatepark', status: 'active', source: 'curated',
    obstacles: ['bowl'],
    description:
      'Over 2,000 m² in Jardins de la Ribera: a competition-style street course, a large bowl and space for beginners.',
  },
]
