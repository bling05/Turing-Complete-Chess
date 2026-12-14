import { python } from "@codemirror/lang-python";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorState, StateEffect, StateField, type Range } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import { basicSetup } from "codemirror";
import { useEffect, useRef } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  runningLine?: number;
  errorLine?: number;
  // Lines behind the step under the pointer on the board.
  linkedLines?: number[];
  onHoverLine?: (line: number | undefined) => void;
};

const setMarks = StateEffect.define<{ running?: number; error?: number; linked?: number[] }>();

const marks = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, tr) {
    value = value.map(tr.changes);
    for (const effect of tr.effects) {
      if (!effect.is(setMarks)) continue;
      const ranges: Range<Decoration>[] = [];
      const add = (line: number | undefined, className: string) => {
        if (line && line >= 1 && line <= tr.state.doc.lines) {
          ranges.push(Decoration.line({ class: className }).range(tr.state.doc.line(line).from));
        }
      };
      add(effect.value.error, "cm-error-line");
      add(effect.value.running, "cm-running-line");
      effect.value.linked?.forEach((line) => add(line, "cm-linked-line"));
      value = Decoration.set(ranges, true);
    }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});

const theme = EditorView.theme(
  {
    "&": { backgroundColor: "#262421", color: "#e8e6e3", fontSize: "0.95rem", height: "100%" },
    ".cm-content": { caretColor: "#e8e6e3", fontFamily: "ui-monospace, 'Cascadia Code', Consolas, monospace" },
    ".cm-gutters": { backgroundColor: "#262421", color: "#6b6b6b", border: "none" },
    ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "transparent" },
    ".cm-running-line": { backgroundColor: "rgba(54, 146, 231, 0.25)" },
    ".cm-linked-line": { boxShadow: "inset 3px 0 #96dc6e", backgroundImage: "linear-gradient(rgba(150, 220, 110, 0.2), rgba(150, 220, 110, 0.2))" },
    ".cm-error-line": { backgroundColor: "rgba(224, 60, 60, 0.25)" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "#3a4a5c" },
    ".cm-cursor": { borderLeftColor: "#e8e6e3" },
  },
  { dark: true },
);

const colors = HighlightStyle.define([
  { tag: [tags.keyword, tags.controlKeyword, tags.operatorKeyword], color: "#d59cf0" },
  { tag: [tags.number, tags.bool], color: "#f0b060" },
  { tag: tags.comment, color: "#8a8a8a", fontStyle: "italic" },
  { tag: tags.string, color: "#9fcf70" },
  { tag: tags.function(tags.variableName), color: "#6cb4f0" },
]);

export default function CodeEditor({ value, onChange, runningLine, errorLine, linkedLines, onHoverLine }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const onChangeRef = useRef(onChange);
  const onHoverRef = useRef(onHoverLine);

  useEffect(() => {
    onChangeRef.current = onChange;
    onHoverRef.current = onHoverLine;
  });

  useEffect(() => {
    view.current = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          basicSetup,
          python(),
          theme,
          syntaxHighlighting(colors),
          marks,
          EditorState.tabSize.of(4),
          EditorView.domEventHandlers({
            mousemove(event, editor) {
              const height = event.clientY - editor.documentTop;
              const inside = height >= 0 && height < editor.contentHeight;
              onHoverRef.current?.(inside ? editor.state.doc.lineAt(editor.lineBlockAtHeight(height).from).number : undefined);
            },
            mouseleave: () => onHoverRef.current?.(undefined),
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    return () => view.current?.destroy();
  }, []);

  useEffect(() => {
    const editor = view.current!;
    if (editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    view.current!.dispatch({ effects: setMarks.of({ running: runningLine, error: errorLine, linked: linkedLines }) });
  }, [runningLine, errorLine, linkedLines]);

  return <div ref={host} className="code-editor" />;
}
