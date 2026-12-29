import { lazy, Suspense, useMemo, useEffect, useState } from 'react'
import {
  BookOpen,
  ChevronDown,
  Copy,
  FilePenLine,
  GitFork,
  LayoutGrid,
  ListChecks,
  MessageCircleQuestion,
  Plus,
  Trash2,
} from 'lucide-react'
import { Modal, Toast, copy } from './components/common'
import { RequestForm, SampleOptions } from './components/RequestForm'
import { useWorkspace, tabs, change } from './store/workspace'
import type { Sample } from './fixtures'
import { documentFor, exportBrief } from './features/document'
import { Evidence } from './components/Evidence'
import { Requirements, Readiness } from './components/Requirements'
import { Editor, Checklist } from './components/Editor'
import { Questions } from './components/Questions'
import { rank } from './algorithms/questionRanking'
const Graph = lazy(() => import('./components/Graph'))
const icons = [LayoutGrid, ListChecks, GitFork, MessageCircleQuestion, FilePenLine]

export default function App() {
  const {
    data,
    request,
    load,
    clear,
    edits,
    manualIds,
    tab,
    mode,
    history,
    original,
    reply,
    answers,
  } = useWorkspace()
  const [modal, setModal] = useState<'samples' | 'new' | 'clear' | Sample>()
  const doc = useMemo(
    () => (data ? documentFor(data, edits, manualIds) : null),
    [data, edits, manualIds],
  )
  const ranked = useMemo(() => (data ? rank(data) : []), [data])
  const dirty = !!request || !!data
  const unsaved =
    history.length > 0 ||
    !!reply ||
    answers.size > 0 ||
    Object.values(edits).some((v) => typeof v === 'string' || (v && Object.keys(v).length > 0))
  useEffect(() => {
    const review = document.querySelector('.review')
    if (review && review.getBoundingClientRect().top < 0)
      review.scrollIntoView?.({ block: 'start' })
  }, [tab])
  useEffect(() => {
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function replace(next: 'clear' | 'new' | Sample) {
    setModal(undefined)
    if (typeof next === 'string') clear()
    else load(next)
    window.scrollTo(0, 0)
    if (next === 'new') requestAnimationFrame(() => document.getElementById('client')?.focus())
  }
  const choose = (sample: Sample) => (dirty ? setModal(sample) : replace(sample))
  return (
    <>
      <header>
        <div className="bar">
          <div className="brand">
            <img src="/logo.svg" alt="" />
            BriefReady
          </div>
          <div className="current">
            <span className="truncate">{doc?.title || 'Untitled brief'}</span>
          </div>
          <div className="header-actions">
            <button
              title="New brief"
              aria-label="New brief"
              className="quiet"
              onClick={() => (dirty ? setModal('new') : replace('new'))}
            >
              <Plus />
              <span>New brief</span>
            </button>
            <button
              title="Sample request"
              aria-label="Sample request"
              onClick={() => setModal('samples')}
            >
              <BookOpen />
              <span>Sample request</span>
              <span className="optional">
                <ChevronDown size={14} />
              </span>
            </button>
            <span className="divider" />
            <button
              title="Clear workspace"
              aria-label="Clear workspace"
              className="quiet"
              disabled={!dirty}
              onClick={() => setModal('clear')}
            >
              <Trash2 />
            </button>
            <button
              title="Copy brief"
              aria-label="Copy brief"
              className={doc ? 'primary' : ''}
              disabled={!doc}
              onClick={() => doc && copy(exportBrief(doc))}
            >
              <Copy />
              <span>Copy brief</span>
            </button>
          </div>
        </div>
      </header>
      {doc && data ? (
        <main className="workspace" key={original?.id}>
          <div className="row justify-between mb-5">
            <div className="row">
              <h1>{doc.title || 'Untitled brief'}</h1>
              <span className="badge violet">
                {mode === 'sample'
                  ? 'Sample mode'
                  : mode === 'live'
                    ? 'Analysis received'
                    : 'Manual draft'}
              </span>
            </div>
            <span className="muted small">{unsaved ? 'Unsaved changes · ' : ''}This tab only</span>
          </div>
          <div className="split">
            <Evidence />
            <div className="review">
              <nav aria-label="Review">
                {tabs.map((t, i) => {
                  const Icon = icons[i]
                  return (
                    <button
                      key={t}
                      aria-current={tab === t ? 'page' : undefined}
                      onClick={() => change({ tab: t })}
                    >
                      <Icon />
                      {t}
                    </button>
                  )
                })}
              </nav>
              <div className="stack">
                {tab === 'Overview' && (
                  <>
                    <Readiness />
                    <Requirements />
                    <Checklist block={doc.blocks.find((b) => b.id === 'deliverables')!} />
                    <Questions ranked={ranked} compact />
                  </>
                )}
                {tab === 'Requirements' && <Requirements />}
                {tab === 'Questions' && <Questions ranked={ranked} />}
                {tab === 'Brief editor' && <Editor doc={doc} />}
                {tab === 'Dependency graph' && (
                  <Suspense fallback={<div className="skeleton">Loading graph…</div>}>
                    <Graph />
                  </Suspense>
                )}
              </div>
            </div>
          </div>
        </main>
      ) : (
        <RequestForm choose={choose} />
      )}
      {modal === 'samples' ? (
        <Modal title="Try a sample request" close={() => setModal(undefined)}>
          <p className="mb-4">Explore prewritten examples locally. No AI processing.</p>
          <SampleOptions choose={choose} />
        </Modal>
      ) : (
        modal && (
          <Modal
            title={
              modal === 'clear'
                ? 'Clear workspace?'
                : modal === 'new'
                  ? 'Start a new brief?'
                  : 'Open sample instead?'
            }
            close={() => setModal(undefined)}
          >
            <p>
              The current message, replies and edits will be lost. Copy your brief first if you need
              a record.
            </p>
            <div className="row justify-end mt-6">
              <button onClick={() => setModal(undefined)}>Cancel</button>
              <button className="primary" onClick={() => replace(modal)}>
                {modal === 'clear'
                  ? 'Clear workspace'
                  : modal === 'new'
                    ? 'Start new brief'
                    : 'Open sample'}
              </button>
            </div>
          </Modal>
        )
      )}
      <Toast />
    </>
  )
}
