// Adaptador de Verify v2. Las credenciales sólo existen en el servidor.
import { slowDown, unavailable } from './common.mjs'

export function twilioProvider(env, transport = fetch) {
  const { TWILIO_VERIFY_SERVICE_SID: service, TWILIO_API_KEY_SID: key, TWILIO_API_KEY_SECRET: secret } = env
  if (!/^VA[a-fA-F0-9]{32}$/.test(service) || !/^SK[a-fA-F0-9]{32}$/.test(key) || !secret || secret.length < 16)
    throw new Error('Falta la configuración de Twilio Verify.')
  const base = 'https://verify.twilio.com/v2/Services/' + service + '/'
  const authorization = 'Basic ' + Buffer.from(key + ':' + secret).toString('base64')
  async function request(path, fields) {
    const response = await transport(base + path, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(9000),
      headers: { authorization, 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields),
    })
    if (!response.ok) {
      await response.body?.cancel()
      if (response.status === 429) throw slowDown()
      if (path === 'VerificationCheck' && [400,404].includes(response.status)) return null
      throw unavailable()
    }
    const data = await response.json()
    if (data.service_sid !== service || data.channel !== 'sms' || !/^VE[a-fA-F0-9]{32}$/.test(data.sid))
      throw unavailable()
    return data
  }
  return {
    async send(phone) {
      const verification = await request('Verifications', { To: phone, Channel: 'sms' })
      if (verification.status !== 'pending' || verification.to !== phone) throw unavailable()
      return verification.sid
    },
    async verify(sid, code, phone) {
      const result = await request('VerificationCheck', { VerificationSid: sid, Code: code })
      return result?.status === 'approved' && result.sid === sid && result.to === phone
    },
  }
}
