import React, { useState, useEffect } from 'react';
import { X, Download, BookOpen, Calendar, MapPin, Building2, FileText, ExternalLink, Eye, AlertCircle } from 'lucide-react';
import { PortalResource } from '../data/educationPortalData';
import { downloadPortalResourcePdf, resolvePdfPreviewUrl } from '../utils/resourceDownload';
import { incrementDocumentDownloads } from '../firebase';
import RichTextRenderer from './RichTextRenderer';

interface ResourcePreviewModalProps {
  resource: PortalResource | null;
  onClose: () => void;
  onOpenReader?: (documentId: string) => void;
}

export default function ResourcePreviewModal({
  resource,
  onClose,
  onOpenReader,
}: ResourcePreviewModalProps) {
  const [showPdfEmbed, setShowPdfEmbed] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setShowPdfEmbed(false);
    setDownloadError(null);
  }, [resource?.id]);

  if (!resource) return null;

  const previewUrl = resolvePdfPreviewUrl(resource.externalUrl);

  const handleDownload = async () => {
    setDownloadError(null);
    setDownloading(true);
    try {
      const result = await downloadPortalResourcePdf(resource, async () => {
        if (resource.documentId) {
          await incrementDocumentDownloads(resource.documentId);
        }
      });
      if (!result.ok) {
        setDownloadError(result.error || 'This document does not have an attached PDF file yet.');
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resource-preview-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/55 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-[#0F3D75] text-white px-6 py-5 flex items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <p className="text-xs font-medium text-blue-200">
              {resource.resourceType} · {resource.educationLevel} · {resource.classOrForm}
            </p>
            <h2
              id="resource-preview-title"
              className="font-display font-bold text-lg sm:text-xl leading-snug text-white"
            >
              {resource.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Metadata Strip */}
        <div className="px-6 py-3 bg-[#F6F8FA] border-b border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen size={13} className="text-[#0F3D75]" />
            {resource.subject}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar size={13} className="text-[#0F3D75]" />
            Year {resource.year} · Uploaded {resource.uploadDate}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={13} className="text-[#16803C]" />
            {resource.region}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 size={13} className="text-slate-500" />
            {resource.school}
          </span>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-slate-700">
          {downloadError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
              <span>{downloadError}</span>
            </div>
          )}

          {previewUrl && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Document Preview</h3>
                <button
                  type="button"
                  onClick={() => setShowPdfEmbed((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-[#0F3D75] text-xs font-semibold text-[#0F3D75] transition-colors cursor-pointer"
                >
                  <Eye size={13} />
                  {showPdfEmbed ? 'Hide Embedded PDF' : 'Preview PDF Inline'}
                </button>
              </div>
              {showPdfEmbed && (
                <div className="w-full h-[380px] rounded-xl border border-slate-200 overflow-hidden bg-slate-100">
                  <iframe
                    src={previewUrl}
                    title={`PDF Preview — ${resource.title}`}
                    className="w-full h-full border-0"
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-slate-900">Resource Summary</h3>
            <RichTextRenderer
              html={resource.summaryHtml}
              json={resource.summaryJson}
              fallbackText={resource.summary}
            />
          </div>

          {resource.previewSections.map((section, idx) => (
            <div key={idx} className="space-y-2.5 pt-4 border-t border-slate-100">
              <h4 className="text-sm font-bold text-[#0F3D75] flex items-center gap-2">
                <FileText size={15} className="text-[#16803C]" />
                {section.heading}
              </h4>
              <ul className="space-y-2 pl-4 list-disc text-sm text-slate-700 leading-relaxed">
                {section.points.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="px-6 py-4 bg-[#F6F8FA] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 tabular-nums">
            {resource.fileSize} · {resource.downloads.toLocaleString()} downloads
          </span>
          <div className="flex items-center gap-2.5">
            {resource.documentId && onOpenReader && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReader(resource.documentId!);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ExternalLink size={14} />
                Open Full Reader
              </button>
            )}
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#16803C] hover:bg-[#146C33] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download size={14} />
              {downloading ? 'Opening PDF...' : 'Download PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
