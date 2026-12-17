import type { Spot } from '../src/spots/types.ts'

const text = (value: string) => `'${value.replaceAll("'", "''")}'`
const list = (values: readonly string[]) => `array[${values.map(text).join(', ')}]::text[]`

/** SQL que deja los spots propios igual que en el código, sin tocar los propuestos por la gente. Se puede ejecutar las veces que haga falta. */
export function buildSeed(spots: readonly Spot[]): string {
  const rows = spots.map(
    (s) =>
      `  (${[text(s.id), text(s.name), text(s.city), text(s.country), s.lat, s.lng, text(s.type), text(s.status), text(s.description), list(s.obstacles)].join(', ')})`,
  )
  const columns = ['name', 'city', 'country', 'lat', 'lng', 'type', 'status', 'description', 'obstacles']
  return `-- Generado con "npm run db:seed" a partir de src/spots/curated.ts. No editar a mano.
begin;
insert into public.spots (id, ${columns.join(', ')}) values
${rows.join(',\n')}
on conflict (id) do update set
${columns.map((c) => `  ${c} = excluded.${c}`).join(',\n')},
  updated_at = now();
delete from public.spots where origin = 'curated' and id <> all (${list(spots.map((s) => s.id))});
commit;
`
}
