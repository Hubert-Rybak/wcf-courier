import { EditorState, Compartment } from '@codemirror/state'
import { EditorView, lineNumbers, keymap, ViewPlugin, Decoration } from '@codemirror/view'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { HighlightStyle, syntaxHighlighting, foldGutter, foldKeymap, indentUnit } from '@codemirror/language'
import { searchKeymap } from '@codemirror/search'
import { xml } from '@codemirror/lang-xml'
import { tags } from '@lezer/highlight'

const colors = HighlightStyle.define([
  { tag: tags.tagName, color: 'var(--tag)' },
  { tag: [tags.angleBracket, tags.definitionOperator], color: 'var(--bracket)' },
  { tag: tags.attributeName, color: 'var(--attr)' },
  { tag: [tags.attributeValue, tags.string], color: 'var(--value)' },
  { tag: [tags.comment, tags.processingInstruction], color: 'var(--muted)', fontStyle: 'italic' },
  { tag: tags.invalid, textDecoration: 'underline wavy var(--red)' },
])

// Limit whitespace guides to visible lines, even in very large replies.
function guides(view) {
  const ranges = []
  let last = -1
  const step = view.state.facet(indentUnit).length
  for (const { from, to } of view.visibleRanges) {
    for (let i = from; i <= to; ) {
      const line = view.state.doc.lineAt(i)
      i = line.to + 1
      if (line.number === last) continue
      last = line.number
      const length = /^ +/.exec(line.text)?.[0].length || 0
      if (length >= step) {
        ranges.push(
          Decoration.mark({ class: 'guides', attributes: { style: '--step:' + step + 'ch' } }).range(
            line.from,
            line.from + length,
          ),
        )
      }
    }
  }
  return Decoration.set(ranges)
}
const indentGuides = ViewPlugin.fromClass(
  class {
    constructor(view) {
      this.decorations = guides(view)
    }
    update(u) {
      if (u.docChanged || u.viewportChanged || u.startState.facet(indentUnit) !== u.state.facet(indentUnit))
        this.decorations = guides(u.view)
    }
  },
  { decorations: (v) => v.decorations },
)

export function editor(parent, readonly, update, prefs) {
  const options = new Compartment()
  const extensions = () => [
    indentUnit.of(' '.repeat(prefs.indent)),
    EditorView.darkTheme.of(!prefs.light),
    prefs.wrap ? EditorView.lineWrapping : [],
  ]
  function state(doc) {
    return EditorState.create({
      doc,
      extensions: [
        EditorView.contentAttributes.of({
          'aria-label': readonly ? 'Response XML' : 'Request XML',
          spellcheck: 'false',
        }),
        EditorState.readOnly.of(readonly),
        EditorView.editable.of(!readonly),
        options.of(extensions()),
        lineNumbers(),
        foldGutter({
          markerDOM(open) {
            const node = document.createElement('span')
            node.innerText = open ? '⌄' : '›'
            return node
          },
        }),
        xml(),
        indentGuides,
        syntaxHighlighting(colors),
        readonly ? [] : history(),
        keymap.of([...searchKeymap, ...foldKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
        EditorView.updateListener.of((u) => {
          if (u.docChanged && !readonly) update(u.state.doc.toString())
          if (u.selectionSet || u.focusChanged) {
            const pos = u.state.selection.main.head,
              line = u.state.doc.lineAt(pos)
            document.querySelector('#cursor').textContent = `Ln ${line.number}, Col ${pos - line.from + 1}`
          }
        }),
      ],
    })
  }
  const view = new EditorView({ parent, state: state('') })
  return {
    load(text, saved) {
      view.setState(saved || state(text))
      this.configure()
    },
    snapshot() {
      return view.state
    },
    replace(text) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } })
    },
    configure() {
      view.dispatch({ effects: options.reconfigure(extensions()) })
      view.requestMeasure()
    },
  }
}
