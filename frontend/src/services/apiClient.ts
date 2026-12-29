import type { ZodType } from 'zod'
import { analysisSchema, updateSchema } from './contract'

const base = () => import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
export const unavailable =
  'Analysis service unavailable. Your text is still here. Retry or continue manually.'
const invalid = 'Unexpected response format. Retry or continue manually.'

export async function post<T>(
  path: string,
  payload: unknown,
  schema: ZodType<T>,
  signal: AbortSignal,
  url = base(),
) {
  if (!url) throw Error(unavailable)
  const timer = AbortSignal.timeout(30000)
  try {
    const res = await fetch(url + path, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([timer, signal]),
    })
    if (!res.ok)
      throw Error(
        res.status >= 500
          ? unavailable
          : 'The service rejected this request. Review your text and retry.',
      )
    const parsed = schema.safeParse(await res.json())
    if (!parsed.success) throw Error(invalid)
    return parsed.data
  } catch (e) {
    if (timer.aborted)
      throw Error('The request timed out. Your text was kept. Please retry.', { cause: e })
    if (e instanceof SyntaxError) throw Error(invalid, { cause: e })
    if (e instanceof TypeError)
      throw Error('Network failure. Check your connection and retry, or continue manually.', {
        cause: e,
      })
    throw e
  }
}
export const analyseRequest = (request: string, signal: AbortSignal) =>
  post('/analyse', { request, consent: true }, analysisSchema, signal)
export const sendReply = (
  analysisId: string,
  reply: string,
  signal: AbortSignal,
  questionId?: string,
) => post('/reply', { analysisId, reply, questionId, consent: true }, updateSchema, signal)
