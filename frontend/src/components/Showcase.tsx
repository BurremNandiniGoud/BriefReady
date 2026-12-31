import { memo, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Check,
  CircleHelp,
  CircleMinus,
  CirclePlus,
  Clock3,
  CornerDownRight,
  Equal,
  GitBranch,
  MessageSquareReply,
  RotateCcw,
  Utensils,
  Users,
} from 'lucide-react'
import { samples, type Sample } from '../fixtures'
import { percent, readiness } from '../algorithms/readinessScore'
import { rank } from '../algorithms/questionRanking'
import { applyUpdate } from '../features/updates'
import { preview } from '../algorithms/scenarioEngine'
import { blank, documentFor, blockText } from '../features/document'

const [example] = samples
const updated = applyUpdate(example, example.update).data
const scenarios = example.nodes.filter((n) => n.type === 'scenario')
const choices = ['Staff confirmation', 'Instant confirmation']
const slots = ['6:00', '6:30', '7:00', '7:30', '8:00', '8:30']

function Booking({ instant }: { instant: boolean }) {
  const [slot, setSlot] = useState('7:00')
  const [booked, setBooked] = useState(false)
  const [guests, setGuests] = useState(2)
  const [date, setDate] = useState(18)
  return (
    <div className="booking">
      <div className="restaurant">
        <Utensils size={21} />
        Casa Rosa <small>Booking preview</small>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          setBooked(true)
        }}
      >
        <h3>Book a table</h3>
        <div className="booking-fields">
          <label>
            <CalendarDays />
            <select
              aria-label="Reservation date"
              value={date}
              onChange={(e) => {
                setDate(+e.target.value)
                setBooked(false)
              }}
            >
              {[18, 19, 20, 21].map((day) => (
                <option value={day} key={day}>
                  {day} Jan
                </option>
              ))}
            </select>
          </label>
          <label>
            <Users />
            <select
              aria-label="Party size"
              value={guests}
              onChange={(e) => {
                setGuests(+e.target.value)
                setBooked(false)
              }}
            >
              {[1, 2, 3, 4].map((n) => (
                <option value={n} key={n}>
                  {n} {n === 1 ? 'guest' : 'guests'}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="booking-body">
          {instant ? (
            <>
              <p>Available this evening</p>
              <div className="slots">
                {slots.map((time) => (
                  <button
                    type="button"
                    key={time}
                    aria-pressed={time === slot}
                    disabled={time === '7:30'}
                    onClick={() => {
                      setSlot(time)
                      setBooked(false)
                    }}
                  >
                    {time}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <label>
                Preferred time
                <select
                  value={slot}
                  onChange={(e) => {
                    setSlot(e.target.value)
                    setBooked(false)
                  }}
                >
                  {slots.map((time) => (
                    <option key={time} value={time}>
                      {time} pm
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Contact number
                <input
                  autoComplete="off"
                  type="tel"
                  placeholder="Use a fictional number"
                  onChange={() => setBooked(false)}
                  required
                />
              </label>
            </>
          )}
        </div>
        <button className="primary">
          {instant ? 'Confirm booking' : 'Request a table'} <ArrowRight />
        </button>
        <p role="status">
          {booked
            ? 'Preview · ' +
              date +
              ' Jan, ' +
              slot +
              ' pm · ' +
              (instant ? 'Table confirmed' : 'Awaiting staff confirmation')
            : 'Sample only. No reservation will be made.'}
        </p>
      </form>
    </div>
  )
}

export const Comparison = memo(function Comparison() {
  const [choice, setChoice] = useState(0)
  const result = preview(example, scenarios[choice])
  return (
    <section id="features" tabIndex={-1} className="wrap comparison">
      <div>
        <h2 className="display">
          One request.
          <br /> Two different projects.
        </h2>
        <p className="section-copy">
          The client asked for <mark>“Online table booking”</mark>. Does the team call back, or does
          the website reserve a table on the spot?
        </p>
        <div role="group" aria-label="Booking interpretation" className="segment">
          {choices.map((title, i) => (
            <button key={title} onClick={() => setChoice(i)} aria-pressed={choice === i}>
              {i ? <Clock3 /> : <Users />}
              {title}
            </button>
          ))}
        </div>
        <div className="preview-tree" aria-live="polite">
          <h3>Possible scope</h3>
          <ul key={choice}>
            {result.items
              .filter((n) => n.type !== 'question')
              .map((n) => (
                <li key={n.id}>
                  <CirclePlus size={16} />
                  {n.id === 'staff-0'
                    ? 'A simple booking request form'
                    : n.id === 'staff-1'
                      ? 'Staff review and confirmation'
                      : n.title}
                </li>
              ))}
            {choice === 1 && (
              <li>
                <CirclePlus size={16} />
                Automatic confirmation
              </li>
            )}
          </ul>
          <p>Ask who confirms each booking before you estimate the work.</p>
        </div>
      </div>
      <div className="booking-stage">
        <Booking key={choice} instant={choice === 1} />
      </div>
    </section>
  )
})

const workflow = [
  [
    'Client request',
    'Choose an example, work manually or consent to sending a request to the analysis service.',
  ],
  [
    'Extraction',
    'For live analysis, Gemini returns structured findings. The server validates their format.',
  ],
  [
    'Evidence',
    'The server checks for exact quotations. Unmatched claims go to review. Check the meaning in context.',
  ],
  [
    'Classification',
    'Review confirmed scope, unclear wording, missing decisions, conflicts and exclusions.',
  ],
  [
    'Clarification',
    'Questions are ranked by impact, scope, urgency and the work they block. Record answers in the workspace.',
  ],
  [
    'Editable brief',
    'Rename sections, edit scope and check off deliverables. Copy the brief or download Markdown or plain text.',
  ],
]
const effects = [
  ['Booking method', 'Unclear', 'Staff confirmation', 'method'],
  ['Launch date', 'ASAP', '24 January', 'launch'],
  ['Live availability', 'Potential requirement', 'No longer relevant', 'ask-live'],
  ['Photo deadline', '10 January', '10 January', 'photo'],
]
function briefExcerpt(data: typeof updated) {
  return documentFor(data, blank())
    .blocks.filter((block) => ['functional', 'deadlines'].includes(block.id))
    .map((block) => blockText(block, true))
    .join('\n\n')
}
export const ReplyDemo = memo(function ReplyDemo({ choose }: { choose: (s: Sample) => void }) {
  const [replied, reply] = useState(false)
  const [selected, inspect] = useState(0)
  const [stage, step] = useState(0)
  const data = replied ? updated : example
  const { score, total, confirmed } = readiness(data.nodes)
  const questions = rank(data)
  const node = data.nodes.find((n) => n.id === effects[selected][3])!
  const explanation =
    node.applicable === false
      ? 'Staff call guests, so this scenario no longer needs a live availability check.'
      : selected === 2
        ? node.title
        : (questions.find((q) => q.decisionId === node.id)?.title ?? node.title)
  return (
    <section className="wrap changes" id="how-it-works" tabIndex={-1}>
      <div className="change-grid">
        <div>
          <h2 className="display">One answer can change the entire brief.</h2>
          <div className="client-note">
            <h3>
              <MessageSquareReply />
              Sample client reply
            </h3>
            <blockquote>“{example.reply}”</blockquote>
            <button
              className="primary"
              onClick={() => {
                reply(!replied)
                inspect(0)
              }}
            >
              {replied ? <RotateCcw /> : <CornerDownRight />}
              {replied ? 'Reset example' : 'Add sample reply'}
            </button>
          </div>
          <button className="quiet full-sample" onClick={() => choose(example)}>
            Start with this sample <ArrowUpRight />
          </button>
        </div>
        <div className="impact">
          <div className="score-line" aria-live="polite">
            <strong>{percent(score)} ready</strong>
            <span>
              {confirmed} of {total} decisions confirmed
            </span>
          </div>
          <div className="ticks" aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <i key={i} className={i < confirmed ? 'filled' : ''} />
            ))}
          </div>
          <h3>
            <GitBranch size={18} /> {replied ? 'After the reply' : 'Original request'}
          </h3>
          <div className="branches">
            {effects.map(([label, before, after, id], i) => {
              const Icon = i === 3 ? Equal : replied ? (i === 2 ? CircleMinus : Check) : CircleHelp
              return (
                <button key={id} aria-pressed={selected === i} onClick={() => inspect(i)}>
                  <span>
                    {label}
                    <strong key={String(replied)}>
                      {replied && i !== 3 && <del>{before}</del>} {replied ? after : before}
                    </strong>
                  </span>
                  <small>
                    <Icon size={16} />
                    {i === 3
                      ? replied
                        ? 'Unchanged'
                        : 'Confirmed'
                      : replied
                        ? i === 2
                          ? 'Inactive'
                          : 'Changed'
                        : i === 2
                          ? 'Possible'
                          : 'Open'}
                  </small>
                </button>
              )
            })}
          </div>
          <div className="impact-note" role="status">
            {explanation}
            {node.sources?.map((s) => (
              <q key={s.quote}>{s.quote}</q>
            ))}
          </div>
          <details>
            <summary>{replied ? 'Preview updated brief' : 'Preview original brief'}</summary>
            <pre>{briefExcerpt(data)}</pre>
          </details>
        </div>
      </div>
      <div className="workflow">
        <h3>How a request becomes a brief</h3>
        <div role="group" aria-label="Analysis steps">
          {workflow.map(([label], i) => (
            <button key={label} aria-pressed={stage === i} onClick={() => step(i)}>
              {label}
              {i < workflow.length - 1 && <ArrowRight size={16} />}
            </button>
          ))}
        </div>
        <p aria-live="polite">{workflow[stage][1]}</p>
      </div>
    </section>
  )
})
