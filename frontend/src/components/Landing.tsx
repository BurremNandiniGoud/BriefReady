import { useEffect, useState, type ReactNode, type MouseEvent } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, Menu, Plus, Trash2, X, FileQuestion, ArrowUp } from 'lucide-react'
import { Modal } from './common'
import type { Sample } from '../fixtures'
import { Comparison, ReplyDemo } from './Showcase'
import { Proof, Stroke } from './Proof'

const links = [
  ['features', 'Product'],
  ['how-it-works', 'How it works'],
  ['faq', 'FAQ'],
]
const questions = [
  [
    'Can I try BriefReady without signing up?',
    'Yes. Open a sample to explore a complete project, or paste a message and edit a brief manually. Neither option requires an account or sends your message to an AI service.',
  ],
  [
    'What happens to my client’s message?',
    'Your draft lives in this browser tab. If you consent and choose Generate my brief, the configured backend sends your text to Gemini for processing. Remove personal and confidential details first. You can work locally with the manual editor at any time.',
  ],
  [
    'How does the readiness score work?',
    'It’s the share of applicable decisions you’ve confirmed. In the restaurant sample, confirming four of eight decisions gives 50%. The client reply confirms two more, bringing it to 75%. Ticking off tasks and changing wording don’t affect the score.',
  ],
  [
    'Can I change the suggested requirements?',
    'Yes. Select a requirement to check its source and edit the wording. Record a client answer under Questions to resolve the related decision. The brief editor lets you rename sections, add items, reorder them, and undo changes.',
  ],
  [
    'How do I save or share a brief?',
    'Copy the brief, or use the editor to download a Markdown or plain text file. Empty sections stay out of the export. Save a copy before refreshing or closing the tab, as BriefReady doesn’t keep an account history.',
  ],
]
export function goTo(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  const focus = id === 'start' ? document.getElementById('client') : target
  focus?.focus({ preventScroll: true })
  const destination = id==='start' && innerWidth<=900 ? focus?.closest('form')??target : target
  destination.scrollIntoView?.({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  window.history.replaceState(
    window.history.state,
    '',
    location.pathname + location.search + (id === 'top' ? '' : '#' + id),
  )
}
function jump(e: MouseEvent<HTMLAnchorElement>) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  goTo(e.currentTarget.hash.slice(1))
}
function Brand({ caption = false }: { caption?: boolean }) {
  return (
    <a href="#top" onClick={jump} className="brand" aria-label="BriefReady">
      <img width="37" height="37" src={caption ? '/logo.svg#header' : '/logo.svg'} alt="" />
      <span>
        BriefReady
        {caption && <small>Team Sigma // CodePulse Hackathon</small>}
      </span>
    </a>
  )
}

type HeaderProps = {
  dirty: boolean
  onNew: () => void
  onClear: () => void
  onSamples: () => void
  onSandbox: () => void
}
export function SiteHeader({ dirty, onNew, onClear, onSamples, onSandbox }: HeaderProps) {
  const [menu, setMenu] = useState(false)
  const [active, setActive] = useState('')
  useEffect(() => {
    const update = () => {
      const atBottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 1
      const sections = links.filter(([id]) => {
        const el = document.getElementById(id)
        if (!el) return false
        const { top, bottom } = el.getBoundingClientRect()
        if (atBottom) return id === 'faq' && top < innerHeight
        return top <= innerHeight * 0.35 && bottom > innerHeight * 0.35
      })
      setActive(sections[0]?.[0] ?? '')
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  const nav = links.map(([id, title]) => (
    <a
      key={id}
      href={'#' + id}
      aria-current={active === id ? 'location' : undefined}
      onClick={(e) => {
        if (!menu) return jump(e)
        e.preventDefault()
        setMenu(false)
        requestAnimationFrame(() => goTo(id))
      }}
    >
      {title}
    </a>
  ))
  return (
    <header className="site-header">
      <div className="wrap site-bar">
        {/* Keep New brief first in the keyboard sequence. */}
        <div className="site-actions">
          <button className="new-brief" onClick={onNew}>
            New brief <ArrowUpRight />
          </button>
          <button className="open-sandbox" onClick={onSandbox}>
            Open Sandbox <ArrowUpRight />
          </button>
          {dirty && (
            <button
              className="quiet clear-workspace"
              title="Clear workspace"
              aria-label="Clear workspace"
              onClick={onClear}
            >
              <Trash2 />
            </button>
          )}
        </div>
        <Brand caption />
        <nav aria-label="Main">
          {nav}
          <button className="quiet sample-picker" aria-haspopup="dialog" onClick={onSamples}>
            Sample request <ChevronDown size={15} />
          </button>
        </nav>
        <button
          className="quiet site-toggle"
          aria-label="Open navigation"
          aria-expanded={menu}
          onClick={() => setMenu(true)}
        >
          <Menu size={22} />
        </button>
      </div>
      {menu && (
        <Modal title="Navigation" className="drawer" close={() => setMenu(false)}>
          <nav aria-label="Mobile">{nav}</nav>
          <button
            className="open-sandbox"
            onClick={() => {
              setMenu(false)
              onSandbox()
            }}
          >
            Open Sandbox <ArrowUpRight />
          </button>
          <button
            onClick={() => {
              setMenu(false)
              onSamples()
            }}
          >
            Sample request <ArrowUpRight />
          </button>
          {dirty && (
            <button
              className="quiet"
              onClick={() => {
                setMenu(false)
                onClear()
              }}
            >
              <Trash2 /> Clear workspace
            </button>
          )}
        </Modal>
      )}
    </header>
  )
}

function FAQ() {
  const [opened, open] = useState(-1)
  return (
    <div className="faq" id="faq" tabIndex={-1}>
      <h2 className="display">
        Frequently asked
        <br /> questions
      </h2>
      <div>
        {questions.map(([question, answer], i) => (
          <div key={question} className="faq-item">
            <h3>
              <button
                aria-expanded={i === opened}
                aria-controls={'answer-' + i}
                onClick={() => open(i === opened ? -1 : i)}
              >
                {question}
                {opened === i ? <X /> : <Plus />}
              </button>
            </h3>
            <div id={'answer-' + i} className="faq-answer" aria-hidden={opened !== i}>
              <div>
                <p>{answer}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}


export function Landing({children,paused,choose}:{children:ReactNode;paused:boolean;choose:(s:Sample)=>void}){
  useEffect(()=>{
    if(location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView?.()
  },[])
  return <>
    <main className={paused?"landing has-draft":"landing"} id="top" tabIndex={-1}>
      {paused && children}
      <Proof/>
      <Comparison/>
      {!paused && children}
      <ReplyDemo choose={choose}/>
      <section className="closing">
        <div className="wrap">
          <div>
            <h2 className="display">Start with <span>clarity.<Stroke/></span></h2>
            <p>Turn your next client message into a brief you can review, edit and build from.</p>
          </div>
          <a href="#start" onClick={jump} className="cta trace">Create my brief <ArrowRight/></a>
        </div>
      </section>
    </main>
    <footer>
      <div className="wrap">
        <FAQ/>
        <div className="footer-base">
          <Brand/>
          <span>Team Sigma · CodePulse</span>
          <nav aria-label="Footer">
            {links.slice(0,2).map(([id,title])=><a key={id} href={'#'+id} onClick={jump}>{title}</a>)}
            <a href="https://github.com/BurremNandiniGoud/BriefReady">GitHub <ArrowUpRight size={16}/></a>
            <a href="#top" onClick={jump}>Back to top <ArrowUp size={16}/></a>
          </nav>
        </div>
      </div>
    </footer>
  </>
}

export function NotFound() {
  return (
    <main className="not-found">
      <FileQuestion size={50} />
      <h1>Page not found</h1>
      <p>This page isn’t available. Start a new brief or try a sample project.</p>
      <a href="/" className="cta primary">
        Back to BriefReady <ArrowRight />
      </a>
    </main>
  )
}
