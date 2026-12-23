import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  MapPin,
  Share2,
} from 'lucide-react';
import {
  NECTA_2026_GUIDES,
  NECTA_2026_GUIDE_LIST,
  TANZANIA_ALL_REGIONS,
  type NectaGuideSlug,
} from '../data/necta2026Guides';
import { getViewHref } from '../utils/seoRoutes';

interface NectaResultGuideViewProps {
  guideSlug: NectaGuideSlug;
  onNavigate: (view: string, id?: string) => void;
}

export default function NectaResultGuideView({
  guideSlug,
  onNavigate,
}: NectaResultGuideViewProps) {
  const guide = NECTA_2026_GUIDES[guideSlug];
  const otherGuides = NECTA_2026_GUIDE_LIST.filter((g) => g.slug !== guideSlug);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, view: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(view);
  };

  return (
    <div id={`necta-guide-${guide.slug}`} className="space-y-8 font-sans text-slate-900 pb-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <a
          href={getViewHref('portal')}
          onClick={(e) => handleLinkClick(e, 'portal')}
          className="hover:text-[#0F3D75] font-medium"
        >
          Nyumbani
        </a>
        <span>/</span>
        <a
          href={getViewHref('results')}
          onClick={(e) => handleLinkClick(e, 'results')}
          className="hover:text-[#0F3D75] font-medium"
        >
          Matokeo ya NECTA 2026
        </a>
        <span>/</span>
        <span className="text-[#0F3D75] font-semibold">{guide.code} 2026</span>
      </nav>

      {/* Hero Section */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="space-y-3 max-w-3xl">
          <p className="inline-flex items-center gap-2 text-xs font-bold text-[#16803C]">
            <CalendarClock size={14} className="shrink-0" />
            <span>{guide.badgeText}</span>
          </p>
          <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#0F3D75] leading-tight">
            {guide.h1}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-500">{guide.englishSubtitle}</p>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{guide.intro}</p>
        </div>

        {/* Official Notice Box */}
        <div className="rounded-xl bg-[#FFFDF7] border border-[#EFE2A6] p-4 sm:p-5 flex items-start gap-3">
          <Award size={20} className="text-[#0F3D75] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="font-display font-bold text-sm sm:text-base text-[#0F3D75]">
              {guide.statusNoteTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {guide.statusNoteBody}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={guide.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <span>{guide.officialPortalLabel}</span>
            <ExternalLink size={15} />
          </a>
          <a
            href={guide.officialHomeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#F6F8FA] hover:bg-slate-100 border border-slate-200 text-[#0F3D75] text-xs sm:text-sm font-semibold transition-colors"
          >
            <span>www.necta.go.tz</span>
            <ExternalLink size={14} />
          </a>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(guide.whatsappShareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#16803C] hover:bg-[#146C33] text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <Share2 size={14} />
            <span>Share WhatsApp</span>
          </a>
        </div>
      </section>

      {/* Steps + Grade Scale */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-4">
          <h2 className="font-display font-bold text-xl text-[#0F3D75]">
            {guide.stepsTitle}
          </h2>
          <ol className="space-y-3">
            {guide.steps.map((step, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 leading-relaxed">
                <span className="w-6 h-6 rounded-full bg-[#0F3D75] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-4">
            <a
              href={getViewHref('calculator')}
              onClick={(e) => handleLinkClick(e, 'calculator')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D75] hover:underline"
            >
              <Calculator size={14} />
              <span>Kikokotoo cha Division (NECTA)</span>
            </a>
            <a
              href={getViewHref('mitihani')}
              onClick={(e) => handleLinkClick(e, 'mitihani')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16803C] hover:underline"
            >
              <BookOpen size={14} />
              <span>Mitihani ya Zamani (Past Papers)</span>
            </a>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 space-y-4">
          <h2 className="font-display font-bold text-lg text-[#0F3D75]">
            {guide.gradeTitle}
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Daraja</th>
                  <th className="py-2 pr-3 font-semibold">Alama / Pointi</th>
                  <th className="py-2 font-semibold">Maelezo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {guide.gradeRows.map((row) => (
                  <tr key={row.grade}>
                    <td className="py-2.5 pr-3 font-bold text-[#0F3D75] whitespace-nowrap">{row.grade}</td>
                    <td className="py-2.5 pr-3 text-slate-700 whitespace-nowrap">{row.range}</td>
                    <td className="py-2.5 text-slate-600">{row.remark}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Kumbuka: Lupanulla Elimu Hub si tovuti rasmi ya NECTA; viungo vyote vya matokeo vinakupeleka moja kwa moja kwenye tovuti rasmi za Baraza la Mitihani la Tanzania.
          </p>
        </section>
      </div>

      {/* All Regions Grid */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <h2 className="font-display font-bold text-xl text-[#0F3D75] flex items-center gap-2">
            <MapPin size={19} className="text-[#16803C] shrink-0" />
            <span>{guide.regionsHeading}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
            {guide.regionsIntro}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
          {TANZANIA_ALL_REGIONS.map((region) => (
            <a
              key={region}
              href={guide.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-[#F6F8FA] hover:bg-blue-50 border border-slate-200 hover:border-[#0F3D75] text-xs font-semibold text-slate-800 hover:text-[#0F3D75] transition-colors"
            >
              <span className="truncate">{region}</span>
              <ExternalLink size={11} className="shrink-0 text-slate-400" />
            </a>
          ))}
        </div>
      </section>

      {/* FAQs (1-to-1 match with FAQPage JSON-LD) */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
        <h2 className="font-display font-bold text-xl text-[#0F3D75] flex items-center gap-2">
          <HelpCircle size={19} className="text-[#16803C] shrink-0" />
          <span>Maswali Yanayoulizwa Mara kwa Mara (FAQ)</span>
        </h2>
        <div className="divide-y divide-slate-100">
          {guide.faqs.map((faq, idx) => (
            <article key={idx} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
              <h3 className="font-display font-bold text-sm sm:text-base text-slate-900">
                {faq.question}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{faq.answer}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Cross-links to other 2026 Result Guides */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display font-bold text-lg text-[#0F3D75]">
            Matokeo Mengine ya NECTA 2026
          </h2>
          <a
            href={getViewHref('results')}
            onClick={(e) => handleLinkClick(e, 'results')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D75] hover:underline"
          >
            <ArrowLeft size={13} />
            <span>Rudi Kituo cha Matokeo NECTA</span>
          </a>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {otherGuides.map((other) => (
            <a
              key={other.slug}
              href={getViewHref(other.view)}
              onClick={(e) => handleLinkClick(e, other.view)}
              className="group bg-white rounded-xl border border-slate-200 hover:border-[#0F3D75] p-5 flex items-start justify-between gap-4 transition-colors"
            >
              <div className="space-y-1">
                <p className="text-[11px] font-bold text-[#16803C] flex items-center gap-1.5">
                  <CheckCircle2 size={12} />
                  <span>{other.code} · {other.yearLabel}</span>
                </p>
                <h3 className="font-display font-bold text-sm sm:text-base text-[#0F3D75] group-hover:underline">
                  {other.h1}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2">{other.intro}</p>
              </div>
              <ArrowRight size={16} className="text-slate-400 group-hover:text-[#0F3D75] shrink-0 mt-1" />
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
