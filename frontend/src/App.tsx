import { lazy, Suspense, useMemo, useEffect, useState, useCallback } from 'react'
import {
  BookOpen,
  ChevronDown,
  Copy,
  FilePenLine,
  GitFork,
  House,
  ArrowRight,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutGrid,
  ListChecks,
  MessageCircleQuestion,
  Plus,
  Trash2,
} from 'lucide-react'
import { Modal, Toast, copy } from './components/common'
import { Landing, SiteHeader, goTo, NotFound } from './components/Landing'
import './styles/home.css'
import { RequestForm, SampleOptions } from './components/RequestForm'
import { useWorkspace, tabs, change } from './store/workspace'
import { samples, type Sample } from './fixtures'
import { documentFor, exportBrief } from './features/document'
import { useReview } from './features/evidence'
import { Evidence } from './components/Evidence'
import { Requirements, Readiness } from './components/Requirements'
import { Editor, Checklist } from './components/Editor'
import { Questions } from './components/Questions'
import { rank } from './algorithms/questionRanking'
const Graph = lazy(() => import('./components/Graph'))
const icons = [LayoutGrid, ListChecks, GitFork, MessageCircleQuestion, FilePenLine]

type StartMode = 'analyse' | 'manual'
type Destination = 'new' | 'clear' | StartMode | Sample

function focusPage() {
  requestAnimationFrame(() => {
    window.scrollTo(0, 0)
    document
      .querySelector<HTMLElement>('.resume-panel button, main h1')
      ?.focus({ preventScroll: true })
  })
}

export default function App() {
  const data = useReview()
  const {
    request,
    load,
    busy,
    analyse,
    manual,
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
  const [modal, setModal] = useState<'samples' | Destination>()
  const [showSource, setShowSource] = useState(false)
  const [compact, setCompact] = useState(false)
  const home = !data
  const notFound = !['/', '/index.html'].includes(window.location.pathname)
  useEffect(() => {
    document.title = notFound
      ? 'Page not found | BriefReady'
      : home
        ? 'BriefReady — Turn client messages into clear project briefs'
        : tab + ' | BriefReady'
    if (!home && location.hash)
      window.history.replaceState(window.history.state, '', location.pathname + location.search)
  }, [home, tab, notFound])
  // Keep one brief and one request form, in memory only. Switching views never sends text.
  const [otherView, setOtherView] = useState<ReturnType<typeof useWorkspace.getState>>()
  const paused = !data && otherView?.data ? otherView : undefined
  const pausedTitle = (paused?.edits.title ?? paused?.data?.title) || 'Untitled brief'
  const brand = (
    <>
      <img src="/logo.svg" alt="" />
      <span>BriefReady</span>
    </>
  )
  const doc = useMemo(
    () => (data ? documentFor(data, edits, manualIds) : null),
    [data, edits, manualIds],
  )
  const ranked = useMemo(() => (data ? rank(data) : []), [data])
  const dirty = !!request || !!data || !!paused
  const unsaved =
    history.length > 0 ||
    !!reply ||
    answers.size > 0 ||
    Object.values(edits).some((v) => typeof v === 'string' || (v && Object.keys(v).length > 0))
  useEffect(() => {
    const desktop = window.matchMedia?.('(min-width: 941px)')
    if (!desktop) return
    const restoreReview = () => {
      if (desktop.matches) setShowSource(false)
    }
    desktop.addEventListener('change', restoreReview)
    return () => desktop.removeEventListener('change', restoreReview)
  }, [])
  useEffect(() => {
    const review = document.querySelector('.split')
    if (review && review.getBoundingClientRect().top < 0)
      review.scrollIntoView?.({ block: 'start' })
  }, [tab, showSource])
  useEffect(() => {
    if (!dirty) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function switchView() {
    const current = useWorkspace.getState()
    if (current.busy) return
    // Do not transfer consent between a fresh request and a follow-up.
    setOtherView({ ...current, consent: false })
    if (otherView) change(otherView, true)
    else clear()
    focusPage()
  }
  const replace = useCallback(
    async (next: Destination) => {
      setModal(undefined)
      if (next === 'analyse') {
        await analyse()
        // A failed analysis leaves both the typed request and the paused brief intact.
        if (!useWorkspace.getState().data) return
      } else if (next === 'manual') manual()
      else if (typeof next === 'string') clear()
      else load(next)
      setShowSource(false)
      setOtherView((v) => (v === otherView ? undefined : v))
      if (next === 'new') requestAnimationFrame(() => goTo('start'))
      else focusPage()
    },
    [analyse, clear, load, manual, otherView],
  )
  const start = (mode: StartMode) => (paused ? setModal(mode) : void replace(mode))
  const choose = useCallback(
    (sample: Sample) => (dirty ? setModal(sample) : void replace(sample)),
    [dirty, replace],
  )
  const replacing = modal === 'analyse' || modal === 'manual'
  if (notFound) return <NotFound />
  return (
    <>
      {home ? (
        <SiteHeader
          dirty={dirty}
          onClear={() => setModal('clear')}
          onNew={() => (dirty ? setModal('new') : goTo('start'))}
          onSamples={() => setModal('samples')}
          onSandbox={() => choose(samples[0])}
        />
      ) : (
        <header className="brief-header">
          <div className="bar">
            <button
              type="button"
              className="brand"
              disabled={busy}
              onClick={switchView}
              aria-label="BriefReady home"
              title="Back to home"
            >
              {brand}
            </button>
            <div className="current">Project workspace</div>
            <div className="header-actions">
              {data && (
                <button
                  type="button"
                  className="back-home quiet"
                  disabled={busy}
                  onClick={switchView}
                  title={
                    busy
                      ? 'Please wait for the review to finish'
                      : 'Return home and keep this brief in this tab'
                  }
                >
                  <House aria-hidden="true" />
                  <span>Home</span>
                </button>
              )}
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
                className="quiet"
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
      )}
      {doc && data ? (
        <main className="workspace" key={original?.id}>
          <div className="row justify-between work-title">
            <div className="row">
              <h1 tabIndex={-1} title={doc.title}>
                {doc.title.trim() || 'Untitled brief'}
              </h1>
              <span className="badge accent">
                {mode === 'sample'
                  ? 'Sample mode'
                  : mode === 'live'
                    ? 'AI draft · Review required'
                    : 'Manual draft'}
              </span>
            </div>
            <span className="muted small">{unsaved ? 'Unsaved changes · ' : ''}This tab only</span>
          </div>
          <div
            className={
              'split' +
              (compact ? ' compact' : '') +
              (showSource ? ' source-open' : '') +
              (tab === 'Overview' ? ' overview' : '')
            }
          >
            <nav className="desk-nav" aria-label="Review">
              <button
                className="source-toggle"
                aria-expanded={showSource}
                aria-current={showSource ? 'page' : undefined}
                onClick={() => setShowSource(!showSource)}
              >
                <MessageSquareText />
                Request
              </button>
              {tabs.map((t, i) => {
                const Icon = icons[i]
                return (
                  <button
                    key={t}
                    title={t}
                    aria-label={t}
                    aria-current={!showSource && tab === t ? 'page' : undefined}
                    onClick={() => {
                      setShowSource(false)
                      change({ tab: t })
                      const split = document.querySelector('.split')
                      if (split && split.getBoundingClientRect().top < 0)
                        split.scrollIntoView({ block: 'start' })
                    }}
                  >
                    <Icon />
                    <span>{t}</span>
                  </button>
                )
              })}
              <button
                className="nav-size"
                aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
                title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
                onClick={() => setCompact(!compact)}
              >
                {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
              </button>
            </nav>
            <Evidence onJump={() => setShowSource(false)} />
            <div className="review">
              <div className="stack review-body" key={tab}>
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
        <Landing paused={!!paused} choose={choose}>
          <RequestForm choose={choose} start={start}>
            {paused && (
              <section className="resume-panel" aria-label="Current brief">
                <div className="resume-info">
                  <FilePenLine aria-hidden="true" />
                  <div className="min-w-0">
                    <h2 className="truncate">{pausedTitle}</h2>
                    <p>Kept in this tab until you refresh or replace it.</p>
                  </div>
                </div>
                <button type="button" disabled={busy} onClick={switchView}>
                  Resume brief <ArrowRight aria-hidden="true" />
                </button>
              </section>
            )}
          </RequestForm>
        </Landing>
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
              replacing
                ? 'Replace current brief?'
                : modal === 'clear'
                  ? 'Clear workspace?'
                  : modal === 'new'
                    ? 'Start a new brief?'
                    : 'Open sample instead?'
            }
            close={() => setModal(undefined)}
          >
            <p>
              {replacing ? (
                <>
                  This will replace <strong>{pausedTitle}</strong> and its edits
                  {modal === 'analyse' ? ' after a successful analysis' : ''}. Cancel and resume the
                  brief to copy it first.
                </>
              ) : (
                <>
                  The current request and any draft, replies and edits will be lost. Copy your brief
                  first if you need a record.
                </>
              )}
            </p>
            <div className="row justify-end mt-6">
              <button onClick={() => setModal(undefined)}>Cancel</button>
              <button className="primary" onClick={() => replace(modal)}>
                {modal === 'analyse'
                  ? 'Analyse and replace'
                  : modal === 'manual'
                    ? 'Start manual brief'
                    : modal === 'clear'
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
