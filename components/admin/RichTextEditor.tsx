'use client';

import { useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import { TextSelection } from '@tiptap/pm/state';
import type { PickedImage } from '@/components/admin/MediaLibrary';

/** Site pages offered as quick internal-link targets. */
const INTERNAL_PAGES = [
  { label: 'FORLAND H7', href: '/products/h7' },
  { label: 'FORLAND L5', href: '/products/l5' },
  { label: 'Book a test drive', href: '/test-drive' },
  { label: 'Request a quote', href: '/request-quote' },
  { label: 'Service', href: '/service' },
  { label: 'Get in touch', href: '/get-in-touch' },
  { label: 'About', href: '/about' },
  { label: 'Newsfeed', href: '/newsfeed' },
];

function isExternal(href: string) {
  return /^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?forland\.ae(\/|$)/i.test(href);
}

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`min-w-8 h-8 px-2 rounded text-sm transition-colors disabled:opacity-30 ${
        active ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-200'
      }`}
    >
      {children}
    </button>
  );
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const current = editor.getAttributes('link') as { href?: string; rel?: string | null };
  const [href, setHref] = useState(current.href || '');
  const [nofollow, setNofollow] = useState(/\bnofollow\b/.test(current.rel || ''));

  const apply = () => {
    const url = href.trim();
    const chain = editor.chain().focus().extendMarkRange('link');
    const withLink = url
      ? (() => {
          const normalized = /^(https?:|mailto:|tel:|\/|#)/i.test(url) ? url : `https://${url}`;
          return chain.setLink({
            href: normalized,
            target: isExternal(normalized) ? '_blank' : null,
            rel: isExternal(normalized) && nofollow ? 'nofollow' : null,
          });
        })()
      : chain.unsetLink();
    // Put the cursor after the link so further typing doesn't replace the linked text.
    withLink
      .command(({ tr }) => {
        tr.setSelection(TextSelection.near(tr.doc.resolve(tr.selection.to)));
        tr.removeStoredMark(editor.schema.marks.link);
        return true;
      })
      .run();
    onClose();
  };

  const external = isExternal(href.trim());

  return (
    <div className="absolute z-20 top-full left-0 mt-1 w-[min(420px,90vw)] bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-sm flex flex-col gap-2">
      <label className="flex flex-col gap-1">
        <span className="text-xs font-medium text-gray-700">Link URL</span>
        <input
          autoFocus
          value={href}
          onChange={(e) => setHref(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
            if (e.key === 'Escape') onClose();
          }}
          placeholder="/products/h7 or https://example.com"
          className="px-2 py-1.5 border border-gray-300 rounded text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
        />
      </label>
      <div className="flex flex-wrap gap-1">
        {INTERNAL_PAGES.map((p) => (
          <button
            type="button"
            key={p.href}
            onClick={() => setHref(p.href)}
            className="px-2 py-0.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs text-gray-700"
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="text-xs text-gray-500">
        {href.trim()
          ? external
            ? 'External link: opens in a new tab.'
            : 'Internal link: opens in the same tab.'
          : 'Leave empty and apply to remove the link.'}
      </p>
      {external && (
        <label className="flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={nofollow} onChange={(e) => setNofollow(e.target.checked)} />
          Add rel=&quot;nofollow&quot; (sponsored or untrusted sites)
        </label>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-3 py-1 rounded border border-gray-300">
          Cancel
        </button>
        <button type="button" onClick={apply} className="px-3 py-1 rounded bg-gray-900 text-white">
          Apply
        </button>
      </div>
    </div>
  );
}

export default function RichTextEditor({
  initialHtml,
  onChange,
  onRequestImage,
}: {
  initialHtml: string;
  onChange: (html: string) => void;
  /** Opens the media library; resolves with the chosen image (or null if cancelled). */
  onRequestImage: () => Promise<PickedImage | null>;
}) {
  const [linkOpen, setLinkOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        // H1 is reserved for the article title.
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: 'https',
          HTMLAttributes: { target: null, rel: null },
        },
      }),
      Image.configure({ allowBase64: false }),
    ],
    content: initialHtml,
    editorProps: {
      attributes: {
        class: 'article-body min-h-[360px] max-h-[60vh] overflow-y-auto px-4 py-3 focus:outline-none',
        'aria-label': 'Article content',
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  const state = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      e
        ? {
            p: e.isActive('paragraph'),
            h2: e.isActive('heading', { level: 2 }),
            h3: e.isActive('heading', { level: 3 }),
            h4: e.isActive('heading', { level: 4 }),
            bold: e.isActive('bold'),
            italic: e.isActive('italic'),
            underline: e.isActive('underline'),
            strike: e.isActive('strike'),
            link: e.isActive('link'),
            ul: e.isActive('bulletList'),
            ol: e.isActive('orderedList'),
            quote: e.isActive('blockquote'),
            canUndo: e.can().undo(),
            canRedo: e.can().redo(),
          }
        : null,
  });

  if (!editor) {
    return <div className="border border-gray-300 rounded-lg min-h-[400px] bg-gray-50 animate-pulse" />;
  }
  // useEditorState only computes after the first transaction; until then nothing is active.
  const s = state ?? {
    p: true, h2: false, h3: false, h4: false, bold: false, italic: false, underline: false, strike: false,
    link: false, ul: false, ol: false, quote: false, canUndo: false, canRedo: false,
  };

  const insertImage = async () => {
    const image = await onRequestImage();
    if (image) editor.chain().focus().setImage({ src: image.url, alt: image.alt }).run();
  };

  const c = () => editor.chain().focus();

  return (
    <div className="border border-gray-300 rounded-lg focus-within:ring-2 focus-within:ring-[#DF0011]">
      <div className="relative flex flex-wrap items-center gap-0.5 border-b border-gray-200 bg-gray-50 px-2 py-1 rounded-t-lg sticky top-0 z-10">
        <ToolbarButton title="Paragraph" active={s.p} onClick={() => c().setParagraph().run()}>¶</ToolbarButton>
        <ToolbarButton title="Heading 2 (section)" active={s.h2} onClick={() => c().toggleHeading({ level: 2 }).run()}>H2</ToolbarButton>
        <ToolbarButton title="Heading 3 (subsection)" active={s.h3} onClick={() => c().toggleHeading({ level: 3 }).run()}>H3</ToolbarButton>
        <ToolbarButton title="Heading 4" active={s.h4} onClick={() => c().toggleHeading({ level: 4 }).run()}>H4</ToolbarButton>
        <span className="w-px h-5 bg-gray-300 mx-1" />
        <ToolbarButton title="Bold" active={s.bold} onClick={() => c().toggleBold().run()}><strong>B</strong></ToolbarButton>
        <ToolbarButton title="Italic" active={s.italic} onClick={() => c().toggleItalic().run()}><em>I</em></ToolbarButton>
        <ToolbarButton title="Underline" active={s.underline} onClick={() => c().toggleUnderline().run()}><u>U</u></ToolbarButton>
        <ToolbarButton title="Strikethrough" active={s.strike} onClick={() => c().toggleStrike().run()}><s>S</s></ToolbarButton>
        <span className="w-px h-5 bg-gray-300 mx-1" />
        <ToolbarButton title="Bulleted list" active={s.ul} onClick={() => c().toggleBulletList().run()}>• List</ToolbarButton>
        <ToolbarButton title="Numbered list" active={s.ol} onClick={() => c().toggleOrderedList().run()}>1. List</ToolbarButton>
        <ToolbarButton title="Quote" active={s.quote} onClick={() => c().toggleBlockquote().run()}>❝</ToolbarButton>
        <ToolbarButton title="Divider" onClick={() => c().setHorizontalRule().run()}>―</ToolbarButton>
        <span className="w-px h-5 bg-gray-300 mx-1" />
        <div className="relative">
          <ToolbarButton title="Insert or edit link" active={s.link} onClick={() => setLinkOpen((o) => !o)}>🔗 Link</ToolbarButton>
          {linkOpen && <LinkDialog editor={editor} onClose={() => setLinkOpen(false)} />}
        </div>
        <ToolbarButton title="Insert image from media library" onClick={insertImage}>🖼 Image</ToolbarButton>
        <span className="w-px h-5 bg-gray-300 mx-1" />
        <ToolbarButton title="Undo" disabled={!s.canUndo} onClick={() => c().undo().run()}>↶</ToolbarButton>
        <ToolbarButton title="Redo" disabled={!s.canRedo} onClick={() => c().redo().run()}>↷</ToolbarButton>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
