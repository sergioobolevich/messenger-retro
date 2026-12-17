import { createHash, randomBytes } from 'node:crypto'

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export const badRequest = () => new ApiError(400, 'Revisá los datos enviados.')
export const rejected = () => new ApiError(401, 'Volvé a iniciar sesión.')
export const slowDown = () => new ApiError(429, 'Esperá antes de volver a intentarlo.')
export const unavailable = () => new ApiError(503, 'Servicio no disponible. Intentá más tarde.')
export const random = () => randomBytes(32).toString('hex')
export const digest = value => createHash('sha256').update(value).digest('hex')
