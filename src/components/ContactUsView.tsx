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
}

export default function ContactUsView({
  onNavigate,
  user,
  userProfile,
  initialSubject = 'General Inquiry',
}: ContactUsViewProps) {
  const [fullName, setFullName] = useState<string>(userProfile?.name || user?.displayName || '');
  const [emailAddress, setEmailAddress] = useState<string>(userProfile?.email || user?.email || '');
  const [subject, setSubject] = useState<ContactSubjectOption>(initialSubject);
  const [materialUrl, setMaterialUrl] = useState<string>('');
  const [message, setMessage] = useState<string>('');

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setError('Please complete your Full Name, Email Address, and Message before submitting.');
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
        `We could not submit the online form right now. Please email us directly at ${OFFICIAL_EMAIL} and our team will respond within 24–48 hours.`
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
    <div id="contact-view" className="max-w-5xl mx-auto space-y-6 font-sans text-slate-900 pb-12">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('portal')}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F3D75] hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <a
            href="/dmca"
            onClick={(e) => handleInternalLink(e, 'dmca')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#0F3D75] hover:text-[#0F3D75] transition-colors"
          >
            <FileWarning size={14} />
            <span>DMCA Policy</span>
          </a>
          <a
            href="/privacy-policy"
            onClick={(e) => handleInternalLink(e, 'privacy-policy')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-[#0F3D75] hover:text-[#0F3D75] transition-colors"
          >
            <ShieldCheck size={14} />
            <span>Privacy Policy</span>
          </a>
        </div>
      </div>

      {/* Page Header */}
      <header className="bg-white rounded-2xl border border-[#EFE2A6] p-6 sm:p-8 space-y-2">
        <p className="text-xs font-semibold text-[#16803C]">
          Lupanulla Elimu Hub &middot; Support, Copyright Compliance &amp; Partnerships
        </p>
        <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#0F3D75] tracking-tight">
          Contact Us
        </h1>
        <p className="font-reading text-sm sm:text-base text-slate-600 max-w-3xl leading-relaxed">
          We welcome inquiries from copyright owners, Tanzanian schools and educational institutions, advertising partners, teachers, and students. Use the form below or our direct contact details for prompt assistance.
        </p>
      </header>

      {/* Main Split: Contact Form + Direct Information */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Contact Form */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-2xs">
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
                <h2 className="font-display font-bold text-xl text-slate-900">
                  Inquiry Received Successfully
                </h2>
                <p className="font-reading text-sm text-slate-600 leading-relaxed">
                  Thank you for contacting <strong>Lupanulla Elimu Hub</strong>. Your message regarding{' '}
                  <strong>{subject}</strong> has been logged for our team and will be reviewed within{' '}
                  <strong>24&ndash;48 hours</strong>.
                </p>
                <p className="text-xs font-mono text-slate-500">
                  Reference ID: {submittedRef}
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setSubmittedRef(null)}
                  className="px-4 py-2.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Send Another Message
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('portal')}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Return to Home
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="border-b border-slate-100 pb-3">
                <h2 className="font-display font-bold text-lg text-slate-900">
                  Send Us a Message
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  All copyright takedown notices and compliance requests are prioritized.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="contact-full-name" className="text-xs font-semibold text-slate-700 block">
                    Full Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="contact-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Asha Mohamed"
                    className="w-full rounded-lg border border-slate-300 bg-[#F6F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="text-xs font-semibold text-slate-700 block">
                    Email Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 bg-[#F6F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-subject" className="text-xs font-semibold text-slate-700 block">
                  Subject <span className="text-red-600">*</span>
                </label>
                <select
                  id="contact-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value as ContactSubjectOption)}
                  className="w-full rounded-lg border border-slate-300 bg-[#F6F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0F3D75] cursor-pointer"
                >
                  {SUBJECT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-material-url" className="text-xs font-semibold text-slate-700 block">
                  Page / Material URL <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  id="contact-material-url"
                  type="url"
                  value={materialUrl}
                  onChange={(e) => setMaterialUrl(e.target.value)}
                  placeholder="https://www.lupanulla.co.tz/..."
                  className="w-full rounded-lg border border-slate-300 bg-[#F6F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0F3D75]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="text-xs font-semibold text-slate-700 block">
                  Message <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    subject === 'Copyright / DMCA Takedown Request'
                      ? 'Please describe the copyrighted work, include proof of ownership, and confirm the material URL above...'
                      : 'How can we help you today?'
                  }
                  className="w-full rounded-lg border border-slate-300 bg-[#F6F8FA] focus:bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-[#0F3D75] leading-relaxed"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
                  <AlertCircle size={16} className="text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Send size={15} />
                <span>{submitting ? 'Sending Inquiry...' : 'Submit Inquiry'}</span>
              </button>
            </form>
          )}
        </section>

        {/* Right: Direct Contact Information */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-[#EFE2A6] p-6 sm:p-7 space-y-5">
            <div className="border-b border-slate-100 pb-3">
              <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                Direct Contact Information
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Official communication channels for Lupanulla Elimu Hub.
              </p>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#EDF4FC] text-[#0F3D75] flex items-center justify-center shrink-0">
                  <Mail size={17} />
                </div>
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-semibold text-slate-500">Official Emails</p>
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
                  <p className="text-xs font-semibold text-slate-500">Location</p>
                  <p className="font-semibold text-slate-900">Tanzania</p>
                  <p className="text-xs text-slate-500">Dar es Salaam, United Republic of Tanzania</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FEF9D9] text-[#0F3D75] flex items-center justify-center shrink-0 border border-[#EFE2A6]">
                  <Clock size={17} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Response Time</p>
                  <p className="font-semibold text-slate-900">
                    Within 24&ndash;48 hours for copyright and compliance inquiries.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <p className="text-xs text-slate-600 leading-relaxed">
                Prefer opening your email client directly? Click below to compose a message to our compliance desk.
              </p>
              <a
                href={`mailto:${OFFICIAL_EMAIL}?subject=${encodeURIComponent(`[Lupanulla Elimu Hub] ${subject}`)}`}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors"
              >
                <Mail size={14} className="text-[#0F3D75]" />
                <span>Open Email Client</span>
                <ExternalLink size={12} className="text-slate-400" />
              </a>
            </div>
          </div>

          <div className="bg-[#FFFDF7] rounded-2xl border border-slate-200 p-5 space-y-2 text-xs text-slate-600 leading-relaxed">
            <p className="font-semibold text-slate-900">Copyright Owners &amp; Publishers</p>
            <p>
              Please review our{' '}
              <a
                href="/dmca"
                onClick={(e) => handleInternalLink(e, 'dmca')}
                className="font-semibold text-[#0F3D75] hover:underline"
              >
                DMCA &amp; Copyright Disclaimer
              </a>{' '}
              for required takedown details, including the exact material URL and proof of ownership.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
