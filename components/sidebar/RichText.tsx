'use client';
import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Bold, Heading2, Italic, List, ListOrdered, Quote } from 'lucide-react';
import { cn } from '@/lib/utils';

/** TipTap rich-text editor for entity bodies. Emits HTML. */
export function RichTextEditor({ value, onChange }: { value: string; onChange: (html: string) => void }) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] } })],
    content: value,
    immediatelyRender: false,
    editorProps: { attributes: { class: 'prose-lore min-h-[120px] px-3 py-2 focus:outline-none', 'aria-label': 'Body' } },
    onUpdate: ({ editor: ed }) => onChange(ed.isEmpty ? '' : ed.getHTML()),
  });

  // Reflect external changes (undo/redo) without clobbering the cursor while typing.
  useEffect(() => {
    if (!editor || editor.isFocused) return;
    const current = editor.isEmpty ? '' : editor.getHTML();
    if (current !== value) editor.commands.setContent(value || '', false);
  }, [editor, value]);

  const btn = (active: boolean) =>
    cn('rounded p-1 text-ink-300 hover:bg-ink-700 hover:text-ink-100', active && 'bg-ink-700 text-accent');

  return (
    <div className="rounded-md border border-ink-600 bg-ink-900 focus-within:border-accent/70">
      <div className="flex gap-0.5 border-b border-ink-700 px-1 py-1">
        <button type="button" className={btn(!!editor?.isActive('bold'))} onClick={() => editor?.chain().focus().toggleBold().run()} aria-label="Bold">
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button type="button" className={btn(!!editor?.isActive('italic'))} onClick={() => editor?.chain().focus().toggleItalic().run()} aria-label="Italic">
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button type="button" className={btn(!!editor?.isActive('heading', { level: 2 }))} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} aria-label="Heading">
          <Heading2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" className={btn(!!editor?.isActive('bulletList'))} onClick={() => editor?.chain().focus().toggleBulletList().run()} aria-label="Bullet list">
          <List className="h-3.5 w-3.5" />
        </button>
        <button type="button" className={btn(!!editor?.isActive('orderedList'))} onClick={() => editor?.chain().focus().toggleOrderedList().run()} aria-label="Numbered list">
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button type="button" className={btn(!!editor?.isActive('blockquote'))} onClick={() => editor?.chain().focus().toggleBlockquote().run()} aria-label="Quote">
          <Quote className="h-3.5 w-3.5" />
        </button>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

/** Read-only rendering (sanitised through the TipTap schema). */
export function RichTextView({ html }: { html: string }) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: html,
    editable: false,
    immediatelyRender: false,
    editorProps: { attributes: { class: 'prose-lore' } },
  });
  useEffect(() => {
    if (editor && editor.getHTML() !== html) editor.commands.setContent(html || '', false);
  }, [editor, html]);
  return <EditorContent editor={editor} />;
}
