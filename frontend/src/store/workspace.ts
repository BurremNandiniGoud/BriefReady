import { create } from 'zustand'
import { analyseRequest, sendReply } from '../services/apiClient'
import {
  unique,
  type AnalysisResult,
  type ClientReplyUpdate,
  type ChangeRecord,
  type ClarificationQuestion,
} from '../services/contract'
import { applyUpdate } from '../features/updates'
import { blank, type Edits } from '../features/document'
import { readiness } from '../algorithms/readinessScore'
import type { Sample } from '../fixtures'

export const tabs = [
  'Overview',
  'Requirements',
  'Dependency graph',
  'Questions',
  'Brief editor',
] as const
export type Tab = (typeof tabs)[number]
type State = {
  request: string
  consent: boolean
  busy: boolean
  error: string
  reply: string
  mode: 'manual' | 'sample' | 'live'
  sample?: Sample
  sampleApplied: boolean
  original?: AnalysisResult
  data?: AnalysisResult
  selected?: string
  tab: Tab
  messages: Map<string, string>
  history: ChangeRecord[]
  summary?: ChangeRecord[]
  previous?: number | null
  edits: Edits
  past: Edits[]
  future: Edits[]
  manualIds: string[]
  answers: Map<string, string>
}
type Actions = {
  clear: () => void
  load: (sample: Sample) => void
  analyse: () => Promise<void>
  manual: () => void
  respond: (question?: ClarificationQuestion) => Promise<void>
  demoReply: () => void
  record: (question: ClarificationQuestion) => void
  select: (selected?: string, tab?: Tab) => void
  edit: (patch: Partial<Edits>) => void
  undo: () => void
  redo: () => void
  resetEdits: () => void
}
const initial = (): State => ({
  request: '',
  consent: false,
  busy: false,
  error: '',
  reply: '',
  mode: 'manual',
  sampleApplied: false,
  sample: undefined,
  original: undefined,
  data: undefined,
  selected: undefined,
  tab: 'Overview',
  messages: new Map(),
  history: [],
  summary: undefined,
  previous: undefined,
  edits: blank(),
  past: [],
  future: [],
  manualIds: [],
  answers: new Map(),
})
function start(request: string, original: AnalysisResult, mode: State['mode']): State {
  return {
    ...initial(),
    request,
    original,
    data: { ...original, nodes: unique(original.nodes) },
    mode,
    messages: new Map([['request', request]]),
  }
}
export const useWorkspace = create<State & Actions>()((set, get) => {
  let running: AbortController | undefined
  function cancel() {
    running?.abort()
    running = undefined
  }
  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (get().busy || !get().consent) return
    const controller = new AbortController()
    running = controller
    set({ busy: true, error: '' })
    try {
      await work(controller.signal)
    } catch (e) {
      if (!controller.signal.aborted)
        set({ error: e instanceof Error ? e.message : 'Service unavailable. Please retry.' })
    } finally {
      if (controller === running) {
        running = undefined
        set({ busy: false })
      }
    }
  }
  function update(delta: ClientReplyUpdate, message: string, manual = false, questionId?: string) {
    const state = get(),
      data = state.data!
    const result = applyUpdate(data, delta)
    const messages = new Map(state.messages)
    messages.set(delta.messageId, message)
    const changed = new Set(delta.upserts.map((n) => n.id))
    const manualIds = state.manualIds.filter((id) => !changed.has(id))
    const answers = new Map(state.answers)
    if (questionId) answers.delete(questionId)
    set({
      data: result.data,
      previous: readiness(data.nodes).score,
      messages,
      history: [...result.changes, ...state.history],
      summary: result.changes,
      manualIds: manual ? [...manualIds, ...changed] : manualIds,
      answers,
      reply: questionId || state.mode === 'sample' ? state.reply : '',
      error: '',
    })
  }
  return {
    ...initial(),
    clear() {
      cancel()
      set(initial())
    },
    load(sample) {
      cancel()
      const { id, title, nodes, edges, request } = sample
      set({ ...start(request, { id, title, nodes, edges }, 'sample'), sample })
    },
    manual() {
      cancel()
      set({
        ...start(
          get().request,
          { id: 'manual', title: 'Untitled brief', nodes: [], edges: [] },
          'manual',
        ),
        tab: 'Brief editor',
      })
    },
    async analyse() {
      const request = get().request
      if (!request.trim() || get().data) return
      await run(async (signal) => {
        const data = await analyseRequest(request, signal)
        if (!data.nodes.length)
          throw Error('No analysis results. Add more detail, retry or edit manually.')
        if (!signal.aborted) set(start(request, data, 'live'))
      })
    },
    async respond(q) {
      const { mode, data, reply, answers } = get()
      const message = q ? answers.get(q.id) : reply
      if (mode !== 'live' || !data || !message?.trim()) return
      await run(async (signal) => {
        const delta = await sendReply(data.id, message, signal, q?.id)
        if (!signal.aborted) update(delta, message, false, q?.id)
      })
    },
    demoReply() {
      const { sample, sampleApplied } = get()
      if (!sample || sampleApplied) return
      update(sample.update, sample.reply)
      set({ sampleApplied: true })
    },
    record(q) {
      const { answers, data } = get(),
        answer = answers.get(q.id)?.trim()
      const d = data?.nodes.find((n) => n.id === q.decisionId)
      if (!answer || d?.type !== 'decision' || get().busy) return
      const messageId = 'manual-' + crypto.randomUUID()
      const sources = [{ messageId, quote: answer, label: 'Manually recorded answer' }]
      update(
        {
          messageId,
          reason: 'Manually marked resolved by reviewer',
          upserts: [
            { ...d, title: d.title + ' — ' + answer, status: 'confirmed', sources },
            { ...q, resolved: true, answer, sources },
          ],
        },
        answer,
        true,
        q.id,
      )
    },
    select(selected, tab) {
      set({ selected, tab: tab ?? get().tab })
      if (selected && (tab === 'Questions' || tab === 'Requirements')) {
        const id = (tab === 'Questions' ? 'question-' : 'item-') + selected
        requestAnimationFrame(() =>
          document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' }),
        )
      }
    },
    edit(patch) {
      set((s) => ({
        edits: { ...s.edits, ...patch },
        past: [...s.past.slice(-99), s.edits],
        future: [],
      }))
    },
    undo() {
      const { past, edits, future } = get()
      if (past.length)
        set({ edits: past.at(-1), past: past.slice(0, -1), future: [edits, ...future] })
    },
    redo() {
      const { past, edits, future } = get()
      if (future.length) set({ edits: future[0], past: [...past, edits], future: future.slice(1) })
    },
    resetEdits() {
      get().edit(blankWithTitle())
    },
  }
})
function blankWithTitle() {
  return { ...blank(), title: undefined }
}
export const change = useWorkspace.setState
