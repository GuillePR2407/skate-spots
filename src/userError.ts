/** Un fallo cuyo mensaje está escrito para quien usa la aplicación, y se puede mostrar tal cual. */
export class UserError extends Error {}

export const messageFor = (error: unknown, fallback: string) => (error instanceof UserError ? error.message : fallback)
