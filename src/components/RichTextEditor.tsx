import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Superscript from '@tiptap/extension-superscript';
import Subscript from '@tiptap/extension-subscript';
import { TextStyle, FontFamily, FontSize, Color, BackgroundColor } from '@tiptap/extension-text-style';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Link from '@tiptap/extension-link';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import CharacterCount from '@tiptap/extension-character-count';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Superscript as SuperscriptIcon,
  Subscript as SubscriptIcon,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Pilcrow,
  List,
  ListOrdered,
  Quote,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link2,
  Unlink,
  Table as TableIcon,
  Undo2,
  Redo2,
  RemoveFormatting,
  Highlighter,
  Palette,
  Eye,
  Edit3,
  Columns,
  Monitor,
  Tablet,
  Smartphone,
  ChevronDown,
  Check,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  Keyboard,
} from 'lucide-react';
import {
  RICH_TEXT_FONTS,
  loadGoogleFont,
  loadFontsUsedInHtml,
  findSupportedFont,
} from '../utils/fontLoader';
import {
  RICH_TEXT_FONT_SIZES,
  RICH_TEXT_COLORS,
  RICH_TEXT_HIGHLIGHTS,
  RichTextJSONNode,
  normalizeToSafeHtml,
  normalizeUserLinkInput,
  sanitizeRichHtml,
  extractPlainText,
  countWordsAndChars,
  sanitizeFontSize,
} from '../utils/richText';
import RichTextRenderer from './RichTextRenderer';

export type EditorSaveState = 'idle' | 'saving' | 'saved' | 'error';

export interface RichTextEditorChangePayload {
  html: string;
  json: RichTextJSONNode;
  plainText: string;
  wordCount: number;
  charCount: number;
}

export interface RichTextEditorProps {
  value: string;
  initialJson?: RichTextJSONNode | Record<string, any> | null;
  onChange: (payload: RichTextEditorChangePayload) => void;
  label?: string;
  placeholder?: string;
  minHeight?: string;
  compact?: boolean;
  showPreviewToggle?: boolean;
  defaultMode?: 'edit' | 'split' | 'preview';
  saveState?: EditorSaveState;
  saveErrorMessage?: string | null;
  disabled?: boolean;
  id?: string;
}

type EditorViewMode = 'edit' | 'split' | 'preview';
type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

export default function RichTextEditor({
  value,
  initialJson,
  onChange,
  label,
  placeholder = 'Start writing and formatting your educational content here...',
  minHeight = '220px',
  compact = false,
  showPreviewToggle = true,
  defaultMode = 'edit',
  saveState = 'idle',
  saveErrorMessage,
  disabled = false,
  id,
}: RichTextEditorProps) {
  const [viewMode, setViewMode] = useState<EditorViewMode>(defaultMode);
  const [previewViewport, setPreviewViewport] = useState<PreviewViewport>('desktop');

  // Popover states
  const [openMenu, setOpenMenu] = useState<'font' | 'size' | 'color' | 'highlight' | 'link' | 'table' | 'shortcuts' | null>(null);
  const [customFontSize, setCustomFontSize] = useState('');
  const [customTextColor, setCustomTextColor] = useState('#0F3D75');
  const [customHighlightColor, setCustomHighlightColor] = useState('#FEF08A');
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkError, setLinkError] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);
  const lastEmittedHtmlRef = useRef<string>('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const initialSafeHtml = normalizeToSafeHtml({
    html: value || undefined,
    json: initialJson || undefined,
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
        link: false,
        underline: false,
      }),
      Underline,
      Superscript,
      Subscript,
      TextStyle,
      FontFamily,
      FontSize,
      Color,
      BackgroundColor,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        HTMLAttributes: {
          rel: 'noopener noreferrer',
          target: '_blank',
        },
        validate: (href) => Boolean(normalizeUserLinkInput(href)),
      }),
      Table.configure({
        resizable: false,
      }),
      TableRow,
      TableHeader,
      TableCell,
      CharacterCount,
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: initialSafeHtml || '',
    editable: !disabled,
    editorProps: {
      attributes: {
        class: `lupanulla-richtext focus:outline-none px-4 py-3.5 text-slate-900`,
        style: `min-height: ${minHeight};`,
        'aria-label': label || 'Rich text editor',
        role: 'textbox',
        'aria-multiline': 'true',
      },
    },
    onUpdate: ({ editor: activeEditor }) => {
      const rawHtml = activeEditor.getHTML();
      const sanitizedHtml = sanitizeRichHtml(rawHtml);
      const json = activeEditor.getJSON() as RichTextJSONNode;
      const plainText = extractPlainText(sanitizedHtml);
      const { words, chars } = countWordsAndChars(plainText);

      lastEmittedHtmlRef.current = sanitizedHtml;
      onChangeRef.current({
        html: sanitizedHtml,
        json,
        plainText,
        wordCount: words,
        charCount: chars,
      });
    },
  });

  // Load any Google Fonts used in initial content
  useEffect(() => {
    if (initialSafeHtml) {
      loadFontsUsedInHtml(initialSafeHtml);
    }
  }, [initialSafeHtml]);

  // Sync external value changes (e.g. switching between edited records or resetting form)
  useEffect(() => {
    if (!editor) return;
    const normalizedIncoming = normalizeToSafeHtml({
      html: value || undefined,
      json: !value && initialJson ? initialJson : undefined,
    });
    if (normalizedIncoming === lastEmittedHtmlRef.current) return;

    const currentSanitized = sanitizeRichHtml(editor.getHTML());
    if (normalizedIncoming !== currentSanitized) {
      lastEmittedHtmlRef.current = normalizedIncoming;
      editor.commands.setContent(normalizedIncoming || '', { emitUpdate: false });
      loadFontsUsedInHtml(normalizedIncoming);
    }
  }, [value, initialJson, editor]);

  // Keep editable prop in sync
  useEffect(() => {
    if (editor) {
      editor.setEditable(!disabled);
    }
  }, [disabled, editor]);

  // Close open dropdown when clicking outside
  useEffect(() => {
    if (!openMenu) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [openMenu]);

  const toggleMenu = useCallback((menu: typeof openMenu) => {
    setLinkError('');
    setOpenMenu((prev) => (prev === menu ? null : menu));
  }, []);

  const handleOpenLinkPopover = () => {
    if (!editor) return;
    const currentHref = editor.getAttributes('link').href || '';
    setLinkUrlInput(currentHref);
    setLinkError('');
    toggleMenu('link');
  };

  const handleApplyLink = () => {
    if (!editor) return;
    const trimmed = linkUrlInput.trim();
    if (!trimmed) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      setOpenMenu(null);
      return;
    }

    const safeHref = normalizeUserLinkInput(trimmed);
    if (!safeHref) {
      setLinkError('Enter a valid https://, http://, mailto:, tel:, or /path link. Unsafe scripts are blocked.');
      return;
    }

    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: safeHref, target: safeHref.startsWith('http') ? '_blank' : undefined, rel: 'noopener noreferrer' })
      .run();
    setLinkError('');
    setOpenMenu(null);
  };

  const handleApplyFont = (fontFamily: string) => {
    if (!editor) return;
    if (!fontFamily) {
      editor.chain().focus().unsetFontFamily().run();
    } else {
      const opt = findSupportedFont(fontFamily);
      if (opt) {
        loadGoogleFont(opt.family);
        editor.chain().focus().setFontFamily(opt.cssValue).run();
      }
    }
    setOpenMenu(null);
  };

  const handleApplyFontSize = (size: string) => {
    if (!editor) return;
    if (!size) {
      editor.chain().focus().unsetFontSize().run();
      setOpenMenu(null);
      return;
    }
    const normalized = sanitizeFontSize(size.endsWith('px') ? size : `${size}px`);
    if (normalized) {
      editor.chain().focus().setFontSize(normalized).run();
      setCustomFontSize('');
      setOpenMenu(null);
    }
  };

  const handleClearFormatting = () => {
    if (!editor) return;
    editor.chain().focus().unsetAllMarks().clearNodes().run();
  };

  if (!editor) {
    return (
      <div className="rounded-2xl border border-[#EFE2A6] bg-[#FFFDF7] p-4 animate-pulse">
        <div className="h-9 bg-[#FEF9D9] rounded-lg mb-3" />
        <div className="h-32 bg-slate-100 rounded-lg" />
      </div>
    );
  }

  const currentFontAttr = editor.getAttributes('textStyle').fontFamily || '';
  const activeFontOption = findSupportedFont(currentFontAttr);
  const currentFontSizeAttr = editor.getAttributes('textStyle').fontSize || '';
  const currentColorAttr = editor.getAttributes('textStyle').color || '#0F172A';
  const currentHighlightAttr = editor.getAttributes('highlight').color || '#FEF08A';
  const isInTable = editor.isActive('table');
  const currentHtml = sanitizeRichHtml(editor.getHTML());
  const { words: wordCount, chars: charCount } = countWordsAndChars(currentHtml);

  const toolbarBtnClass = (active: boolean) =>
    `inline-flex items-center justify-center h-8 min-w-8 px-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[#0F3D75]/30 ${
      active
        ? 'bg-[#0F3D75] text-white shadow-xs'
        : 'text-slate-700 hover:bg-[#FEF3B3] hover:text-[#0F3D75]'
    } disabled:opacity-40 disabled:cursor-not-allowed`;

  const previewWidthClass =
    previewViewport === 'mobile'
      ? 'max-w-[375px] mx-auto border border-[#EFE2A6] rounded-2xl shadow-md bg-white'
      : previewViewport === 'tablet'
      ? 'max-w-[768px] mx-auto border border-[#EFE2A6] rounded-2xl shadow-sm bg-white'
      : 'w-full bg-white';

  return (
    <div
      id={id}
      ref={containerRef}
      data-testid="lupanulla-rich-text-editor"
      className="rounded-2xl border border-[#CBD5E1] bg-white shadow-xs overflow-visible flex flex-col"
    >
      {/* Top Bar: Label, Mode Switcher (Edit / Split / Live Preview), Save State */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#F8FAFC] border-b border-slate-200 rounded-t-2xl">
        <div className="flex items-center gap-2 min-w-0">
          {label ? (
            <span className="text-xs font-extrabold text-[#0F3D75] tracking-tight truncate">
              {label}
            </span>
          ) : (
            <span className="text-[11px] font-bold text-[#0F3D75] uppercase tracking-wider">
              Rich Text Editor
            </span>
          )}
          {!compact && (
            <>
              <span className="hidden sm:inline-block h-3.5 w-px bg-slate-300 shrink-0" />
              <span className="hidden sm:inline-flex items-center gap-1 text-[10px] font-semibold text-[#16803C] whitespace-nowrap shrink-0">
                <Check size={11} /> XSS Sanitized
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Save State Indicator */}
          {saveState === 'saving' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F3D75] bg-[#EDF4FC] px-2.5 py-1 rounded-lg">
              <Loader2 size={12} className="animate-spin" /> Saving...
            </span>
          )}
          {saveState === 'saved' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16803C] bg-[#ECFDF3] px-2.5 py-1 rounded-lg">
              <Check size={12} /> Saved
            </span>
          )}
          {saveState === 'error' && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 px-2.5 py-1 rounded-lg"
              title={saveErrorMessage || 'Could not save changes'}
            >
              <AlertCircle size={12} /> {saveErrorMessage || 'Save error'}
            </span>
          )}

          {/* Edit / Split / Preview Switcher */}
          {showPreviewToggle && (
            <div
              role="group"
              aria-label="Editor view mode"
              className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                aria-pressed={viewMode === 'edit'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  viewMode === 'edit'
                    ? 'bg-[#0F3D75] text-white'
                    : 'text-slate-600 hover:text-[#0F3D75]'
                }`}
              >
                <Edit3 size={12} />
                <span>Edit</span>
              </button>
              {!compact && (
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  aria-pressed={viewMode === 'split'}
                  className={`hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    viewMode === 'split'
                      ? 'bg-[#0F3D75] text-white'
                      : 'text-slate-600 hover:text-[#0F3D75]'
                  }`}
                >
                  <Columns size={12} />
                  <span>Split</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                aria-pressed={viewMode === 'preview'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                  viewMode === 'preview'
                    ? 'bg-[#16803C] text-white'
                    : 'text-slate-600 hover:text-[#16803C]'
                }`}
              >
                <Eye size={12} />
                <span>Live Preview</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Professional Formatting Toolbar */}
      {viewMode !== 'preview' && !disabled && (
        <div
          role="toolbar"
          aria-label="Rich text formatting toolbar"
          className="relative flex flex-wrap items-center gap-1 px-2.5 py-2 bg-[#FFFDF7] border-b border-[#EFE2A6]"
        >
          {/* History: Undo / Redo */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            <button
              type="button"
              onClick={() => editor.chain().focus().undo().run()}
              disabled={!editor.can().undo()}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className={toolbarBtnClass(false)}
            >
              <Undo2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().redo().run()}
              disabled={!editor.can().redo()}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className={toolbarBtnClass(false)}
            >
              <Redo2 size={15} />
            </button>
          </div>

          {/* Font Family Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggleMenu('font')}
              aria-label="Font family"
              aria-expanded={openMenu === 'font'}
              title="Select font family"
              className="inline-flex items-center justify-between gap-1.5 h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#0F3D75] text-xs font-semibold text-slate-800 min-w-[118px] cursor-pointer"
            >
              <span className="truncate max-w-[92px]">
                {activeFontOption ? activeFontOption.label : 'Default Font'}
              </span>
              <ChevronDown size={13} className="text-slate-400 shrink-0" />
            </button>

            {openMenu === 'font' && (
              <div
                role="menu"
                aria-label="Font family options"
                className="absolute left-0 top-full mt-1.5 z-50 w-56 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl p-1.5 space-y-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleApplyFont('')}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    !activeFontOption ? 'bg-[#EDF4FC] text-[#0F3D75]' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span>Default (Plus Jakarta Sans)</span>
                  {!activeFontOption && <Check size={13} />}
                </button>
                {RICH_TEXT_FONTS.map((font) => {
                  const isSelected = activeFontOption?.family === font.family;
                  return (
                    <button
                      key={font.family}
                      type="button"
                      role="menuitem"
                      onMouseEnter={() => loadGoogleFont(font.family)}
                      onClick={() => handleApplyFont(font.family)}
                      style={{ fontFamily: font.cssValue }}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center justify-between cursor-pointer ${
                        isSelected ? 'bg-[#EDF4FC] text-[#0F3D75] font-bold' : 'text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span>{font.label}</span>
                      {isSelected && <Check size={13} className="text-[#0F3D75]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Font Size Dropdown + Custom Size */}
          <div className="relative pr-1.5 border-r border-slate-200">
            <button
              type="button"
              onClick={() => toggleMenu('size')}
              aria-label="Font size"
              aria-expanded={openMenu === 'size'}
              title="Select font size"
              className="inline-flex items-center justify-between gap-1 h-8 px-2 rounded-lg border border-slate-200 bg-white hover:border-[#0F3D75] text-xs font-semibold text-slate-800 min-w-[68px] cursor-pointer tabular-nums"
            >
              <span>{currentFontSizeAttr || 'Size'}</span>
              <ChevronDown size={13} className="text-slate-400 shrink-0" />
            </button>

            {openMenu === 'size' && (
              <div
                role="menu"
                aria-label="Font size options"
                className="absolute left-0 top-full mt-1.5 z-50 w-44 rounded-xl border border-slate-200 bg-white shadow-xl p-2 space-y-1.5"
              >
                <div className="grid grid-cols-3 gap-1">
                  {RICH_TEXT_FONT_SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleApplyFontSize(sz)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-semibold tabular-nums cursor-pointer ${
                        currentFontSizeAttr === sz
                          ? 'bg-[#0F3D75] text-white'
                          : 'bg-slate-50 text-slate-700 hover:bg-[#FEF3B3] hover:text-[#0F3D75]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
                <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1">
                  <input
                    type="number"
                    min={10}
                    max={72}
                    placeholder="Custom px"
                    aria-label="Custom font size in pixels"
                    value={customFontSize}
                    onChange={(e) => setCustomFontSize(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyFontSize(customFontSize);
                      }
                    }}
                    className="w-full px-2 py-1 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-[#0F3D75]"
                  />
                  <button
                    type="button"
                    onClick={() => handleApplyFontSize(customFontSize)}
                    className="px-2 py-1 rounded-md bg-[#0F3D75] text-white text-[11px] font-bold cursor-pointer"
                  >
                    Set
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyFontSize('')}
                  className="w-full py-1 text-[11px] font-semibold text-slate-500 hover:text-slate-900 text-center cursor-pointer"
                >
                  Reset to Default Size
                </button>
              </div>
            )}
          </div>

          {/* Headings & Paragraph */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            <button
              type="button"
              onClick={() => editor.chain().focus().setParagraph().run()}
              aria-label="Paragraph"
              aria-pressed={editor.isActive('paragraph')}
              title="Paragraph (Ctrl+Alt+0)"
              className={toolbarBtnClass(editor.isActive('paragraph'))}
            >
              <Pilcrow size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
              aria-label="Heading 1"
              aria-pressed={editor.isActive('heading', { level: 1 })}
              title="Heading 1 (Ctrl+Alt+1)"
              className={toolbarBtnClass(editor.isActive('heading', { level: 1 }))}
            >
              <Heading1 size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              aria-label="Heading 2"
              aria-pressed={editor.isActive('heading', { level: 2 })}
              title="Heading 2 (Ctrl+Alt+2)"
              className={toolbarBtnClass(editor.isActive('heading', { level: 2 }))}
            >
              <Heading2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              aria-label="Heading 3"
              aria-pressed={editor.isActive('heading', { level: 3 })}
              title="Heading 3 (Ctrl+Alt+3)"
              className={toolbarBtnClass(editor.isActive('heading', { level: 3 }))}
            >
              <Heading3 size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}
              aria-label="Heading 4"
              aria-pressed={editor.isActive('heading', { level: 4 })}
              title="Heading 4 (Ctrl+Alt+4)"
              className={toolbarBtnClass(editor.isActive('heading', { level: 4 }))}
            >
              <Heading4 size={15} />
            </button>
          </div>

          {/* Core Text Formatting: Bold, Italic, Underline, Strike, Sup, Sub */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBold().run()}
              aria-label="Bold"
              aria-pressed={editor.isActive('bold')}
              title="Bold (Ctrl+B)"
              className={toolbarBtnClass(editor.isActive('bold'))}
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleItalic().run()}
              aria-label="Italic"
              aria-pressed={editor.isActive('italic')}
              title="Italic (Ctrl+I)"
              className={toolbarBtnClass(editor.isActive('italic'))}
            >
              <Italic size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              aria-label="Underline"
              aria-pressed={editor.isActive('underline')}
              title="Underline (Ctrl+U)"
              className={toolbarBtnClass(editor.isActive('underline'))}
            >
              <UnderlineIcon size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleStrike().run()}
              aria-label="Strikethrough"
              aria-pressed={editor.isActive('strike')}
              title="Strikethrough (Ctrl+Shift+S)"
              className={toolbarBtnClass(editor.isActive('strike'))}
            >
              <Strikethrough size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
              aria-label="Superscript"
              aria-pressed={editor.isActive('superscript')}
              title="Superscript (x²)"
              className={toolbarBtnClass(editor.isActive('superscript'))}
            >
              <SuperscriptIcon size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleSubscript().run()}
              aria-label="Subscript"
              aria-pressed={editor.isActive('subscript')}
              title="Subscript (H₂O)"
              className={toolbarBtnClass(editor.isActive('subscript'))}
            >
              <SubscriptIcon size={15} />
            </button>
          </div>

          {/* Text Color & Background Highlight */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            {/* Text Color Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('color')}
                aria-label="Text color"
                aria-expanded={openMenu === 'color'}
                title="Text color"
                className={toolbarBtnClass(openMenu === 'color')}
              >
                <span className="flex flex-col items-center justify-center leading-none">
                  <Palette size={14} />
                  <span
                    className="w-4 h-1 rounded-full mt-0.5"
                    style={{ backgroundColor: currentColorAttr }}
                  />
                </span>
              </button>
              {openMenu === 'color' && (
                <div
                  role="dialog"
                  aria-label="Text color picker"
                  className="absolute left-0 top-full mt-1.5 z-50 w-56 rounded-xl border border-slate-200 bg-white shadow-xl p-3 space-y-2.5"
                >
                  <p className="text-[11px] font-bold text-slate-700">Text Color</p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {RICH_TEXT_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        title={c.label}
                        aria-label={`Set text color ${c.label}`}
                        onClick={() => {
                          editor.chain().focus().setColor(c.value).run();
                          setCustomTextColor(c.value);
                          setOpenMenu(null);
                        }}
                        className="w-7 h-7 rounded-lg border border-slate-200 hover:scale-110 transition-transform cursor-pointer flex items-center justify-center"
                        style={{ backgroundColor: c.value }}
                      >
                        {currentColorAttr.toLowerCase() === c.value.toLowerCase() && (
                          <Check size={12} className="text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                      <span>Custom:</span>
                      <input
                        type="color"
                        aria-label="Custom text color"
                        value={customTextColor}
                        onChange={(e) => {
                          setCustomTextColor(e.target.value);
                          editor.chain().focus().setColor(e.target.value).run();
                        }}
                        className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        editor.chain().focus().unsetColor().run();
                        setOpenMenu(null);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Highlight / Background Color Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('highlight')}
                aria-label="Highlight and background color"
                aria-expanded={openMenu === 'highlight'}
                title="Text highlight & background color"
                className={toolbarBtnClass(editor.isActive('highlight') || openMenu === 'highlight')}
              >
                <span className="flex flex-col items-center justify-center leading-none">
                  <Highlighter size={14} />
                  <span
                    className="w-4 h-1 rounded-full mt-0.5"
                    style={{ backgroundColor: currentHighlightAttr }}
                  />
                </span>
              </button>
              {openMenu === 'highlight' && (
                <div
                  role="dialog"
                  aria-label="Highlight color picker"
                  className="absolute left-0 top-full mt-1.5 z-50 w-56 rounded-xl border border-slate-200 bg-white shadow-xl p-3 space-y-2.5"
                >
                  <p className="text-[11px] font-bold text-slate-700">Highlight / Background</p>
                  <div className="grid grid-cols-6 gap-1.5">
                    {RICH_TEXT_HIGHLIGHTS.map((h) => (
                      <button
                        key={h.value}
                        type="button"
                        title={h.label}
                        aria-label={`Highlight ${h.label}`}
                        onClick={() => {
                          editor.chain().focus().setHighlight({ color: h.value }).run();
                          setCustomHighlightColor(h.value);
                          setOpenMenu(null);
                        }}
                        className="w-7 h-7 rounded-lg border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
                        style={{ backgroundColor: h.value }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                      <span>Custom:</span>
                      <input
                        type="color"
                        aria-label="Custom background highlight color"
                        value={customHighlightColor}
                        onChange={(e) => {
                          setCustomHighlightColor(e.target.value);
                          editor.chain().focus().setHighlight({ color: e.target.value }).run();
                        }}
                        className="w-7 h-7 rounded border border-slate-200 cursor-pointer"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        editor.chain().focus().unsetHighlight().unsetBackgroundColor().run();
                        setOpenMenu(null);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Alignment */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('left').run()}
              aria-label="Align left"
              aria-pressed={editor.isActive({ textAlign: 'left' })}
              title="Align Left"
              className={toolbarBtnClass(editor.isActive({ textAlign: 'left' }))}
            >
              <AlignLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('center').run()}
              aria-label="Align center"
              aria-pressed={editor.isActive({ textAlign: 'center' })}
              title="Align Center"
              className={toolbarBtnClass(editor.isActive({ textAlign: 'center' }))}
            >
              <AlignCenter size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('right').run()}
              aria-label="Align right"
              aria-pressed={editor.isActive({ textAlign: 'right' })}
              title="Align Right"
              className={toolbarBtnClass(editor.isActive({ textAlign: 'right' }))}
            >
              <AlignRight size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setTextAlign('justify').run()}
              aria-label="Justify text"
              aria-pressed={editor.isActive({ textAlign: 'justify' })}
              title="Justify"
              className={toolbarBtnClass(editor.isActive({ textAlign: 'justify' }))}
            >
              <AlignJustify size={15} />
            </button>
          </div>

          {/* Lists, Blockquote & Divider */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              aria-label="Bullet list"
              aria-pressed={editor.isActive('bulletList')}
              title="Bullet List"
              className={toolbarBtnClass(editor.isActive('bulletList'))}
            >
              <List size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              aria-label="Numbered list"
              aria-pressed={editor.isActive('orderedList')}
              title="Numbered List"
              className={toolbarBtnClass(editor.isActive('orderedList'))}
            >
              <ListOrdered size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              aria-label="Blockquote"
              aria-pressed={editor.isActive('blockquote')}
              title="Blockquote"
              className={toolbarBtnClass(editor.isActive('blockquote'))}
            >
              <Quote size={15} />
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              aria-label="Horizontal separator"
              title="Insert Horizontal Rule"
              className={toolbarBtnClass(false)}
            >
              <Minus size={15} />
            </button>
          </div>

          {/* Hyperlink & Table Tools */}
          <div className="flex items-center gap-0.5 pr-1.5 border-r border-slate-200">
            {/* Link Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={handleOpenLinkPopover}
                aria-label="Insert or edit hyperlink"
                aria-pressed={editor.isActive('link')}
                title="Insert / Edit Hyperlink"
                className={toolbarBtnClass(editor.isActive('link') || openMenu === 'link')}
              >
                <Link2 size={15} />
              </button>
              {openMenu === 'link' && (
                <div
                  role="dialog"
                  aria-label="Hyperlink settings"
                  className="absolute right-0 sm:left-0 top-full mt-1.5 z-50 w-72 rounded-xl border border-slate-200 bg-white shadow-xl p-3 space-y-2.5"
                >
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold text-slate-700">Hyperlink URL</span>
                    <input
                      type="text"
                      value={linkUrlInput}
                      onChange={(e) => {
                        setLinkUrlInput(e.target.value);
                        setLinkError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleApplyLink();
                        }
                      }}
                      placeholder="https://www.necta.go.tz"
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#0F3D75]"
                    />
                  </label>
                  {linkError && (
                    <p className="text-[11px] font-semibold text-red-600 leading-snug">{linkError}</p>
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        editor.chain().focus().extendMarkRange('link').unsetLink().run();
                        setOpenMenu(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      <Unlink size={12} /> Remove
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOpenMenu(null)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleApplyLink}
                        className="px-3 py-1 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-bold cursor-pointer"
                      >
                        Apply Link
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {editor.isActive('link') && (
              <button
                type="button"
                onClick={() => editor.chain().focus().extendMarkRange('link').unsetLink().run()}
                aria-label="Remove hyperlink"
                title="Remove Hyperlink"
                className={toolbarBtnClass(false)}
              >
                <Unlink size={14} />
              </button>
            )}

            {/* Table Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('table')}
                aria-label="Table tools"
                aria-pressed={isInTable}
                title="Insert or edit table"
                className={toolbarBtnClass(isInTable || openMenu === 'table')}
              >
                <TableIcon size={15} />
              </button>
              {openMenu === 'table' && (
                <div
                  role="menu"
                  aria-label="Table options"
                  className="absolute right-0 top-full mt-1.5 z-50 w-52 rounded-xl border border-slate-200 bg-white shadow-xl p-1.5 space-y-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold text-[#0F3D75] hover:bg-[#EDF4FC] flex items-center gap-2 cursor-pointer"
                  >
                    <Plus size={13} /> Insert 3 × 3 Table
                  </button>
                  {isInTable && (
                    <>
                      <div className="border-t border-slate-100 my-1" />
                      <button
                        type="button"
                        onClick={() => {
                          editor.chain().focus().addRowAfter().run();
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        + Add Row Below
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          editor.chain().focus().addColumnAfter().run();
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        + Add Column Right
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          editor.chain().focus().deleteRow().run();
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        − Delete Current Row
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          editor.chain().focus().deleteColumn().run();
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        − Delete Current Column
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          editor.chain().focus().deleteTable().run();
                          setOpenMenu(null);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg font-semibold text-red-600 hover:bg-red-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 size={13} /> Delete Table
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Clear Formatting & Shortcuts Info */}
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleClearFormatting}
              aria-label="Clear formatting"
              title="Clear all formatting"
              className={toolbarBtnClass(false)}
            >
              <RemoveFormatting size={15} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => toggleMenu('shortcuts')}
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts"
                className={toolbarBtnClass(openMenu === 'shortcuts')}
              >
                <Keyboard size={15} />
              </button>
              {openMenu === 'shortcuts' && (
                <div
                  role="dialog"
                  aria-label="Keyboard shortcuts"
                  className="absolute right-0 top-full mt-1.5 z-50 w-64 rounded-xl border border-slate-200 bg-white shadow-xl p-3 text-[11px] space-y-1.5 text-slate-700"
                >
                  <p className="font-extrabold text-[#0F3D75] uppercase tracking-wider text-[10px]">
                    Keyboard Shortcuts
                  </p>
                  <div className="flex justify-between"><span>Bold</span><kbd className="font-mono bg-slate-100 px-1.5 rounded">Ctrl+B</kbd></div>
                  <div className="flex justify-between"><span>Italic</span><kbd className="font-mono bg-slate-100 px-1.5 rounded">Ctrl+I</kbd></div>
                  <div className="flex justify-between"><span>Underline</span><kbd className="font-mono bg-slate-100 px-1.5 rounded">Ctrl+U</kbd></div>
                  <div className="flex justify-between"><span>Headings H1–H4</span><kbd className="font-mono bg-slate-100 px-1.5 rounded">Ctrl+Alt+1..4</kbd></div>
                  <div className="flex justify-between"><span>Undo / Redo</span><kbd className="font-mono bg-slate-100 px-1.5 rounded">Ctrl+Z / Ctrl+Y</kbd></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Editor & Live Preview Workspace */}
      <div
        className={
          viewMode === 'split'
            ? 'grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200'
            : 'block'
        }
      >
        {/* Editable Canvas */}
        {viewMode !== 'preview' && (
          <div className="bg-white overflow-y-auto overflow-x-auto max-h-[520px] min-w-0">
            <EditorContent editor={editor} />
          </div>
        )}

        {/* Live Preview Pane (Desktop / Tablet / Mobile Viewports) */}
        {(viewMode === 'preview' || viewMode === 'split') && (
          <div className="bg-[#FEF9D9]/70 p-4 flex flex-col gap-3 max-h-[520px] overflow-y-auto overflow-x-hidden min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#16803C] flex items-center gap-1.5">
                <Eye size={13} /> Public Live Preview
              </span>
              <div
                role="group"
                aria-label="Preview viewport size"
                className="inline-flex items-center gap-1 rounded-lg border border-[#EFE2A6] bg-white p-0.5"
              >
                <button
                  type="button"
                  onClick={() => setPreviewViewport('desktop')}
                  aria-label="Desktop preview"
                  aria-pressed={previewViewport === 'desktop'}
                  title="Desktop Preview"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    previewViewport === 'desktop'
                      ? 'bg-[#0F3D75] text-white'
                      : 'text-slate-600 hover:text-[#0F3D75]'
                  }`}
                >
                  <Monitor size={12} />
                  <span className="hidden sm:inline">Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('tablet')}
                  aria-label="Tablet preview"
                  aria-pressed={previewViewport === 'tablet'}
                  title="Tablet Preview (768px)"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    previewViewport === 'tablet'
                      ? 'bg-[#0F3D75] text-white'
                      : 'text-slate-600 hover:text-[#0F3D75]'
                  }`}
                >
                  <Tablet size={12} />
                  <span className="hidden sm:inline">Tablet</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport('mobile')}
                  aria-label="Mobile preview"
                  aria-pressed={previewViewport === 'mobile'}
                  title="Mobile Preview (375px)"
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    previewViewport === 'mobile'
                      ? 'bg-[#0F3D75] text-white'
                      : 'text-slate-600 hover:text-[#0F3D75]'
                  }`}
                >
                  <Smartphone size={12} />
                  <span className="hidden sm:inline">Mobile</span>
                </button>
              </div>
            </div>

            <div className={`w-full min-w-0 overflow-x-auto p-4 sm:p-5 transition-all ${previewWidthClass}`} style={{ minHeight }}>
              <RichTextRenderer
                html={currentHtml}
                emptyPlaceholder="Formatted preview will appear here as you type..."
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer Status Bar: Word Count & Character Count */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 bg-[#F8FAFC] border-t border-slate-200 rounded-b-2xl text-[11px] font-medium text-slate-500 tabular-nums">
        <div className="flex items-center gap-3">
          <span>
            <strong className="text-slate-800">{wordCount}</strong> {wordCount === 1 ? 'word' : 'words'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-800">{charCount}</strong> {charCount === 1 ? 'character' : 'characters'}
          </span>
        </div>
        <span className="text-[10px] text-slate-400">
          Lupanulla Global Rich Text Publishing
        </span>
      </div>
    </div>
  );
}
