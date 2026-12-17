# Skate Spots

Mapa web de spots de skate de Barcelona, donde también puedes añadir los tuyos.

## Arrancar

```
npm install
npm run dev
```

Otros comandos: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.

El estado del proyecto y lo que queda por hacer están en `docs/status.md`.
La API está explicada en `docs/api.md`, y las cuentas, en `docs/accounts.md`.

## Datos

- Los spots de Barcelona se leen de la API. Se editan en `src/spots/curated.ts`, que también sirve de
  respaldo si la API falla, y sus fuentes están en `docs/spot-sources.md`.
- Los que añades se guardan solo en tu navegador. Si borras los datos del sitio, se pierden.
- Mapa: Stadia Maps, con datos de © colaboradores de OpenStreetMap. El plan gratuito es solo para uso
  no comercial. En `localhost` no pide clave; al publicar hay que autorizar el dominio en
  "Manage Properties" → "Authentication Configuration" de la cuenta.
