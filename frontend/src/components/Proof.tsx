import { Fragment, memo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  FileCheck2,
  MessageSquareText,
  Plus,
  ScanText,
  CircleHelp,
} from 'lucide-react'
import { useAnnotation } from './landingMotion'

const findings = [
  {
    title: 'One-page restaurant website',
    quote: 'one-page restaurant website',
    note: 'The client asks for a single page. A separate menu page would need approval.',
  },
  {
    title: 'Online table booking',
    quote: 'online table booking',
    note: 'Booking method is undefined—could be a request form or live table availability.',
  },
  {
    title: 'Client supplies photos by 10 January',
    quote: "I'll send the photos by 10 January.",
    note: '10 January is the photo deadline. The launch date remains unspecified.',
  },
  {
    title: 'Who confirms each booking?',
    quote: 'online table booking',
    note: 'The client hasn’t said whether staff or the website will confirm reservations.',
  },
  {
    title: 'What is the exact launch date?',
    quote: 'Please launch ASAP.',
    note: 'ASAP signals urgency. Ask the client to agree on a launch date.',
  },
  {
    title: 'Who provides the website text?',
    quote: '',
    note: 'No supporting statement found in the request.',
  },
]
const groups = [
  { name: 'Confirmed', icon: Check, rows: [0, 1, 2] },
  { name: 'Unclear', icon: CircleHelp, rows: [3, 4] },
  { name: 'Missing', icon: Plus, rows: [5] },
]
export function Stroke() {
  return (
    <svg aria-hidden="true" className="stroke" viewBox="0 0 422 30" preserveAspectRatio="none">
      <path
        fill="currentColor"
        d="M2 22C82 5 273 -3 388 9Q420 12 419 17C418 20 405 19 389 18C282 10 148 12 56 21L18 25L28 22Q-6 28 2 22Z"
      />
      <path fill="currentColor" d="M37 27Q181 6 342 19Q201 12 37 29Z" />
    </svg>
  )
}

function PenArc() {
  return (
    <svg aria-hidden="true" className="stroke" viewBox="0 0 422 18" preserveAspectRatio="none">
      <path fill="currentColor" d="M0 16C94 1 296 -5 422 9C295 0 96 6 0 16Z" />
    </svg>
  )
}

function Clip() {
  return (
    <svg aria-hidden="true" className="clip" viewBox="0 0 48 94" fill="none">
      <defs>
        <linearGradient id="wire" x1="0" x2="1" y1="0" y2=".24">
          <stop stopColor="#9f7745" />
          <stop offset=".22" stopColor="#fff1ca" />
          <stop offset=".48" stopColor="#bf945a" />
          <stop offset=".72" stopColor="#ffe6b0" />
          <stop offset="1" stopColor="#936535" />
        </linearGradient>
        <path id="clip" d="M39 20V18C39 0 9 0 9 18V75C9 92 31 92 31 75V27C31 17 18 17 18 27V66" />
      </defs>
      <use href="#clip" stroke="#826341" strokeWidth="4.6" />
      <use href="#clip" stroke="url(#wire)" strokeWidth="3.8" />
      <use
        href="#clip"
        stroke="#fff4d9"
        strokeWidth="1.1"
        transform="translate(-.7 -.6)"
        opacity=".8"
      />
    </svg>
  )
}
export const Proof = memo(function Proof() {
  const [pick, setPick] = useState({ index: 1, run: 0 })
  const desk = useRef<HTMLDivElement>(null)
  const item = findings[pick.index]
  useAnnotation(desk, pick.index, pick.run)
  function trace(index: number, fromButton = false) {
    setPick((prev) => ({ index, run: prev.run + 1 }))
    if (fromButton) {
      const el = desk.current
      if (el && el.getBoundingClientRect().bottom > window.innerHeight)
        requestAnimationFrame(() =>
          el.scrollIntoView({
            block: el.offsetHeight > innerHeight - 80 ? 'end' : 'center',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
          }),
        )
    }
  }
  function phrase(i: number) {
    const selected = item.quote === findings[i].quote
    return (
      <button
        type="button"
        className={'phrase' + (selected ? ' source-active' : '')}
        aria-pressed={selected}
        onClick={() => trace(i)}
      >
        <span key={selected ? pick.run : 'idle'}>{findings[i].quote}</span>
      </button>
    )
  }
  return (
    <section className="hero">
      <div className="wrap opening">
        <div className="pitch">
          <h1 tabIndex={-1}>
            <span>Turn vague</span> <span>requests into</span>{' '}
            <span>
              clear briefs.
              <PenArc />
            </span>
          </h1>
          <p>
            Paste a client message. Get an editable project brief with confirmed requirements, open
            questions and the original words behind every decision.
          </p>
          <div className="hero-actions">
            <button
              className="cta trace"
              onClick={() => trace(2, true)}
              aria-controls="example-review"
            >
              <ScanText size={21} />
              Trace a requirement
            </button>
            <div className="review-action">
              <a
                href="#start"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                  e.preventDefault()
                  const input = document.getElementById('client')
                  history.replaceState(history.state, '', '#start')
                  input?.focus({ preventScroll: true })
                  input
                    ?.closest('form')
                    ?.scrollIntoView({
                      block: 'center',
                      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                        ? 'instant'
                        : 'smooth',
                    })
                }}
              >
                Review my own request <ArrowUpRight size={18} />
              </a>
              <small>Sample mode · Restaurant website</small>
            </div>
          </div>
        </div>
        <div
          className="proof"
          role="group"
          aria-label="Interactive sample review"
          id="example-review"
          ref={desk}
        >
          <div className="source-label">Original client message</div>
          <div className="source-stack">
            <div className="manuscript">
              <Clip />
              <div className="paper-title">
                <MessageSquareText />
                Client message <small>Source text · 01</small>
              </div>
              <blockquote>
                We need a {phrase(0)} <br />
                with {phrase(1)}. <br />
                {phrase(2)} <br />
                {phrase(4)}
              </blockquote>
            </div>
          </div>
          <div className="proof-sheet">
            <div className="paper-title">
              <FileCheck2 />
              Brief review <small>· Evidence extraction</small>
            </div>
            {groups.map(({ name, icon: Icon, rows }) => (
              <div className="proof-section" role="group" key={name} aria-label={name}>
                <strong className={name.toLowerCase()}>{name}</strong>
                <div>
                  {rows.map((index) => {
                    const active = index === pick.index
                    return (
                      <Fragment key={index}>
                        <button
                          aria-pressed={active}
                          aria-describedby={active ? 'proof-note' : undefined}
                          className={'finding' + (active ? ' result-active' : '')}
                          onClick={() => trace(index)}
                        >
                          <Icon size={17} className={name.toLowerCase()} />
                          {findings[index].title}
                        </button>
                        {active && (
                          <div
                            id="proof-note"
                            key={pick.run}
                            role="status"
                            aria-atomic="true"
                            className={'annotation' + (item.quote ? '' : ' no-evidence')}
                          >
                            {item.quote && <q>{item.quote}</q>}
                            {item.note}
                          </div>
                        )}
                      </Fragment>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
          {item.quote && (
            <svg className="thread" aria-hidden="true" key={pick.run}>
              <defs>
                <marker
                  id="pin"
                  markerWidth="12"
                  markerHeight="12"
                  refX="6"
                  refY="6"
                  markerUnits="userSpaceOnUse"
                >
                  <circle cx="6" cy="6" r="5" fill="currentColor" opacity=".24" />
                  <circle cx="6" cy="6" r="2.5" fill="currentColor" />
                </marker>
              </defs>
              <path
                pathLength="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                markerStart="url(#pin)"
                markerEnd="url(#pin)"
              />
            </svg>
          )}
        </div>
      </div>
    </section>
  )
})
