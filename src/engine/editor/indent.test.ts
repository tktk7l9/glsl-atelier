import { describe, expect, it } from "vitest";
import { indentEdit } from "./indent.js";

/** Apply the edit to text whose selection is marked with "[" and "]" (or "|" for a caret). */
function press(marked: string, outdent = false): string {
  const caret = marked.indexOf("|");
  const start = caret === -1 ? marked.indexOf("[") : caret;
  const end = caret === -1 ? marked.indexOf("]") - 1 : caret;
  const value = marked.replace(/[[\]|]/g, "");
  const edit = indentEdit(value, start, end, outdent);
  if (!edit) return marked;
  const next = value.slice(0, edit.from) + edit.text + value.slice(edit.to);
  const { selectionStart: s, selectionEnd: e } = edit;
  return s === e ? `${next.slice(0, s)}|${next.slice(s)}` : `${next.slice(0, s)}[${next.slice(s, e)}]${next.slice(e)}`;
}

describe("indentEdit", () => {
  it("puts two spaces at a bare caret", () => {
    expect(press("a|b")).toBe("a  |b");
  });

  it("indents the lines of a selection and keeps its text", () => {
    expect(press(".a {\n[color: red;\ntop: 0;]\n}")).toBe(".a {\n[  color: red;\n  top: 0;]\n}");
    expect(press("co[lo]r")).toBe("  co[lo]r");
  });

  it("leaves blank lines, and the line after the selected line break, alone", () => {
    expect(press("[a\n\nb\n]c")).toBe("[  a\n\n  b\n]c");
  });

  it("outdents every touched line by up to two spaces", () => {
    expect(press("[   a\n b\nc]", true)).toBe("[ a\nb\nc]");
    expect(press("x\n    a|", true)).toBe("x\n  a|");
  });

  it("does not move the caret before the line", () => {
    expect(press("x\n |  a", true)).toBe("x\n| a");
  });

  it("has nothing to do at the left edge", () => {
    expect(indentEdit("a\nb", 0, 3, true)).toBeUndefined();
    expect(indentEdit("\n", 0, 1, false)).toBeUndefined();
  });
});
