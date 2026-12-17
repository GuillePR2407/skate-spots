import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

// jsdom no implementa las animaciones.
Element.prototype.animate ??= () => ({}) as Animation

// jsdom no implementa matchMedia; por defecto, sistema en modo claro.
window.matchMedia ??= () => Object.assign(new EventTarget(), { matches: false }) as unknown as MediaQueryList
