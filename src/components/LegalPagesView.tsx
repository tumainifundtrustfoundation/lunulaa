import React from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  FileWarning,
  Scale,
  Mail,
  Clock,
  CheckCircle2,
  ExternalLink,
  BookOpen,
} from 'lucide-react';

export type LegalPageKind = 'privacy-policy' | 'dmca' | 'terms';

interface LegalPagesViewProps {
  page: LegalPageKind;
  onNavigate: (view: string, id?: string) => void;
}

const OFFICIAL_EMAIL = 'tumainifundtrustfoundation@gmail.com';

export default function LegalPagesView({ page, onNavigate }: LegalPagesViewProps) {
  const handleInternalLink = (e: React.MouseEvent<HTMLAnchorElement>, view: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(view);
  };

  const navItems: { id: LegalPageKind; href: string; label: string; icon: React.ReactNode }[] = [
    {
      id: 'privacy-policy',
      href: '/privacy-policy',
      label: 'Privacy Policy',
      icon: <ShieldCheck size={15} />,
    },
    {
      id: 'dmca',
      href: '/dmca',
      label: 'DMCA / Copyright',
      icon: <FileWarning size={15} />,
    },
    {
      id: 'terms',
      href: '/terms',
      label: 'Terms & Conditions',
      icon: <Scale size={15} />,
    },
  ];

  return (
    <div id={`${page}-view`} className="max-w-4xl mx-auto space-y-6 font-sans text-slate-900 pb-12">
      {/* Top Breadcrumb & Legal Page Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('portal')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D75] hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </button>

        <nav aria-label="Legal documents navigation" className="flex flex-wrap items-center gap-2">
          {navItems.map((item) => {
            const isActive = item.id === page;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => handleInternalLink(e, item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0F3D75] border-[#0F3D75] text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-[#0F3D75] hover:text-[#0F3D75]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </a>
            );
          })}
          <a
            href="/contact"
            onClick={(e) => handleInternalLink(e, 'contact')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#16803C]/30 bg-[#ECFDF3] text-[#16803C] hover:bg-[#16803C] hover:text-white transition-colors whitespace-nowrap"
          >
            <Mail size={14} />
            <span>Contact Us</span>
          </a>
        </nav>
      </div>

      {/* Main Legal Document Card */}
      <article className="bg-white rounded-2xl border border-[#EFE2A6] shadow-xs overflow-hidden">
        {page === 'privacy-policy' && (
          <>
            <header className="bg-[#FFFDF7] border-b border-slate-200 px-6 sm:px-10 py-7 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#16803C]">
                <ShieldCheck size={16} />
                <span>Lupanulla Elimu Hub &middot; Compliance &amp; User Privacy</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75] tracking-tight">
                Privacy Policy
              </h1>
              <p className="text-xs text-slate-500">
                Website: www.lupanulla.co.tz &middot; Effective Date: July 2026
              </p>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7 font-reading text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              <p className="text-slate-800">
                At <strong>Lupanulla Elimu Hub</strong> (accessible from{' '}
                <a href="https://www.lupanulla.co.tz" className="text-[#0F3D75] underline underline-offset-2">
                  www.lupanulla.co.tz
                </a>
                ), the privacy of our students, teachers, and visitors is one of our highest priorities. We respect your personal privacy and are committed to transparency regarding how information is collected, stored, and used when you browse study notes, past papers, or educational guides on our platform.
              </p>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  1. Information We Collect &amp; Log Files
                </h2>
                <p>
                  Lupanulla Elimu Hub follows standard web administration practices in using <strong>log files</strong>. When you visit our website, server log files record non-personally-identifiable technical data such as browser type, Internet Service Provider (ISP), date and time stamps, referring or exit pages, and general page interactions. This information is used solely to analyze site reliability, diagnose technical problems, prevent abuse, and improve the learning experience for students and teachers in Tanzania.
                </p>
                <p>
                  When you voluntarily register an account, upload approved educational resources, or submit an inquiry on our{' '}
                  <a
                    href="/contact"
                    onClick={(e) => handleInternalLink(e, 'contact')}
                    className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                  >
                    Contact Us
                  </a>{' '}
                  page, we collect only the details you directly provide (such as your name, email address, and message) to respond to your request or maintain your study workspace.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  2. Cookies and Local Storage
                </h2>
                <p>
                  Like most modern educational websites, Lupanulla Elimu Hub uses <strong>cookies</strong> and browser storage to remember your preferences (such as theme selection, language toggle, and offline study cache), keep your session secure, and understand which study resources are most useful so we can continuously improve user experience.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  3. Third-Party Advertising Partners (Monetag &amp; Ad Networks)
                </h2>
                <p>
                  To keep our educational notes, NECTA past papers, and revision tools free for students and educators across Tanzania, Lupanulla Elimu Hub partners with third-party advertising networks, including <strong>Monetag</strong> and <strong>Google AdSense</strong>.
                </p>
                <p>
                  These third-party ad servers or ad networks may use technologies such as <strong>cookies, JavaScript, or web beacons</strong> in their respective advertisements and links that appear on www.lupanulla.co.tz. When displayed, these tools automatically receive your IP address or browser signals to measure the effectiveness of their advertising campaigns and to personalize the advertising content you see based on your browsing interests.
                </p>
                <p>
                  Please note that Lupanulla Elimu Hub has no direct access to or control over the cookies used by third-party advertisers. You should consult the respective privacy policies of these third-party ad networks (including Monetag and Google) for more detailed information on their practices and opt-out instructions.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  4. How to Disable or Manage Cookies
                </h2>
                <p>
                  You have full control over cookie usage. You can choose to <strong>disable cookies through your individual browser settings</strong> (such as Chrome, Firefox, Safari, Edge, or mobile browsers) at any time. Detailed instructions for managing and clearing cookies can be found in your browser&rsquo;s help documentation. Please note that disabling certain essential cookies may affect sign-in persistence or personalized reading settings.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  5. Children&rsquo;s Information &amp; Data Protection
                </h2>
                <p>
                  Protecting young learners online is essential. Lupanulla Elimu Hub does not knowingly collect sensitive personal information from children under 13 without appropriate guardian or school oversight. If you believe a child has submitted personal details without consent, please contact us immediately and we will promptly delete such records.
                </p>
              </section>

              <section className="rounded-xl border border-slate-200 bg-[#F6F8FA] p-5 space-y-2 font-sans">
                <h2 className="font-display font-bold text-base text-slate-900">
                  6. Consent &amp; Privacy Questions
                </h2>
                <p className="text-xs sm:text-sm text-slate-600">
                  By using www.lupanulla.co.tz, you hereby consent to our Privacy Policy. For any privacy questions or data removal requests, please visit our{' '}
                  <a
                    href="/contact"
                    onClick={(e) => handleInternalLink(e, 'contact')}
                    className="font-semibold text-[#0F3D75] hover:underline"
                  >
                    Contact Us page
                  </a>{' '}
                  or email{' '}
                  <a href={`mailto:${OFFICIAL_EMAIL}`} className="font-semibold text-[#0F3D75] hover:underline">
                    {OFFICIAL_EMAIL}
                  </a>
                  .
                </p>
              </section>
            </div>
          </>
        )}

        {page === 'dmca' && (
          <>
            <header className="bg-[#FFFDF7] border-b border-slate-200 px-6 sm:px-10 py-7 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#16803C]">
                <FileWarning size={16} />
                <span>Intellectual Property &amp; Safe Harbor Compliance</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75] tracking-tight">
                DMCA &amp; Copyright Disclaimer
              </h1>
              <p className="text-xs text-slate-500">
                Website: www.lupanulla.co.tz &middot; Rapid Takedown Response: 24&ndash;48 Hours
              </p>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7 font-reading text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              <section className="rounded-xl border border-[#EFE2A6] bg-[#FFFDF7] p-5 space-y-2">
                <div className="flex items-center gap-2 font-sans font-bold text-sm text-[#0F3D75]">
                  <BookOpen size={16} className="text-[#16803C]" />
                  <span>Non-Commercial Educational Platform Statement</span>
                </div>
                <p className="text-slate-700">
                  <strong>Lupanulla Elimu Hub</strong> (www.lupanulla.co.tz) is strictly a <strong>non-commercial educational platform</strong> dedicated to supporting Tanzanian students and teachers with revision materials, curriculum study notes, examination timetables, and academic references.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  1. Respect for Intellectual Property Rights
                </h2>
                <p>
                  We deeply respect the intellectual property rights of authors, publishers, examination councils (including NECTA, TIE, TAMISEMI, and regional academic bodies), teachers, and content creators. <strong>Lupanulla Elimu Hub does not claim ownership over third-party exam papers, textbooks, embedded videos (such as YouTube), or external study resources</strong> indexed, referenced, or linked for revision and educational guidance. Embedded videos remain hosted on their original platforms (e.g., YouTube) with playback, views, and credit directed to the original creator&rsquo;s channel. Where known, original authors, institutions, and sources are duly credited.
                </p>
              </section>

              <section className="space-y-3">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  2. Official Copyright Takedown Procedure (24&ndash;48 Hours)
                </h2>
                <p>
                  If you are a copyright owner, publisher, video creator, or authorized legal representative and believe that any document, past paper, note, embedded video, or link appearing on Lupanulla Elimu Hub infringes upon your copyright or lacks proper attribution, please follow our official takedown procedure below:
                </p>
                <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                  <li>
                    <strong>Identify the exact URL(s):</strong> Copy the specific webpage link or document URL on{' '}
                    <span className="font-mono text-xs text-slate-800">www.lupanulla.co.tz</span> where the disputed content is located.
                  </li>
                  <li>
                    <strong>Provide proof of ownership:</strong> Include your full name or organization, valid contact email address, a description of the copyrighted work, and documentation or statement confirming that you are the copyright holder or authorized to act on their behalf.
                  </li>
                  <li>
                    <strong>Specify requested action:</strong> Indicate whether you would like the material permanently removed or properly credited with an attribution link.
                  </li>
                  <li>
                    <strong>Submit your notice:</strong> Send your request through our{' '}
                    <a
                      href="/contact"
                      onClick={(e) => handleInternalLink(e, 'contact')}
                      className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                    >
                      Contact Us page
                    </a>{' '}
                    (selecting <em>&ldquo;Copyright / DMCA Takedown Request&rdquo;</em>) or directly by email at{' '}
                    <a
                      href={`mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent('Copyright / DMCA Takedown Request - Lupanulla Elimu Hub')}`}
                      className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                    >
                      {OFFICIAL_EMAIL}
                    </a>
                    .
                  </li>
                </ol>
              </section>

              <section className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#16803C]">
                    <Clock size={15} />
                    <span>Guaranteed Compliance Window: 24&ndash;48 Hours</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700">
                    Upon receiving a valid notice with the exact URL and proof of ownership, our compliance team will review and remove or update the disputed content within <strong>24&ndash;48 hours</strong>.
                  </p>
                </div>
                <a
                  href="/contact"
                  onClick={(e) => handleInternalLink(e, 'contact')}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <Mail size={14} />
                  <span>Submit Takedown Notice</span>
                </a>
              </section>
            </div>
          </>
        )}

        {page === 'terms' && (
          <>
            <header className="bg-[#FFFDF7] border-b border-slate-200 px-6 sm:px-10 py-7 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#16803C]">
                <Scale size={16} />
                <span>Platform Rules &amp; Educational Usage Agreement</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75] tracking-tight">
                Terms &amp; Conditions
              </h1>
              <p className="text-xs text-slate-500">
                Website: www.lupanulla.co.tz &middot; Effective Date: July 2026
              </p>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7 font-reading text-sm sm:text-[15px] text-slate-700 leading-relaxed">
              <p className="text-slate-800">
                Welcome to <strong>Lupanulla Elimu Hub</strong> (www.lupanulla.co.tz). By accessing or using our website, study notes, past papers, or academic tools, you agree to comply with these Terms &amp; Conditions. If you do not agree with any part of these terms, please discontinue use of the platform.
              </p>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  1. Educational Guidance Only
                </h2>
                <p>
                  All study notes, revision summaries, past examination papers, timetables, grading calculators, and learning guides published on Lupanulla Elimu Hub are provided <strong>for educational guidance and academic revision only</strong>. While our team strives for accuracy aligned with Tanzanian syllabi, materials are intended to supplement&mdash;not replace&mdash;official curriculum textbooks, classroom instruction, and official notices issued by NECTA, TIE, TAMISEMI, TCU, NACTVET, or the Ministry of Education.
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  2. Prohibition of Unlawful Use &amp; Unauthorized Uploads
                </h2>
                <p>
                  Users agree to use this platform responsibly and strictly for lawful educational purposes. The following activities are <strong>strictly prohibited</strong>:
                </p>
                <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                  <li>
                    <strong>Unauthorized uploads:</strong> Uploading, posting, or sharing copyrighted textbooks, restricted documents, leaked active examination papers, or third-party materials without proper authorization or legal right.
                  </li>
                  <li>
                    <strong>Unlawful or abusive conduct:</strong> Using the website for any unlawful purpose, commercial scraping, malware distribution, spam, harassment in community spaces, or attempting to bypass security rules.
                  </li>
                  <li>
                    <strong>Commercial resale:</strong> Repackaging or reselling free public study resources downloaded from Lupanulla Elimu Hub without explicit written permission from the rightful owners.
                  </li>
                </ul>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  3. Right to Update, Modify, or Remove Content
                </h2>
                <p>
                  Lupanulla Elimu Hub <strong>reserves the right to update, edit, restrict, or remove any content, document, link, or user account at any time without prior notice</strong>, including to comply with curriculum updates, quality standards, or copyright takedown notices submitted under our{' '}
                  <a
                    href="/dmca"
                    onClick={(e) => handleInternalLink(e, 'dmca')}
                    className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                  >
                    DMCA &amp; Copyright Policy
                  </a>
                  .
                </p>
              </section>

              <section className="space-y-2.5">
                <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                  4. External Links &amp; Third-Party Services
                </h2>
                <p>
                  Our directory includes links to official government portals (such as NECTA, TAMISEMI, HESLB, and TCU) as well as verified scholarship and academic portals worldwide. Lupanulla Elimu Hub is not responsible for the availability, accuracy, or privacy practices of external third-party websites.
                </p>
              </section>

              <section className="rounded-xl border border-slate-200 bg-[#F6F8FA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                    <CheckCircle2 size={15} className="text-[#16803C]" />
                    <span>Questions about these Terms?</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Reach our administrative team via our Contact Us page or email {OFFICIAL_EMAIL}.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href="/contact"
                    onClick={(e) => handleInternalLink(e, 'contact')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors"
                  >
                    <span>Contact Us</span>
                    <ExternalLink size={13} />
                  </a>
                </div>
              </section>
            </div>
          </>
        )}
      </article>
    </div>
  );
}
