import type { Coordinates, Spot } from '../src/spots/types'

/** Lo mínimo que se pide a una conexión: producción usa postgres.js y los tests, PGlite. */
export type Query = (text: string, params: (string | number)[]) => Promise<Record<string, unknown>[]>

export interface SpotStore {
  list(): Promise<Spot[]>
  /** Del más cercano al más lejano. El radio va en metros. */
  near(point: Coordinates, radius: number): Promise<Spot[]>
  find(id: string): Promise<Spot | null>
}

// Los obstáculos van como JSON para que no dependa de cómo lea las listas cada conexión.
const SELECT = `select id, name, city, country, lat, lng, type, status, description,
  to_json(obstacles) as obstacles, 'curated' as source,
  (select json_agg(p.id order by p.created_at, p.id) from public.spot_photos p where p.spot_id = spots.id) as photos
  from public.spots`

export function createSpotStore(query: Query): SpotStore {
  // La base de datos ya garantiza tipos, estados y obstáculos válidos.
  const select = async (rest: string, params: (string | number)[]) =>
    (await query(`${SELECT} ${rest}`, params)).map(({ photos, ...spot }) => (photos ? { ...spot, photos } : spot)) as unknown as Spot[]

  return {
    list: () => select('order by id', []),
    near: ({ lat, lng }, radius) => {
      const point = `extensions.st_setsrid(
        extensions.st_makepoint($2::double precision, $1::double precision), 4326)::extensions.geography`
      return select(
        `where extensions.st_dwithin(location, ${point}, $3::double precision)
         order by extensions.st_distance(location, ${point}), id`,
        [lat, lng, radius],
      )
    },
    find: async (id) => (await select('where id = $1', [id]))[0] ?? null,
  }
}
