import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Mail,
  Phone,
  MessageCircle,
  ArrowRight,
  GraduationCap,
  ShieldCheck,
  Users,
  HelpCircle,
} from 'lucide-react';
import Logo from './Logo';
import RichTextRenderer from './RichTextRenderer';
import { fetchSiteContent } from '../firebase';
import { SiteContentEntry } from '../types';
import { PAYMENT_PHONE, PAYMENT_PHONE_INTL } from '../utils/paymentConfig';

interface AboutUsViewProps {
  onNavigate: (view: string, id?: string) => void;
}

export default function AboutUsView({ onNavigate }: AboutUsViewProps) {
  const [aboutIntro, setAboutIntro] = useState<SiteContentEntry | null>(null);
  const [cmsFaqs, setCmsFaqs] = useState<SiteContentEntry[]>([]);

  useEffect(() => {
    let active = true;
    fetchSiteContent().then((entries) => {
      if (!active) return;
      const intro = entries.find((e) => e.sectionType === 'page' && e.slug === 'about-us-intro');
      if (intro) setAboutIntro(intro);
      setCmsFaqs(entries.filter((e) => e.sectionType === 'faq'));
    });
    return () => { active = false; };
  }, []);
  const officialPartners = [
    { name: 'NECTA — National Examinations Council of Tanzania', url: 'https://www.necta.go.tz/' },
    { name: 'TIE — Tanzania Institute of Education', url: 'https://www.tie.go.tz/' },
    { name: 'PO-RALG (OR-TAMISEMI) — Selections Portal', url: 'https://selform.tamisemi.go.tz/' },
    { name: 'TCU — Tanzania Commission for Universities', url: 'https://www.tcu.go.tz/' },
    { name: 'NACTVET — Technical & Vocational Education', url: 'https://www.nactvet.go.tz/' },
    { name: 'HESLB — Higher Education Students’ Loans Board', url: 'https://olas.heslb.go.tz/' },
  ];

  return (
    <div id="about-us-view" className="ds-stack font-sans text-slate-900 pb-12">
      {/* Intro Hero */}
      <section className="ds-panel bg-white border border-slate-200 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-3">
            <Logo size="md" />
            <p className="ds-label text-[#16803C]">
              About Lupanulla Elimu Hub
            </p>
          </div>
          <h1 className="ds-h1 text-[#0F3D75] text-balance">
            Built to Make Quality Tanzanian Education Accessible to Every Learner
          </h1>
          {aboutIntro ? (
            <RichTextRenderer
              html={aboutIntro.contentHtml}
              json={aboutIntro.contentJson}
              fallbackText={aboutIntro.plainText}
            />
          ) : (
            <p className="ds-body text-slate-600">
              Lupanulla Elimu Hub is a comprehensive digital education resource centre serving students, teachers, parents, and institutions across Tanzania—bringing together curriculum-aligned notes, national and regional examination papers, verified NECTA &amp; TAMISEMI portals, teachers&rsquo; planning tools, and interactive revision utilities in one clear platform.
            </p>
          )}
          <div className="ds-btn-group pt-2">
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white cursor-pointer"
            >
              <span>Explore Resource Library</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('feedback')}
              className="ds-btn border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 cursor-pointer"
            >
              <span>Send Feedback</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-200 aspect-[4/3]">
          <img
            src="/images/news-campus.jpg"
            alt="Tanzanian higher education campus walkway"
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Core Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 ds-grid">
        {[
          {
            icon: BookOpen,
            title: 'Complete Academic Coverage',
            desc: 'Structured resources from Nursery and Primary (Standard I–VII) through Secondary O-Level, A-Level, NACTVET Colleges, Universities, VETA, and Professional Courses.',
          },
          {
            icon: Users,
            title: 'Empowering Tanzanian Teachers',
            desc: 'Dedicated competence-based Lesson Plans, Schemes of Work, Academic Reports, Assessment Tools, and automated class results processing.',
          },
          {
            icon: ShieldCheck,
            title: 'Verified Academic Guidance',
            desc: 'Direct, verified links to official Tanzanian examination, admission, and student loan authorities—eliminating misinformation during critical results and selection windows.',
          },
        ].map((pillar) => {
          const Icon = pillar.icon;
          return (
            <div
              key={pillar.title}
              className="ds-card bg-white border border-slate-200 space-y-3"
            >
              <div className="w-10 h-10 rounded-lg bg-[#EDF4FC] text-[#0F3D75] flex items-center justify-center">
                <Icon size={20} />
              </div>
              <h2 className="ds-h3 text-slate-900">{pillar.title}</h2>
              <p className="text-[15px] text-slate-600 leading-relaxed">{pillar.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Official Links & Contact */}
      <section className="grid grid-cols-1 lg:grid-cols-2 ds-grid">
        <div className="ds-panel bg-white border border-slate-200 space-y-4">
          <div className="flex items-center gap-2.5 text-[#0F3D75]">
            <GraduationCap size={22} />
            <h2 className="ds-h2 text-slate-900">
              Official Tanzanian Education Authorities
            </h2>
          </div>
          <p className="ds-body text-slate-600">
            We reference and link directly to official government examination and accreditation portals for student verification:
          </p>
          <ul className="divide-y divide-slate-100 border-t border-slate-100">
            {officialPartners.map((partner) => (
              <li key={partner.name} className="py-3 flex items-center justify-between gap-3">
                <span className="text-[14px] font-medium text-slate-800 flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-[#16803C] shrink-0" />
                  {partner.name}
                </span>
                <a
                  href={partner.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[14px] font-semibold text-[#0F3D75] hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  Visit <ExternalLink size={13} />
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="ds-panel bg-[#0F3D75] text-white flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="ds-label text-[#86EFAC]">Contact &amp; Editorial Desk</p>
            <h2 className="ds-h2 text-white">
              Partner With Us or Submit Materials
            </h2>
            <p className="ds-body text-blue-100">
              Schools, teachers, authors, and educational organizations can share regional mock exams, study notes, or inquiries with our editorial team in Dar es Salaam, Tanzania.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <a
              href="mailto:info@lupanulla.co.tz"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 transition-colors"
            >
              <Mail size={16} className="text-[#86EFAC] shrink-0" />
              <span className="truncate">info@lupanulla.co.tz</span>
            </a>
            <a
              href="mailto:service@lupanulla.co.tz"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 transition-colors"
            >
              <Mail size={16} className="text-[#86EFAC] shrink-0" />
              <span className="truncate">service@lupanulla.co.tz</span>
            </a>
            <a
              href={`tel:${PAYMENT_PHONE}`}
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 transition-colors"
            >
              <Phone size={16} className="text-[#86EFAC] shrink-0" />
              <span className="font-mono">{PAYMENT_PHONE_INTL} (Dar es Salaam, Tanzania)</span>
            </a>
            <a
              href="https://whatsapp.com/channel/0029Vb7zr5U0AgWJSliYQe2Q"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] font-semibold transition-colors"
            >
              <MessageCircle size={16} className="shrink-0" />
              <span>Join Official WhatsApp Education Channel</span>
            </a>
            <a
              href="https://t.me/lupanullaelimuhub"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0088cc] hover:bg-[#0077b5] font-semibold transition-colors"
            >
              <MessageCircle size={16} className="shrink-0" />
              <span>Join Official Telegram Education Channel</span>
            </a>
          </div>
        </div>
      </section>

      {/* Admin-Published FAQs & Information Sections */}
      {cmsFaqs.length > 0 && (
        <section className="ds-panel bg-white border border-slate-200 space-y-5">
          <div className="flex items-center gap-2.5 text-[#0F3D75]">
            <HelpCircle size={22} className="text-[#16803C]" />
            <h2 className="ds-h2 text-slate-900">
              Frequently Asked Questions &amp; Information Guides
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 ds-grid">
            {cmsFaqs.map((faq) => (
              <div key={faq.id} className="ds-card border border-slate-200 bg-[#F6F8FA] space-y-2">
                <h3 className="ds-h3 text-[#0F3D75]">{faq.title}</h3>
                <RichTextRenderer
                  html={faq.contentHtml}
                  json={faq.contentJson}
                  fallbackText={faq.plainText}
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
