import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import App from '../App'
import { change, useWorkspace } from '../store/workspace'
import { samples } from '../fixtures'
import { copy } from '../components/common'
import { post } from '../services/apiClient'
import { analysisSchema } from '../services/contract'

const get = useWorkspace.getState
const [example] = samples
const api = vi.fn()
beforeEach(() => {
  vi.stubEnv('VITE_API_BASE_URL', 'https://backend.invalid/api/')
  vi.stubGlobal('fetch', api)
  vi.stubGlobal('scrollTo', vi.fn())
})
afterEach(() => {
  cleanup()
  get().clear()
  api.mockReset()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})
function typeRequest() {
  render(<App />)
  const input = screen.getByLabelText('Client request')
  fireEvent.change(input, { target: { value: example.request } })
  return input
}
it('blocks analysis without consent and blocks duplicate and stale submissions', async () => {
  let resolve!: (r: Response) => void
  const delayed = {
    promise: new Promise<Response>((r) => {
      resolve = r
    }),
  }
  api.mockReturnValue(delayed.promise)
  typeRequest()
  expect(screen.getByText('Generate my brief').hasAttribute('disabled')).toBe(true)
  await get().analyse()
  expect(api).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByText('Generate my brief'))
  expect(screen.getByText('Waiting for analysis…')).toBeTruthy()
  await get().analyse()
  expect(api).toHaveBeenCalledOnce()
  cleanup()
  get().load(samples[1])
  resolve(Response.json(example))
  await new Promise((r) => setTimeout(r, 0))
  expect(get().data?.title).toBe(samples[1].title)
})
it('uses typed live responses, separate reply consent and retains edits and the original snapshot', async () => {
  api
    .mockResolvedValueOnce(Response.json(example))
    .mockResolvedValueOnce(Response.json(example.update))
  change({ request: example.request, consent: true })
  await get().analyse()
  expect(api.mock.calls[0][0]).toBe('https://backend.invalid/api/analyse')
  expect(JSON.parse(api.mock.calls[0][1].body)).toEqual({ request: example.request, consent: true })
  const original = get().original
  get().edit({ text: { launch: 'Draft date' } })
  change({ reply: example.reply })
  await get().respond()
  expect(api).toHaveBeenCalledOnce()
  change({ consent: true })
  await get().respond()
  expect(api.mock.calls[1][0]).toBe('https://backend.invalid/api/reply')
  expect(get().edits.text.launch).toBe('Draft date')
  expect(get().original).toBe(original)
  expect(get().previous).toBe(50)
  render(<App />)
  expect(screen.getByText('75%')).toBeTruthy()
  expect(screen.getByText('Draft date')).toBeTruthy()
})
it.each([
  ['invalid JSON', () => new Response('not JSON'), 'Unexpected response'],
  ['wrong structure', () => Response.json({ requirements: [] }), 'Unexpected response'],
  [
    'empty result',
    () => Response.json({ id: 'a', title: 'Empty', nodes: [], edges: [] }),
    'No analysis results',
  ],
  ['server failure', () => new Response(null, { status: 503 }), 'unavailable'],
  [
    'network error',
    () => {
      throw new TypeError()
    },
    'Network failure',
  ],
] as const)('preserves text after %s', async (_, response, message) => {
  api.mockImplementationOnce(response)
  const input = typeRequest()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByText('Generate my brief'))
  expect((await screen.findByRole('alert')).textContent).toContain(message)
  expect((input as HTMLTextAreaElement).value).toBe(example.request)
  expect(get().data).toBeUndefined()
  expect(screen.getByText('Retry analysis')).toBeTruthy()
})
it('reports a timeout distinctly', async () => {
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort())
  api.mockRejectedValueOnce(new Error('aborted'))
  await expect(post('/analyse', {}, analysisSchema, new AbortController().signal)).rejects.toThrow(
    'timed out',
  )
})
it('prevents unconfigured requests from producing samples even on exact text matches', async () => {
  vi.stubEnv('VITE_API_BASE_URL', '')
  change({ request: example.request, consent: true })
  await get().analyse()
  expect(api).not.toHaveBeenCalled()
  expect(get().data).toBeUndefined()
  expect(get().error).toContain('unavailable')
})
it('offers only local editing and examples when the analysis service is disconnected', () => {
  vi.stubEnv('VITE_API_BASE_URL', ' ')
  render(<App />)
  const manual = screen.getByRole('button', { name: 'Edit manually without AI' })
  expect(manual.hasAttribute('disabled')).toBe(true)
  expect(screen.queryByRole('checkbox')).toBeNull()
  expect(screen.queryByText('Generate my brief')).toBeNull()
  const message = 'Write a short brief for a gallery launch.'
  fireEvent.change(screen.getByLabelText('Client request'), { target: { value: message } })
  fireEvent.click(manual)
  expect(screen.getByLabelText('Project title')).toBeTruthy()
  expect(screen.getByText(message)).toBeTruthy()
  expect(get().mode).toBe('manual')
  expect(api).not.toHaveBeenCalled()
})
it('clears consent when the request is replaced', () => {
  const field = typeRequest()
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.change(field, { target: { value: 'A different request' } })
  expect(get().consent).toBe(false)
  expect(screen.getByText('Generate my brief').hasAttribute('disabled')).toBe(true)
})
it('opens a local sample, highlights the selected quotation and keeps live processing off', () => {
  render(<App />)
  fireEvent.click(screen.getByText('Restaurant website'))
  expect(screen.getByText('50%')).toBeTruthy()
  fireEvent.click(screen.getByText('Online table booking'))
  expect(document.querySelector('button.marked')?.textContent).toBe('online table booking')
  fireEvent.click(screen.getByText('Apply sample reply'))
  expect(screen.getByText('75%')).toBeTruthy()
  expect(api).not.toHaveBeenCalled()
})
it('keeps failed reply text and permits further manual edits', async () => {
  api.mockResolvedValueOnce(Response.json(example)).mockRejectedValueOnce(new TypeError())
  change({ request: example.request, consent: true })
  await get().analyse()
  change({ consent: true, reply: 'Retain me' })
  const before = get().data
  await get().respond()
  get().edit({ title: 'Still editable' })
  expect(get().data).toBe(before)
  expect(get().reply).toBe('Retain me')
  expect(get().edits.title).toBe('Still editable')
})
it('reports clipboard access failures', async () => {
  render(<App />)
  vi.stubGlobal('navigator', {
    clipboard: {
      writeText: async () => {
        throw new Error()
      },
    },
  })
  await copy('Example')
  await waitFor(() => expect(screen.getByText(/Could not copy/)).toBeTruthy())
})
it('shows written states for no decisions and complete scope', () => {
  get().manual()
  change({ tab: 'Overview' })
  const { unmount } = render(<App />)
  expect(screen.getByText('Not enough information')).toBeTruthy()
  expect(screen.getByText('No confirmed requirements.')).toBeTruthy()
  expect(screen.getByText('No missing decisions.')).toBeTruthy()
  unmount()
  change({
    data: {
      id: 'i',
      title: 'T',
      nodes: [{ type: 'decision', id: 'd', status: 'confirmed', title: 'Yes' }],
      edges: [],
    },
  })
  render(<App />)
  expect(screen.getByText('All applicable decisions confirmed')).toBeTruthy()
})
