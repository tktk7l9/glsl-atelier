// What Tab and Shift+Tab do to the editor's text, as a pure edit: the smallest
// range to replace, its new text, and the selection afterwards. The editor
// applies it as typed input, so the browser's own undo (⌘/Ctrl+Z) can take it back.

const INDENT = "  ";

export interface Edit {
  /** Range of the current text to replace… */
  readonly from: number;
  readonly to: number;
  /** …with this. */
  readonly text: string;
  readonly selectionStart: number;
  readonly selectionEnd: number;
}

/**
 * Indent or outdent. A bare caret gets two spaces; a selection keeps its text
 * and moves every line it touches, so Tab never deletes what was selected.
 * Undefined when there is nothing to change (an outdent at the left edge).
 */
export function indentEdit(value: string, start: number, end: number, outdent: boolean): Edit | undefined {
  if (start === end && !outdent) {
    const caret = start + INDENT.length;
    return { from: start, to: end, text: INDENT, selectionStart: caret, selectionEnd: caret };
  }
  const from = value.lastIndexOf("\n", start - 1) + 1;
  // A selection that ends right after a line break does not touch the next line.
  const last = end > start && value[end - 1] === "\n" ? end - 1 : end;
  const eol = value.indexOf("\n", last);
  const to = eol === -1 ? value.length : eol;

  const before = value.slice(from, to).split("\n");
  // Blank lines stay blank instead of collecting trailing spaces.
  const after = before.map((line) =>
    outdent ? line.replace(/^ {1,2}/, "") : line === "" ? line : INDENT + line,
  );
  const text = after.join("\n");
  if (text === value.slice(from, to)) return undefined;

  const first = after[0].length - before[0].length;
  return {
    from,
    to,
    text,
    // A selection that starts at the left edge keeps covering the whole line.
    selectionStart: start === from ? from : Math.max(from, start + first),
    selectionEnd: Math.max(from, end + text.length - (to - from)),
  };
}
