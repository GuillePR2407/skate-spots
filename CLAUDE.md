# skate-spots

Aplicacion multiplataforma: movil (iOS/Android), web y escritorio.

## Estado del stack
Pendiente de decidir. Cuando se elija, rellenar esta seccion (framework, gestor de paquetes, comandos).

- Instalar dependencias: `TODO`
- Ejecutar en desarrollo: `TODO`
- Tests: `TODO`
- Lint / tipos: `TODO`
- Build: `TODO`

## Flujo de trabajo
1. Cambios pequenos (menos de 30 min, 3 archivos o menos): pedirlo directamente; usar TDD y revision de superpowers.
2. Cambios medianos o grandes: `/spartan` para elegir flujo (spec -> plan -> build -> PR).
3. Nunca saltarse los tests ni las puertas de calidad para ir mas rapido.
4. Un cambio = una rama = un PR pequeno. Mensajes de commit estilo Conventional Commits.

## Reglas
- No hacer commit de secretos (.env, claves, certificados, keystores). Usar `.env.example` con valores falsos.
- No hacer `git push --force` ni push directo a `main`.
- Antes de dar algo por terminado: ejecutar tests, lint y comprobacion de tipos, y decir lo que se ejecuto.
- Compartir logica entre plataformas; el codigo especifico de plataforma va aislado y con nombre claro.
- Preguntar antes de anadir dependencias grandes.

## Plataformas
- Windows: se puede desarrollar web, Android y escritorio Windows.
- iOS y macOS: la compilacion requiere un Mac (o CI en macOS). Usar GitHub Actions con runner macOS.
