"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import type { ReactNode } from "react";

const HEADING_LEVELS = [1, 2, 3] as const;

export function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      heading: HEADING_LEVELS.find((level) => editor.isActive("heading", { level })) ?? 0,
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      underline: editor.isActive("underline"),
      strike: editor.isActive("strike"),
      bullets: editor.isActive("bulletList"),
      numbers: editor.isActive("orderedList"),
      quote: editor.isActive("blockquote"),
      canUndo: editor.can().undo(),
      canRedo: editor.can().redo(),
    }),
  });

  const button = (label: string, content: ReactNode, run: () => void, active?: boolean, disabled?: boolean) => (
    <button
      type="button"
      className="tool"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()} // keep the text selection
      onClick={run}
    >
      {content}
    </button>
  );
  const chain = () => editor.chain().focus();

  return (
    <div className="toolbar" role="toolbar" aria-label="Formatting">
      {button("Undo", "↶", () => chain().undo().run(), undefined, !state.canUndo)}
      {button("Redo", "↷", () => chain().redo().run(), undefined, !state.canRedo)}
      <span className="divider" />
      <select
        aria-label="Text style"
        value={state.heading}
        onChange={(event) => {
          const level = HEADING_LEVELS.find((candidate) => candidate === Number(event.target.value));
          if (level) chain().setHeading({ level }).run();
          else chain().setParagraph().run();
        }}
      >
        <option value={0}>Normal text</option>
        <option value={1}>Heading 1</option>
        <option value={2}>Heading 2</option>
        <option value={3}>Heading 3</option>
      </select>
      <span className="divider" />
      {button("Bold", <b>B</b>, () => chain().toggleBold().run(), state.bold)}
      {button("Italic", <i>I</i>, () => chain().toggleItalic().run(), state.italic)}
      {button("Underline", <u>U</u>, () => chain().toggleUnderline().run(), state.underline)}
      {button("Strikethrough", <s>S</s>, () => chain().toggleStrike().run(), state.strike)}
      <span className="divider" />
      {button("Bulleted list", "• List", () => chain().toggleBulletList().run(), state.bullets)}
      {button("Numbered list", "1. List", () => chain().toggleOrderedList().run(), state.numbers)}
      {button("Quote", "Quote", () => chain().toggleBlockquote().run(), state.quote)}
    </div>
  );
}
