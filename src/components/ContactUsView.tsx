import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Mail,
  MapPin,
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  FileWarning,
  ExternalLink,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { UserProfile } from '../types';
import { submitFeedback } from '../firebase';

export type ContactSubjectOption =
  | 'General Inquiry'
  | 'Copyright / DMCA Takedown Request'
  | 'Educational Partnership'
  | 'Technical Support';

const SUBJECT_OPTIONS: ContactSubjectOption[] = [
  'General Inquiry',
  'Copyright / DMCA Takedown Request',
  'Educational Partnership',
  'Technical Support',
];

const OFFICIAL_EMAIL = 'info@lupanulla.co.tz';
const SERVICE_EMAIL = 'service@lupanulla.co.tz';

interface ContactUsViewProps {
  onNavigate: (view: string, id?: string) => void;
  user: User | null;
  userProfile: UserProfile | null;
  initialSubject?: ContactSubjectOption;
  language?: 'sw' | 'en';
}

export default function ContactUsView({
  onNavigate,
  user,
  userProfile,
  initialSubject = 'General Inquiry',
  language = 'sw',
}: ContactUsViewProps) {
  const isSw = language === 'sw';
  const [fullName, setFullName] = useState<string>(userProfile?.name || user?.displayName || '');
  const [emailAddress, setEmailAddress] = useState<string>(userProfile?.email || user?.email || '');
  const [subject, setSubject] = useState<ContactSubjectOption>(initialSubject);
  const [materialUrl, setMaterialUrl] = useState<string>('');
  const [message, setMessage] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subjectLabels: Record<ContactSubjectOption, string> = {
    'General Inquiry': isSw ? 'Ulizo la Jumla' : 'General Inquiry',
    'Copyright / DMCA Takedown Request': isSw
      ? 'Ombi la Hakimiliki / Kuondoa Maudhui (DMCA)'
      : 'Copyright / DMCA Takedown Request',
    'Educational Partnership': isSw ? 'Ushirikiano wa Kielimu' : 'Educational Partnership',
    'Technical Support': isSw ? 'Msaada wa Kiufundi' : 'Technical Support',
  };

  useEffect(() => {
    setSubject(initialSubject);
  }, [initialSubject]);

  useEffect(() => {
    if (!fullName && (userProfile?.name || user?.displayName)) {
      setFullName(userProfile?.name || user?.displayName || '');
    }
    if (!emailAddress && (userProfile?.email || user?.email)) {
      setEmailAddress(userProfile?.email || user?.email || '');
    }
  }, [userProfile, user]);

  const mapSubjectToFeedbackType = (
    selected: ContactSubjectOption
  ): 'copyright_report' | 'bug' | 'improvement' | 'other' => {
    if (selected === 'Copyright / DMCA Takedown Request') return 'copyright_report';
    if (selected === 'Technical Support') return 'bug';
    if (selected === 'Educational Partnership') return 'improvement';
    return 'other';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = emailAddress.trim();
    const trimmedUrl = materialUrl.trim();
    const trimmedMessage = message.trim();

    if (!trimmedName || !trimmedEmail || !trimmedMessage) {
      setError(
        isSw
          ? 'Tafadhali jaza Jina Kamili, Barua Pepe, na Ujumbe kabla ya kutuma.'
          : 'Please complete your Full Name, Email Address, and Message before submitting.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const structuredParts = [
        `Subject: ${subject}`,
        trimmedUrl ? `Page/Material URL: ${trimmedUrl}` : null,
        `Message:\n${trimmedMessage}`,
      ].filter(Boolean);

      // Keep within Firestore rules limit (<= 2000 characters)
      const combinedMessage = structuredParts.join('\n').slice(0, 1980);

      const docId = await submitFeedback({
        userId: user?.uid || `contact_guest_${Date.now()}`,
        userName: trimmedName,
        email: trimmedEmail,
        type: mapSubjectToFeedbackType(subject),
        subject,
        materialUrl: trimmedUrl || undefined,
        message: combinedMessage,
      });

      setSubmittedRef(docId);
      setMessage('');
      setMaterialUrl('');
    } catch (err: any) {
      console.error('Contact Us submission failed:', err);
      setError(
        isSw
          ? `Imeshindwa kutuma fomu sasa hivi. Tafadhali tutumie barua pepe moja kwa moja kupitia ${OFFICIAL_EMAIL} na timu yetu itajibu ndani ya saa 24–48.`
          : `We could not submit the online form right now. Please email us directly at ${OFFICIAL_EMAIL} and our team will respond within 24–48 hours.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleInternalLink = (e: React.MouseEvent<HTMLAnchorElement>, view: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(view);
  };

  return (
    <div id="contact-view" className="max-w-5xl mx-auto ds-stack font-sans text-slate-900 pb-12">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('portal')}
          className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0F3D75] hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{isSw ? 'Rudi Mwanzo' : 'Back to Home'}</span>
        </button>

        <div className="ds-btn-group text-[13px] font-semibold">
          <a
            href="/dmca"
            onClick={(e) => handleInternalLink(e, 'dmca')}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[10px] bg-white border border-slate-200 text-slate-700 hover:border-[#0F3D75] hover:text-[#0F3D75] transition-colors"
          >
            <FileWarning size={15} />
            <span>{isSw ? 'Sera ya DMCA' : 'DMCA Policy'}</span>
          </a>
          <a
            href="/privacy-policy"
            onClick={(e) => handleInternalLink(e, 'privacy-policy')}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[10px] bg-white border border-slate-200 text-slate-700 hover:border-[#0F3D75] hover:text-[#0F3D75] transition-colors"
          >
            <ShieldCheck size={15} />
            <span>{isSw ? 'Sera ya Faragha' : 'Privacy Policy'}</span>
          </a>
        </div>
      </div>

      {/* Page Header */}
      <header className="ds-panel bg-white border border-[#EFE2A6] space-y-3">
        <p className="ds-label text-[#16803C]">
          {isSw
            ? 'Lupanulla Elimu Hub · Msaada, Hakimiliki & Ushirikiano'
            : 'Lupanulla Elimu Hub · Support, Copyright Compliance & Partnerships'}
        </p>
        <h1 className="ds-h1 text-[#0F3D75]">
          {isSw ? 'Wasiliana Nasi' : 'Contact Us'}
        </h1>
        <p className="ds-body text-slate-600 max-w-3xl">
          {isSw
            ? 'Tunakaribisha maulizo kutoka kwa wamiliki wa hakimiliki, shule na taasisi za elimu Tanzania, wadau wa matangazo, walimu, na wanafunzi. Tumia fomu hapa chini au mawasiliano ya moja kwa moja kupata msaada wa haraka.'
            : 'We welcome inquiries from copyright owners, Tanzanian schools and educational institutions, advertising partners, teachers, and students. Use the form below or our direct contact details for prompt assistance.'}
        </p>
      </header>

      {/* Main Split: Contact Form + Direct Information */}
      <div className="grid grid-cols-1 lg:grid-cols-12 ds-grid items-start">
        {/* Left: Contact Form */}
        <section className="lg:col-span-7 ds-panel bg-white border border-slate-200 shadow-2xs">
          {submittedRef ? (
            <div
              role="status"
              aria-live="polite"
              className="py-8 text-center space-y-4"
            >
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-[#16803C] flex items-center justify-center mx-auto">
                <CheckCircle2 size={28} />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h2 className="ds-h2 text-slate-900">
                  {isSw ? 'Ujumbe Umepokelewa Kikamilifu' : 'Inquiry Received Successfully'}
                </h2>
                <p className="ds-body text-slate-600">
                  {isSw ? (
                    <>
                      Asante kwa kuwasiliana na <strong>Lupanulla Elimu Hub</strong>. Ujumbe wako kuhusu{' '}
                      <strong>{subjectLabels[subject]}</strong> umesajiliwa na utafanyiwa kazi ndani ya{' '}
                      <strong>saa 24–48</strong>.
                    </>
                  ) : (
                    <>
                      Thank you for contacting <strong>Lupanulla Elimu Hub</strong>. Your message regarding{' '}
                      <strong>{subject}</strong> has been logged for our team and will be reviewed within{' '}
                      <strong>24&ndash;48 hours</strong>.
                    </>
                  )}
                </p>
                <p className="text-[13px] font-mono text-slate-500">
                  {isSw ? 'Namba ya Kumbukumbu:' : 'Reference ID:'} {submittedRef}
                </p>
              </div>
              <div className="pt-2 ds-btn-group justify-center">
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white cursor-pointer"
                >
                  {isSw ? 'Tuma Ujumbe Mwingine' : 'Send Another Message'}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('portal')}
                  className="ds-btn border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  {isSw ? 'Rudi Mwanzo' : 'Return to Home'}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="border-b border-slate-100 pb-3 space-y-1">
                <h2 className="ds-h2 text-slate-900">
                  {isSw ? 'Tutumie Ujumbe' : 'Send Us a Message'}
                </h2>
                <p className="text-[14px] text-slate-500">
                  {isSw
                    ? 'Maombi yote ya hakimiliki (DMCA) na ukiukaji wa maudhui hupewa kipaumbele.'
                    : 'All copyright takedown notices and compliance requests are prioritized.'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-full-name" className="ds-label text-slate-700 block">
                    {isSw ? 'Jina Kamili' : 'Full Name'} <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="contact-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isSw ? 'mf. Asha Mohamed' : 'e.g. Asha Mohamed'}
                    className="ds-input w-full border border-slate-300 bg-[#F6F8FA] focus:bg-white px-4 text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="ds-label text-slate-700 block">
                    {isSw ? 'Barua Pepe' : 'Email Address'} <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder={isSw ? 'jina@mfano.co.tz' : 'you@example.com'}
                    className="ds-input w-full border border-slate-300 bg-[#F6F8FA] focus:bg-white px-4 text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-subject" className="ds-label text-slate-700 block">
                  {isSw ? 'Mada' : 'Subject'} <span className="text-red-600">*</span>
                </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as ContactSubjectOption)}
                  className="ds-input w-full border border-slate-300 bg-[#F6F8FA] focus:bg-white px-4 text-slate-900 focus:outline-none focus:border-[#0F3D75] cursor-pointer"
                >
                  {SUBJECT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {subjectLabels[opt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-material-url" className="ds-label text-slate-700 block">
                  {isSw ? 'Kiungo cha Ukurasa / Nyaraka' : 'Page / Material URL'}{' '}
                  <span className="text-slate-400 font-normal">
                    {isSw ? '(si lazima)' : '(optional)'}
                  </span>
                </label>
                <input
                  id="contact-material-url"
                  type="url"
                  value={materialUrl}
                  onChange={(e) => setMaterialUrl(e.target.value)}
                  placeholder="https://www.lupanulla.co.tz/..."
                  className="ds-input w-full border border-slate-300 bg-[#F6F8FA] focus:bg-white px-4 text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="ds-label text-slate-700 block">
                  {isSw ? 'Ujumbe' : 'Message'} <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    subject === 'Copyright / DMCA Takedown Request'
                      ? isSw
                        ? 'Eleza kazi yenye hakimiliki, ambatanisha uthibitisho wa umiliki, na thibitisha kiungo (URL) hapo juu...'
                        : 'Please describe the copyrighted work, include proof of ownership, and confirm the material URL above...'
                      : isSw
                        ? 'Tunawezaje kukusaidia leo?'
                        : 'How can we help you today?'
                  }
                  className="w-full rounded-[10px] border border-slate-300 bg-[#F6F8FA] focus:bg-white px-4 py-3 text-[15px] text-slate-900 focus:outline-none focus:border-[#0F3D75] leading-relaxed"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-[13px] text-red-800">
                  <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="ds-btn w-full sm:w-auto bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white cursor-pointer"
              >
                <Send size={16} />
                <span>
                  {submitting
                    ? isSw ? 'Inatuma Ujumbe...' : 'Sending Inquiry...'
                    : isSw ? 'Tuma Ujumbe' : 'Submit Inquiry'}
                </span>
              </button>
            </form>
          )}
        </section>

        {/* Right: Direct Contact Information */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="ds-panel bg-white border border-[#EFE2A6] space-y-5">
            <div className="border-b border-slate-100 pb-3 space-y-1">
              <h2 className="ds-h3 text-[#0F3D75]">
                {isSw ? 'Mawasiliano ya Moja kwa Moja' : 'Direct Contact Information'}
              </h2>
              <p className="text-[14px] text-slate-500">
                {isSw
                  ? 'Njia rasmi za mawasiliano za Lupanulla Elimu Hub.'
                  : 'Official communication channels for Lupanulla Elimu Hub.'}
              </p>
            </div>

            <div className="space-y-4 text-[15px]">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EDF4FC] text-[#0F3D75] flex items-center justify-center shrink-0">
                  <Mail size={17} />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="ds-label text-slate-500">
                    {isSw ? 'Barua Pepe Rasmi' : 'Official Emails'}
                  </p>
                  <a
                    href={`mailto:${OFFICIAL_EMAIL}`}
                    className="block font-semibold text-[#0F3D75] hover:underline break-all"
                  >
                    {OFFICIAL_EMAIL}
                  </a>
                  <a
                    href={`mailto:${SERVICE_EMAIL}`}
                    className="block font-semibold text-[#0F3D75] hover:underline break-all"
                  >
                    {SERVICE_EMAIL}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#ECFDF3] text-[#16803C] flex items-center justify-center shrink-0">
                  <MapPin size={17} />
                </div>
                <div>
                  <p className="ds-label text-slate-500">{isSw ? 'Mahali' : 'Location'}</p>
                  <p className="font-semibold text-slate-900">Tanzania</p>
                  <p className="text-[13px] text-slate-500">
                    {isSw
                      ? 'Dar es Salaam, Jamhuri ya Muungano wa Tanzania'
                      : 'Dar es Salaam, United Republic of Tanzania'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FEF9D9] text-[#0F3D75] flex items-center justify-center shrink-0 border border-[#EFE2A6]">
                  <Clock size={17} />
                </div>
                <div>
                  <p className="ds-label text-slate-500">
                    {isSw ? 'Muda wa Kujibu' : 'Response Time'}
                  </p>
                  <p className="font-semibold text-slate-900">
                    {isSw
                      ? 'Ndani ya saa 24–48 kwa maombi ya hakimiliki na msaada.'
                      : 'Within 24–48 hours for copyright and compliance inquiries.'}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-[14px] text-slate-600 leading-relaxed">
                {isSw
                  ? 'Unapendelea kufungua programu yako ya barua pepe moja kwa moja? Bonyeza hapa chini kutuma ujumbe.'
                  : 'Prefer opening your email client directly? Click below to compose a message to our compliance desk.'}
              </p>
              <a
                href={`mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent(`[Lupanulla Elimu Hub] ${subject}`)}`}
                className="ds-btn w-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800"
              >
                <Mail size={16} className="text-[#0F3D75]" />
                <span>{isSw ? 'Fungua Barua Pepe' : 'Open Email Client'}</span>
                <ExternalLink size={14} className="text-slate-400" />
              </a>
            </div>
          </div>

          <div className="ds-card bg-[#FFFDF7] border border-slate-200 space-y-2 text-[14px] text-slate-600 leading-relaxed">
            <p className="font-semibold text-slate-900">
              {isSw ? 'Wamiliki wa Hakimiliki & Wachapishaji' : 'Copyright Owners & Publishers'}
            </p>
            <p>
              {isSw ? (
                <>
                  Tafadhali soma{' '}
                  <a
                    href="/dmca"
                    onClick={(e) => handleInternalLink(e, 'dmca')}
                    className="font-semibold text-[#0F3D75] hover:underline"
                  >
                    Kanusho la DMCA &amp; Hakimiliki
                  </a>{' '}
                  kwa maelezo yanayohitajika kuondoa maudhui, ikiwemo kiungo (URL) na uthibitisho wa umiliki.
                </>
              ) : (
                <>
                  Please review our{' '}
                  <a
                    href="/dmca"
                    onClick={(e) => handleInternalLink(e, 'dmca')}
                    className="font-semibold text-[#0F3D75] hover:underline"
                  >
                    DMCA &amp; Copyright Disclaimer
                  </a>{' '}
                  for required takedown details, including the exact material URL and proof of ownership.
                </>
              )}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
