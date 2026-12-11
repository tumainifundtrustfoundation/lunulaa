import React, { useState, useEffect } from 'react';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import {
  extractPlainText,
  plainTextToHtml,
  countWordsAndChars,
} from '../utils/richText';
import type { RichTextEditorProps } from './RichTextEditor';

function RichTextEditorFallback({
  value,
  onChange,
  label,
  placeholder = 'Start writing your educational content here...',
  minHeight = '220px',
  disabled = false,
  id,
}: RichTextEditorProps) {
  const [text, setText] = useState<string>(() => extractPlainText(value || ''));

  useEffect(() => {
    const incoming = extractPlainText(value || '');
    setText((prev) => (prev === incoming ? prev : incoming));
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextText = e.target.value;
    setText(nextText);
    const html = plainTextToHtml(nextText);
    const { words: wordCount, chars: charCount } = countWordsAndChars(nextText);
    onChange({
      html,
      json: {
        type: 'doc',
        content: nextText
          ? nextText.split(/\n{2,}/).map((para) => ({
              type: 'paragraph',
              content: para ? [{ type: 'text', text: para }] : [],
            }))
          : [],
      },
      plainText: nextText.trim(),
      wordCount,
      charCount,
    });
  };

  return (
    <div id={id} className="space-y-1.5">
      {label && (
        <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
          {label}
        </label>
      )}
      <textarea
        value={text}
        onChange={handleChange}
        disabled={disabled}
        placeholder={placeholder}
        style={{ minHeight }}
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:border-[#0F3D75] outline-none text-sm text-slate-800 resize-y"
      />
    </div>
  );
}

const LazyRichTextEditor = lazyWithRetry<React.ComponentType<RichTextEditorProps>>(
  () => import('./RichTextEditor'),
  RichTextEditorFallback
);

export default LazyRichTextEditor;
