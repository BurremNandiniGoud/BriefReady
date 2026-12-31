import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Copy,
  Download,
  Eye,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  blockText,
  download,
  exportBrief,
  type Block,
  type DocumentModel,
  type Line,
} from '../features/document'
import { useWorkspace } from '../store/workspace'
import { sections } from '../services/contract'
import { copy, Modal } from './common'

function Items({ block }: { block: Block }) {
  const { edit, edits } = useWorkspace()
  const { lines, id } = block
  const list = id === 'deliverables'
  function move(index: number, direction: number) {
    const order = lines.map((l) => l.id)
    const next = index + direction
    ;[order[index], order[next]] = [order[next], order[index]]
    edit({ order: { ...edits.order, [id]: order } })
  }
  function add() {
    const line: Line = {
      id: 'local:' + crypto.randomUUID(),
      section: id,
      text: '',
      origin: 'User-added',
      checked: list ? false : undefined,
    }
    edit({ extra: [...edits.extra, line] })
    requestAnimationFrame(() => document.getElementById('field-' + line.id)?.focus())
  }
  return (
    <>
      {lines.map((l, i) => (
        <div key={l.id} className="line">
          {list && (
            <input
              type="checkbox"
              aria-label={'Complete ' + (l.text || 'item')}
              checked={!!l.checked}
              onChange={(e) => edit({ checks: { ...edits.checks, [l.id]: e.target.checked } })}
            />
          )}
          <div className="grow min-w-0">
            <textarea
              rows={1}
              id={'field-' + l.id}
              className={l.checked ? 'done' : ''}
              aria-label={sections[id] + ' item ' + (i + 1)}
              value={l.text}
              placeholder="Enter an item…"
              onChange={(e) => edit({ text: { ...edits.text, [l.id]: e.target.value } })}
            />
            {l.origin && <small className="accent">{l.origin}</small>}
          </div>
          <div className="row gap-0">
            <button
              className="quiet"
              title="Move up"
              aria-label={'Move item ' + (i + 1) + ' up'}
              disabled={!i}
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={15} />
            </button>
            <button
              className="quiet"
              title="Move down"
              aria-label={'Move item ' + (i + 1) + ' down'}
              disabled={i === lines.length - 1}
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={15} />
            </button>
            <button
              className="quiet"
              title="Remove"
              aria-label={'Remove ' + (l.text || 'item')}
              onClick={() => edit({ removed: [...edits.removed, l.id] })}
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      ))}
      <div>
        <button className="quiet" onClick={add}>
          <Plus />
          {list ? 'Add deliverable' : 'Add item'}
        </button>
      </div>
    </>
  )
}
export function Checklist({ block }: { block: Block }) {
  return (
    <section className="panel stack">
      <h2>
        {block.title} · {block.lines.filter((l) => l.checked).length}/{block.lines.length}
      </h2>
      <p className="small">Task completion does not affect readiness.</p>
      <Items block={block} />
    </section>
  )
}
function Section({ block }: { block: Block }) {
  const { edits, edit } = useWorkspace()
  const [open, setOpen] = useState(!!block.lines.length)
  return (
    <section className="section">
      <div className="flex gap-1 items-center">
        <button
          className="quiet"
          aria-expanded={open}
          aria-label={'Toggle ' + sections[block.id]}
          onClick={() => setOpen(!open)}
        >
          <ChevronDown className={open ? '' : '-rotate-90'} />
        </button>
        <textarea
          rows={1}
          className="section-heading"
          aria-label={'Heading for ' + sections[block.id]}
          value={block.title}
          onChange={(e) =>
            edit({ names: { ...edits.names, [block.id]: e.target.value.replace(/\n+/g, ' ') } })
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.currentTarget.blur()
            }
          }}
          placeholder={sections[block.id]}
        />
        <span className="small muted">{block.lines.length}</span>
        <button
          className="quiet"
          title="Copy section"
          aria-label={'Copy ' + block.title}
          disabled={!blockText(block)}
          onClick={() => copy(blockText(block))}
        >
          <Copy size={16} />
        </button>
      </div>
      {open && (
        <div className="stack mt-3">
          <Items block={block} />
        </div>
      )}
    </section>
  )
}
export function Editor({ doc }: { doc: DocumentModel }) {
  const { edit, past, future, undo, redo, resetEdits } = useWorkspace()
  const [preview, setPreview] = useState(false)
  const [reset, setReset] = useState(false)
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || reset) return
      const key = e.key.toLowerCase()
      if (key === 'z' || key === 'y') {
        e.preventDefault()
        if (e.shiftKey || key === 'y') redo()
        else undo()
      }
    }
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [redo, undo, reset])
  return (
    <section className="panel stack editor">
      <div className="row justify-between">
        <h2>Brief editor</h2>
        <button onClick={() => setPreview(!preview)}>
          <Eye />
          {preview ? 'Continue editing' : 'Preview'}
        </button>
      </div>
      <div className="row editor-tools">
        <button title="Undo" aria-label="Undo" disabled={!past.length} onClick={undo}>
          <Undo2 />
        </button>
        <button title="Redo" aria-label="Redo" disabled={!future.length} onClick={redo}>
          <Redo2 />
        </button>
        <button onClick={() => copy(exportBrief(doc, true))}>
          <Copy />
          Copy Markdown
        </button>
        <button onClick={() => download(doc, true)}>
          <Download />
          .md
        </button>
        <button onClick={() => download(doc, false)}>
          <Download />
          .txt
        </button>
        <button className="quiet" onClick={() => setReset(true)}>
          <RotateCcw />
          Reset
        </button>
      </div>
      {preview ? (
        <pre className="whitespace-pre-wrap font-sans">{exportBrief(doc)}</pre>
      ) : (
        <>
          <p className="small">
            Review before sharing. Edits change this draft only. Empty sections stay out of the
            export.
          </p>
          <label>
            Project title
            <input
              className="mt-2"
              value={doc.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </label>
          {doc.blocks.map((b) => (
            <Section key={b.id} block={b} />
          ))}
        </>
      )}
      {reset && (
        <Modal title="Reset edited brief?" close={() => setReset(false)}>
          <p>
            Restore wording and checklist from the latest analysis. Recorded answers and replies
            will stay.
          </p>
          <div className="row justify-end mt-5">
            <button onClick={() => setReset(false)}>Cancel</button>
            <button
              onClick={() => {
                resetEdits()
                setReset(false)
              }}
            >
              Reset brief
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
