import React, { useState, useEffect, useRef } from 'react';
import { X, Download, BookOpen, Calendar, MapPin, Building2, FileText, ExternalLink, Eye, AlertCircle, Globe, ChevronRight } from 'lucide-react';
import { PortalResource } from '../data/educationPortalData';
import {
  downloadPortalResourcePdf,
  isGoogleDriveUrl,
  resolveDirectDownloadUrl,
  resolvePdfPreviewUrl,
} from '../utils/resourceDownload';
import { auth, fetchDocuments, incrementDocumentDownloads } from '../firebase';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { getRelatedPortalResources } from '../utils/relatedDocuments';
import RichTextRenderer from './RichTextRenderer';
import EducationalDisclaimerBox from './EducationalDisclaimerBox';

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
  const [activeResource, setActiveResource] = useState<PortalResource | null>(resource);
  const [showSummary, setShowSummary] = useState(false);
  const [useGoogleViewer, setUseGoogleViewer] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [relatedResources, setRelatedResources] = useState<PortalResource[]>([]);
  const [loadingRelated, setLoadingRelated] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveResource(resource);
  }, [resource]);

  useEffect(() => {
    setShowSummary(false);
    setUseGoogleViewer(false);
    setDownloadError(null);
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }

    if (!activeResource) {
      setRelatedResources([]);
      return;
    }

    let cancelled = false;
    const loadRelated = async () => {
      setLoadingRelated(true);
      try {
        const canSeeHidden = Boolean(auth.currentUser);
        const [approved, hidden] = await Promise.all([
          fetchDocuments({ status: 'approved' }),
          canSeeHidden ? fetchDocuments({ status: 'hidden' }) : Promise.resolve([]),
        ]);
        if (cancelled) return;
        const mapped = [...approved, ...hidden].map(mapDocumentToPortalResource);
        const related = getRelatedPortalResources(activeResource, mapped, 4);
        setRelatedResources(related);
      } catch (err) {
        if (!cancelled) {
          console.warn('ResourcePreviewModal loadRelated warning:', err);
          setRelatedResources([]);
        }
      } finally {
        if (!cancelled) setLoadingRelated(false);
      }
    };

    void loadRelated();
    return () => {
      cancelled = true;
    };
  }, [activeResource?.id]);

  if (!activeResource) return null;

  const isDrive = isGoogleDriveUrl(activeResource.externalUrl);
  const previewUrl = resolvePdfPreviewUrl(activeResource.externalUrl, useGoogleViewer);
  const directUrl = resolveDirectDownloadUrl(activeResource.externalUrl);

  const handleDownload = async () => {
    setDownloadError(null);
    setDownloading(true);
    try {
      const result = await downloadPortalResourcePdf(activeResource, async () => {
        if (activeResource.documentId) {
          await incrementDocumentDownloads(activeResource.documentId);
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
      className="fixed inset-0 z-[130] flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="resource-preview-title"
    >
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[94dvh]">
        {/* Header */}
        <div className="bg-[#0F3D75] text-white px-5 sm:px-6 py-4 flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <p className="font-accent text-xs font-medium text-blue-200">
              {activeResource.resourceType} · {activeResource.educationLevel} · {activeResource.classOrForm}
            </p>
            <h2
              id="resource-preview-title"
              className="font-display font-bold text-lg sm:text-xl leading-snug text-white"
            >
              {activeResource.title}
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
        <div className="px-5 sm:px-6 py-2.5 bg-[#F6F8FA] border-b border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen size={13} className="text-[#0F3D75]" />
            {activeResource.subject}
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
            <Calendar size={13} className="text-[#0F3D75]" />
            Year {activeResource.year} · {activeResource.uploadDate}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={13} className="text-[#16803C]" />
            {activeResource.region}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Building2 size={13} className="text-slate-500" />
            {activeResource.school}
          </span>
        </div>

        {/* Body: Actual PDF File Viewer Shown Immediately */}
        <div ref={bodyRef} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-slate-700 flex-1">
          {downloadError && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-red-600" />
              <span>{downloadError}</span>
            </div>
          )}

          {previewUrl ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200">
                <h3 className="font-accent text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <FileText size={15} className="text-[#0F3D75]" />
                  Faili la PDF (Live Document)
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {!isDrive && (
                    <button
                      type="button"
                      onClick={() => setUseGoogleViewer((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#0F3D75] text-[11px] font-semibold text-slate-700 hover:text-[#0F3D75] transition-colors cursor-pointer"
                    >
                      <Globe size={12} />
                      {useGoogleViewer ? 'Direct PDF View' : 'Google PDF Viewer'}
                    </button>
                  )}
                  {directUrl && (
                    <a
                      href={directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-[11px] font-semibold transition-colors"
                    >
                      <ExternalLink size={12} />
                      Open Tab
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSummary((prev) => !prev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:border-[#16803C] text-[11px] font-semibold text-slate-700 hover:text-[#16803C] transition-colors cursor-pointer"
                  >
                    <Eye size={12} />
                    {showSummary ? 'Ficha Maelezo' : 'Maelezo Mafupi'}
                  </button>
                </div>
              </div>

              <div className="w-full h-[52dvh] min-h-[300px] sm:h-[460px] md:h-[520px] rounded-xl border border-slate-300 overflow-hidden bg-slate-900 shadow-inner">
                <iframe
                  key={previewUrl}
                  src={previewUrl}
                  title={`PDF Preview — ${activeResource.title}`}
                  className="w-full h-full border-0 bg-white"
                  allowFullScreen
                />
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs sm:text-sm space-y-2">
              <p className="font-bold flex items-center gap-2">
                <AlertCircle size={16} className="text-amber-600 shrink-0" />
                Faili la PDF bado halijaambatanishwa kwenye nyaraka hii.
              </p>
              <p className="font-reading text-slate-700">
                Unaweza kusoma muhtasari wa maudhui hapa chini au kufungua Full Reader kama inapatikana.
              </p>
            </div>
          )}

          {(showSummary || !previewUrl) && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="font-serif text-sm font-bold text-slate-900">Muhtasari wa Nyaraka</h3>
              {activeResource.documentExcerpt && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F3D75] block">
                    Maandishi Halisi Kutoka Kwenye Document
                  </span>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line font-reading">
                    {activeResource.documentExcerpt}
                  </p>
                </div>
              )}
              <RichTextRenderer
                html={activeResource.summaryHtml}
                json={activeResource.summaryJson}
                fallbackText={activeResource.summary}
              />

              {activeResource.previewSections.map((section, idx) => (
                <div key={idx} className="space-y-2 pt-3 border-t border-slate-100">
                  <h4 className="font-accent text-sm font-bold text-[#0F3D75] flex items-center gap-2">
                    <FileText size={15} className="text-[#16803C]" />
                    {section.heading}
                  </h4>
                  <ul className="space-y-1.5 pl-4 list-disc font-reading text-sm text-slate-700 leading-relaxed">
                    {section.points.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* Related Documents inside Modal */}
          <div className="space-y-2.5 pt-3 border-t border-slate-200">
            <h3 className="font-accent text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <BookOpen size={15} className="text-[#0F3D75]" />
              Nyaraka Zinazohusiana (Related Documents)
            </h3>

            {loadingRelated ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[1, 2].map((i) => (
                  <div key={i} className="h-16 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : relatedResources.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {relatedResources.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => setActiveResource(rel)}
                    className="text-left p-3 rounded-xl border border-slate-200 hover:border-[#0F3D75] bg-slate-50/70 hover:bg-blue-50/40 transition-all cursor-pointer group flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#0F3D75]">
                        <span className="truncate">{rel.subject}</span>
                        <span>·</span>
                        <span className="text-slate-500">{rel.year}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 group-hover:text-[#0F3D75] line-clamp-1">
                        {rel.title}
                      </p>
                    </div>
                    <ChevronRight size={15} className="text-slate-400 group-hover:text-[#0F3D75] shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Hakuna nyaraka nyingine zilizohusiana zilizopatikana kwa sasa.
              </p>
            )}
          </div>

          <EducationalDisclaimerBox compact onLinkClick={onClose} />
        </div>

        {/* Actions */}
        <div className="px-4 sm:px-6 py-3.5 bg-[#F6F8FA] border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {activeResource.fileSize} · {activeResource.downloads.toLocaleString()} downloads
          </span>
          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {(activeResource.documentId || activeResource.id) && onOpenReader && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReader(activeResource.documentId || activeResource.id);
                }}
                className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
              >
                <ExternalLink size={14} />
                Open Full Reader
              </button>
            )}
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownload}
              className="flex-1 sm:flex-none min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#16803C] hover:bg-[#146C33] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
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
