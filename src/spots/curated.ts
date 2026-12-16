import type { Spot } from './types'

/** Fuentes de cada spot en docs/spot-sources.md. */
export const CURATED_SPOTS: readonly Spot[] = [
  {
    id: 'macba', name: 'MACBA', city: 'Barcelona', country: 'España',
    lat: 41.38276, lng: 2.16707, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'La plaza del museo de arte contemporáneo, con suelo liso y bordillos de granito. Uno de los spots más icónicos del mundo.',
  },
  {
    id: 'southbank', name: 'Southbank Undercroft', city: 'Londres', country: 'Reino Unido',
    lat: 51.50666, lng: -0.11657, type: 'street', status: 'activo', source: 'curated',
    description:
      'Bajo el Queen Elizabeth Hall, considerado la cuna del skate británico. Los skaters frenaron el plan de convertirlo en locales comerciales.',
  },
  {
    id: 'love-park', name: 'LOVE Park', city: 'Filadelfia', country: 'Estados Unidos',
    lat: 39.95415, lng: -75.16574, type: 'plaza', status: 'modificado', source: 'curated',
    description:
      'Leyenda de los 90 y los 2000. Se demolió y reconstruyó en 2016, y perdió el Fountain Gap y sus elementos patinables.',
  },
  {
    id: 'fdr', name: 'FDR Skatepark', city: 'Filadelfia', country: 'Estados Unidos',
    lat: 39.89893, lng: -75.1795, type: 'diy', status: 'activo', source: 'curated',
    description:
      'Parque de hormigón hecho por skaters para skaters, bajo la autopista, en el sur de la ciudad.',
  },
  {
    id: 'burnside', name: 'Burnside Skatepark', city: 'Portland', country: 'Estados Unidos',
    lat: 45.52298, lng: -122.66344, type: 'diy', status: 'activo', source: 'curated',
    description:
      'Empezado sin permiso en Halloween de 1990 bajo el puente de Burnside. Pionero de los skateparks DIY.',
  },
  {
    id: 'venice', name: 'Venice Beach Skatepark', city: 'Los Ángeles', country: 'Estados Unidos',
    lat: 33.9871, lng: -118.4755, type: 'skatepark', status: 'activo', source: 'curated',
    description:
      'Bowls, escaleras y barandillas junto a la playa, en uno de los barrios clave en la historia del skate.',
  },
  {
    id: 'embarcadero', name: 'Embarcadero (EMB)', city: 'San Francisco', country: 'Estados Unidos',
    lat: 37.7949, lng: -122.39495, type: 'plaza', status: 'modificado', source: 'curated',
    description:
      'Epicentro del street moderno a principios de los 90. En 2026 comenzó el desmontaje de su fuente Vaillancourt.',
  },
  {
    id: 'pier-7', name: 'Pier 7', city: 'San Francisco', country: 'Estados Unidos',
    lat: 37.79944, lng: -122.39553, type: 'street', status: 'activo', source: 'curated',
    description:
      'Clásico del street técnico de finales de los 90. Recuperado por los skaters en 2021, al desaparecer las barreras que lo bloqueaban.',
  },
  {
    id: 'wallenberg', name: 'Wallenberg Set', city: 'San Francisco', country: 'Estados Unidos',
    lat: 37.78014, lng: -122.44664, type: 'street', status: 'activo', source: 'curated',
    description:
      'Cuatro escalones enormes: 1,34 m de alto y 5 m de largo. Andrew Reynolds bajó aquí el primer frontside flip en 2004.',
  },
  {
    id: 'hubba-hideout', name: 'Hubba Hideout', city: 'San Francisco', country: 'Estados Unidos',
    lat: 37.795632, lng: -122.397826, type: 'street', status: 'desaparecido', source: 'curated',
    description:
      'Sus bordes inclinados dieron nombre a todas las "hubbas" del mundo. Demolido en enero de 2011.',
  },
  {
    id: 'hollywood-high', name: 'Hollywood High 16', city: 'Los Ángeles', country: 'Estados Unidos',
    lat: 34.09945, lng: -118.34008, type: 'street', status: 'activo', source: 'curated',
    description:
      'Las 16 escaleras del instituto Hollywood High, protagonistas de muchísimos vídeos.',
  },
  {
    id: 'el-toro', name: 'El Toro 20', city: 'Lake Forest', country: 'Estados Unidos',
    lat: 33.63697, lng: -117.68775, type: 'street', status: 'desaparecido', source: 'curated',
    description:
      'Veinte escaleras reservadas a los más valientes. Se derribaron en 2019.',
  },
  {
    id: 'carlsbad-gap', name: 'Carlsbad Gap', city: 'Carlsbad', country: 'Estados Unidos',
    lat: 33.162614, lng: -117.328878, type: 'street', status: 'desaparecido', source: 'curated',
    description:
      "El gap más famoso del sur de California, presente en Tony Hawk's Pro Skater 2. Desapareció en febrero de 2012.",
  },
  {
    id: 'brooklyn-banks', name: 'Brooklyn Banks', city: 'Nueva York', country: 'Estados Unidos',
    lat: 40.70995, lng: -74.00144, type: 'street', status: 'modificado', source: 'curated',
    description:
      'Las rampas de ladrillo bajo el puente de Brooklyn. Los Big Banks reabrieron en junio de 2025 tras 15 años cerrados.',
  },
  {
    id: 'tompkins', name: 'Tompkins Square Park', city: 'Nueva York', country: 'Estados Unidos',
    lat: 40.726389, lng: -73.981667, type: 'street', status: 'activo', source: 'curated',
    description:
      'El "TF": una explanada de asfalto donde entrenan generaciones de skaters. La comunidad logró salvarla con más de 30.000 firmas.',
  },
  {
    id: 'freedom-plaza', name: 'Freedom Plaza (Pulaski)', city: 'Washington D. C.', country: 'Estados Unidos',
    lat: 38.895833, lng: -77.030722, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'Bordillos de mármol junto a Pennsylvania Avenue. Patinar está prohibido, pero sigue siendo el corazón del skate local.',
  },
  {
    id: 'kona', name: 'Kona Skatepark', city: 'Jacksonville', country: 'Estados Unidos',
    lat: 30.323, lng: -81.565, type: 'skatepark', status: 'activo', source: 'curated',
    description:
      'Abierto en los 70, es el skatepark comercial más antiguo del mundo que sigue en pie.',
  },
  {
    id: 'peace-park', name: 'Peace Park', city: 'Montreal', country: 'Canadá',
    lat: 45.5094, lng: -73.5622, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'Bloques largos de granito en pleno centro. El skate es legal aquí de forma permanente desde 2015.',
  },
  {
    id: 'vancouver-plaza', name: 'Vancouver Skate Plaza', city: 'Vancouver', country: 'Canadá',
    lat: 49.27718, lng: -123.10249, type: 'skatepark', status: 'activo', source: 'curated',
    description:
      'Construida en 2004, fue el primer skatepark con diseño de plaza de street.',
  },
  {
    id: 'stalin-plaza', name: 'Stalin Plaza', city: 'Praga', country: 'Chequia',
    lat: 50.094741, lng: 14.415935, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'El pedestal del antiguo monumento a Stalin, hoy bajo el metrónomo de Letná, con vistas a toda la ciudad.',
  },
  {
    id: 'republique', name: 'Place de la République', city: 'París', country: 'Francia',
    lat: 48.86754, lng: 2.36396, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'Gran plaza peatonal de suelo liso desde 2013, con módulos de skate permanentes desde 2018.',
  },
  {
    id: 'le-dome', name: 'Le Dôme (Palais de Tokyo)', city: 'París', country: 'Francia',
    lat: 48.86408, lng: 2.29713, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'El patio de mármol del museo, punto de encuentro del skate parisino desde finales de los 90.',
  },
  {
    id: 'prado', name: 'Bowl du Prado', city: 'Marsella', country: 'Francia',
    lat: 43.25188, lng: 5.37462, type: 'bowl', status: 'activo', source: 'curated',
    description:
      'Construido en 1991 junto al mar, es uno de los bowls más influyentes de Europa.',
  },
  {
    id: 'landhausplatz', name: 'Landhausplatz', city: 'Innsbruck', country: 'Austria',
    lat: 47.26359, lng: 11.39611, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'El "Landi": una plaza ondulada de hormigón en pleno centro. No se puede patinar en las escaleras del monumento.',
  },
  {
    id: 'stapelbadden', name: 'Stapelbäddsparken', city: 'Malmö', country: 'Suecia',
    lat: 55.613462, lng: 12.983972, type: 'skatepark', status: 'activo', source: 'curated',
    description:
      'Enorme parque de hormigón en un antiguo astillero, levantado por la ciudad y la asociación Bryggeriet.',
  },
  {
    id: 'ndk', name: 'Plaza del NDK', city: 'Sofía', country: 'Bulgaria',
    lat: 42.684722, lng: 23.318889, type: 'plaza', status: 'activo', source: 'curated',
    description:
      'La explanada del Palacio Nacional de Cultura, incluida por Red Bull entre los mejores spots del mundo.',
  },
]
