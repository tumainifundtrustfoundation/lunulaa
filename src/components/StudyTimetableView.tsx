import React, { useEffect, useState } from 'react';
import { CalendarClock, Download, FileText, Upload } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { DocumentMetadata, UserProfile } from '../types';
import { fetchDocuments, incrementDocumentDownloads } from '../firebase';
import { formatGoogleDriveUrls } from '../utils/linkAutoDetector';

interface TimetablePdfItem {
  id: string;
  title: string;
  subtitle: string;
  level: string;
  year: string;
  pdfPath: string;
  externalUrl?: string;
  isFromDatabase?: boolean;
}

const DEFAULT_TIMETABLE_PDFS: TimetablePdfItem[] = [
  {
    id: 'necta-2026-timetable',
    title: 'NECTA 2026 National Examination Timetable',
    subtitle: 'PSLE, SFNA, FTNA, CSEE & ACSEE Official Schedule',
    level: 'All National Exams',
    year: '2026',
    pdfPath: '/pdfs/timetables/necta-2026-timetable.pdf',
  },
  {
    id: 'primary-psle-timetable',
    title: 'Primary Education Study Timetable (Standard I – VII)',
    subtitle: 'SFNA Standard IV & PSLE Standard VII Revision Schedule',
    level: 'Primary Education',
    year: '2026',
    pdfPath: '/pdfs/timetables/primary-psle-timetable.pdf',
  },
  {
    id: 'ftna-form2-timetable',
    title: 'Form Two National Assessment (FTNA) Timetable',
    subtitle: 'O-Level Form I & Form II Study & Exam Schedule',
    level: 'Secondary — Form II',
    year: '2026',
    pdfPath: '/pdfs/timetables/ftna-form2-timetable.pdf',
  },
  {
    id: 'olevel-csee-timetable',
    title: 'Form Four (CSEE) Study & Examination Timetable',
    subtitle: 'O-Level Form III & Form IV Science, Arts & Business',
    level: 'Secondary — Form IV',
    year: '2026',
    pdfPath: '/pdfs/timetables/olevel-csee-timetable.pdf',
  },
  {
    id: 'alevel-acsee-timetable',
    title: 'Advanced Level (ACSEE) Study & Examination Timetable',
    subtitle: 'Form V & Form VI Combinations (PCM, PCB, EGM, HGL, HKL, ECA)',
    level: 'Advanced Level',
    year: '2026',
    pdfPath: '/pdfs/timetables/alevel-acsee-timetable.pdf',
  },
  {
    id: 'university-college-timetable',
    title: 'University & College Semester Revision Timetable',
    subtitle: 'Diploma, Degree & Technical Education Weekly Schedule',
    level: 'Universities & Colleges',
    year: '2026',
    pdfPath: '/pdfs/timetables/university-college-timetable.pdf',
  },
];

interface StudyTimetableViewProps {
  userProfile?: UserProfile | null;
  onNavigate?: (view: string) => void;
}

export default function StudyTimetableView({
  userProfile,
  onNavigate,
}: StudyTimetableViewProps) {
  const [dbTimetables, setDbTimetables] = useState<TimetablePdfItem[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const isAdmin =
    userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  useEffect(() => {
    let active = true;
    fetchDocuments({ status: 'approved' })
      .then((docs: DocumentMetadata[]) => {
        if (!active) return;
        const matched = docs
          .filter((doc) => {
            const haystack = `${doc.category || ''} ${doc.title || ''} ${(doc.tags || []).join(' ')}`.toLowerCase();
            return haystack.includes('timetable') || haystack.includes('ratiba');
          })
          .map((doc) => {
            const formatted = doc.driveUrl ? formatGoogleDriveUrls(doc.driveUrl) : null;
            return {
              id: doc.id,
              title: doc.title,
              subtitle: doc.description || 'Uploaded Timetable PDF',
              level: doc.category || 'Timetable',
              year: String(doc.year || new Date().getFullYear()),
              pdfPath: '',
              externalUrl: formatted?.directUrl || doc.driveUrl || '',
              isFromDatabase: true,
            };
          });
        setDbTimetables(matched);
      })
      .catch(() => {
        // Fallback smoothly to default timetable PDF download list
      });
    return () => {
      active = false;
    };
  }, []);

  const allTimetables = [...dbTimetables, ...DEFAULT_TIMETABLE_PDFS];

  const generateFallbackPdf = (item: TimetablePdfItem) => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFillColor(15, 61, 117);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('LUPANULLA ELIMU HUB — TIMETABLE', 16, 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`${item.title} (${item.year})`, 16, 21);

    doc.setTextColor(30, 41, 59);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Level: ${item.level}`, 16, 40);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(item.subtitle, 16, 47);

    const days = [
      'Monday    | 16:00 - 17:30 Core Subject 1   | 18:00 - 19:30 Past Papers Drill',
      'Tuesday   | 16:00 - 17:30 Core Subject 2   | 18:00 - 19:30 Concept Review',
      'Wednesday | 16:00 - 17:30 Core Subject 3   | 18:00 - 19:30 Past Papers Drill',
      'Thursday  | 16:00 - 17:30 Core Subject 4   | 18:00 - 19:30 Practical / Diagrams',
      'Friday    | 16:00 - 17:30 Core Subject 5   | 18:00 - 19:30 Weekly Revision Quiz',
      'Saturday  | 09:00 - 11:00 Timed Mock Paper | 15:00 - 17:00 Marking & Corrections',
      'Sunday    | 15:00 - 17:00 Summary Notes & Next Week Preparation',
    ];

    let y = 60;
    for (const row of days) {
      doc.text(row, 16, y);
      y += 9;
    }

    doc.save(`${item.id}.pdf`);
  };

  const handleDownloadPdf = async (item: TimetablePdfItem) => {
    setDownloadingId(item.id);
    try {
      if (item.isFromDatabase && item.externalUrl) {
        incrementDocumentDownloads(item.id).catch(() => {});
        const link = document.createElement('a');
        link.href = item.externalUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.download = `${item.id}.pdf`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        return;
      }

      if (item.pdfPath) {
        const response = await fetch(item.pdfPath, { method: 'HEAD' });
        const contentType = response.headers.get('content-type') || '';
        if (response.ok && contentType.toLowerCase().includes('pdf')) {
          const link = document.createElement('a');
          link.href = item.pdfPath;
          link.download = `${item.id}.pdf`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          return;
        }
      }

      generateFallbackPdf(item);
    } catch {
      generateFallbackPdf(item);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div id="study-timetable-view" className="space-y-6 font-sans text-slate-900 pb-12">
      {/* Clean Header */}
      <section className="bg-[#FFFDF7] rounded-2xl border border-[#EFE2A6] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#16803C]">
            PDF Timetables · Ratiba za PDF
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75] flex items-center gap-2.5">
            <CalendarClock size={26} className="text-[#16803C] shrink-0" />
            <span>Timetables (PDF Downloads)</span>
          </h1>
          <p className="text-sm text-slate-600">
            Pakua ratiba za masomo na mitihani moja kwa moja katika mfumo wa PDF.
          </p>
        </div>

        {isAdmin && onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('upload')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload size={14} />
            <span>Upload Timetable PDF</span>
          </button>
        )}
      </section>

      {/* Download-Only Timetable PDF List */}
      <section aria-label="Timetable PDF Downloads" className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {allTimetables.map((item) => {
          const isBusy = downloadingId === item.id;
          return (
            <article
              key={item.id}
              className="bg-[#FFFDF7] rounded-xl border border-[#EFE2A6] hover:border-[#0F3D75]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#FEF3B3] text-[#0F3D75] flex items-center justify-center shrink-0 mt-0.5">
                  <FileText size={20} />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold text-[#16803C]">
                    {item.level} · {item.year} · PDF
                  </p>
                  <h2 className="font-display font-bold text-base text-slate-900 leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-600 line-clamp-2">
                    {item.subtitle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDownloadPdf(item)}
                disabled={isBusy}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download size={14} />
                <span>{isBusy ? 'Preparing...' : 'Download PDF'}</span>
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}
