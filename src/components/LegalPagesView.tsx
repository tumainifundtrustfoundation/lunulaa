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
  language?: 'sw' | 'en';
}

const OFFICIAL_EMAIL = 'info@lupanulla.co.tz';

export default function LegalPagesView({ page, onNavigate, language = 'sw' }: LegalPagesViewProps) {
  const isSw = language === 'sw';
  const handleInternalLink = (e: React.MouseEvent<HTMLAnchorElement>, view: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(view);
  };

  const navItems: { id: LegalPageKind; href: string; label: string; icon: React.ReactNode }[] = [
    {
      id: 'privacy-policy',
      href: '/privacy-policy',
      label: isSw ? 'Sera ya Faragha' : 'Privacy Policy',
      icon: <ShieldCheck size={15} />,
    },
    {
      id: 'dmca',
      href: '/dmca',
      label: isSw ? 'DMCA / Hakimiliki' : 'DMCA / Copyright',
      icon: <FileWarning size={15} />,
    },
    {
      id: 'terms',
      href: '/terms',
      label: isSw ? 'Sheria na Masharti' : 'Terms & Conditions',
      icon: <Scale size={15} />,
    },
  ];

  return (
    <div id={`${page}-view`} className="max-w-4xl mx-auto ds-stack font-sans text-slate-900 pb-12">
      {/* Top Breadcrumb & Legal Page Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('portal')}
          className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#0F3D75] hover:underline cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{isSw ? 'Rudi Mwanzo' : 'Back to Home'}</span>
        </button>

        <nav aria-label={isSw ? 'Urambazaji wa nyaraka za kisheria' : 'Legal documents navigation'} className="ds-btn-group">
          {navItems.map((item) => {
            const isActive = item.id === page;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => handleInternalLink(e, item.id)}
                className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[10px] text-[13px] font-semibold border transition-colors whitespace-nowrap ${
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
            className="inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[10px] text-[13px] font-semibold border border-[#16803C]/30 bg-[#ECFDF3] text-[#16803C] hover:bg-[#16803C] hover:text-white transition-colors whitespace-nowrap"
          >
            <Mail size={15} />
            <span>{isSw ? 'Wasiliana Nasi' : 'Contact Us'}</span>
          </a>
        </nav>
      </div>

      {/* Main Legal Document Card */}
      <article className="bg-white rounded-2xl border border-[#EFE2A6] shadow-xs overflow-hidden">
        {page === 'privacy-policy' && (
          <>
            <header className="bg-[#FFFDF7] border-b border-slate-200 px-6 sm:px-10 py-8 space-y-3">
              <div className="flex items-center gap-2 ds-label text-[#16803C]">
                <ShieldCheck size={16} />
                <span>
                  {isSw
                    ? 'Lupanulla Elimu Hub · Faragha na Usalama wa Mtumiaji'
                    : 'Lupanulla Elimu Hub · Compliance & User Privacy'}
                </span>
              </div>
              <h1 className="ds-h1 text-[#0F3D75]">
                {isSw ? 'Sera ya Faragha' : 'Privacy Policy'}
              </h1>
              <p className="ds-label text-slate-500">
                {isSw
                  ? 'Tovuti: www.lupanulla.co.tz · Inaanza Kutumika: Julai 2026'
                  : 'Website: www.lupanulla.co.tz · Effective Date: July 2026'}
              </p>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7 ds-body text-slate-700">
              {isSw ? (
                <>
                  <p className="text-slate-800">
                    Kwenye <strong>Lupanulla Elimu Hub</strong> (kupitia{' '}
                    <a href="https://www.lupanulla.co.tz" className="text-[#0F3D75] underline underline-offset-2">
                      www.lupanulla.co.tz
                    </a>
                    ), faragha ya wanafunzi, walimu, na wageni wetu ni kipaumbele cha juu. Tunaheshimu taarifa zako binafsi na tumejitolea kuwa wazi kuhusu jinsi taarifa zinavyokusanywa, kuhifadhiwa, na kutumika unapotembelea tovuti yetu.
                  </p>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      1. Taarifa Tunazokusanya na Faili za Kumbukumbu (Log Files)
                    </h2>
                    <p>
                      Tovuti inatumia <strong>log files</strong> za kawaida za kiutawala zinazorekodi data zisizomtambulisha mtu binafsi kama aina ya kivinjari, mtoa huduma wa intaneti (ISP), tarehe na muda wa kutembelea, na kurasa zinazofunguliwa. Taarifa hizi hutumika pekee kuboresha kasi, kutatua hitilafu za kiufundi, kuzuia matumizi mabaya, na kuboresha uzoefu wa kujifunza.
                    </p>
                    <p>
                      Unapofungua akaunti au kutuma ujumbe kupitia ukurasa wa{' '}
                      <a
                        href="/contact"
                        onClick={(e) => handleInternalLink(e, 'contact')}
                        className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                      >
                        Wasiliana Nasi
                      </a>
                      , tunakusanya tu taarifa unazozitoa mwenyewe (kama jina, barua pepe, na ujumbe) ili kukuhudumia.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      2. Vidakuzi (Cookies) na Uhifadhi wa Kivinjari
                    </h2>
                    <p>
                      Lupanulla Elimu Hub inatumia <strong>cookies</strong> na hifadhi ya kivinjari kukumbuka mapendeleo yako (kama rangi/mandhari na lugha uliyochagua), kulinda kikao chako cha kuingia, na kuelewa rasilimali zinazosaidia zaidi wanafunzi.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      3. Washirika wa Matangazo (Google AdSense &amp; Monetag)
                    </h2>
                    <p>
                      Ili kuendelea kutoa notisi, mitihani ya NECTA, na zana za marudio bure kwa wanafunzi na walimu Tanzania, tunashirikiana na mitandao ya matangazo ya wahusika wa tatu ikiwemo <strong>Monetag</strong> na <strong>Google AdSense</strong>. Mitandao hii inaweza kutumia cookies au JavaScript kupima ufanisi wa matangazo. Hatuwezi kudhibiti moja kwa moja cookies za wahusika hao; unaweza kusoma sera zao za faragha kwa maelezo zaidi.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      4. Jinsi ya Kuzima au Kudhibiti Cookies
                    </h2>
                    <p>
                      Unaweza <strong>kuzima cookies kupitia mipangilio ya kivinjari chako</strong> (Chrome, Firefox, Safari, Edge, n.k.) muda wowote. Kumbuka kuwa kuzima cookies muhimu kunaweza kuathiri uhifadhi wa kuingia kwenye akaunti au mipangilio ya usomaji.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      5. Usalama wa Taarifa za Watoto
                    </h2>
                    <p>
                      Kulinda wanafunzi wadogo mtandaoni ni muhimu. Hatukusanyi kwa makusudi taarifa nyeti za binafsi kutoka kwa watoto chini ya miaka 13 bila uangalizi wa mzazi au shule. Ukiona mtoto ametuma taarifa binafsi bila idhini, tafadhali wasiliana nasi nasi tutazifuta mara moja.
                    </p>
                  </section>

                  <section className="rounded-xl border border-slate-200 bg-[#F6F8FA] p-5 space-y-2 font-sans">
                    <h2 className="font-display font-bold text-base text-slate-900">
                      6. Ridhaa na Maswali ya Faragha
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600">
                      Kwa kutumia www.lupanulla.co.tz, unakubaliana na Sera hii ya Faragha. Kwa maswali au maombi ya kufuta taarifa, tembelea ukurasa wa{' '}
                      <a
                        href="/contact"
                        onClick={(e) => handleInternalLink(e, 'contact')}
                        className="font-semibold text-[#0F3D75] hover:underline"
                      >
                        Wasiliana Nasi
                      </a>{' '}
                      au tuma barua pepe kwenda{' '}
                      <a href={`mailto:${OFFICIAL_EMAIL}`} className="font-semibold text-[#0F3D75] hover:underline">
                        {OFFICIAL_EMAIL}
                      </a>
                      .
                    </p>
                  </section>
                </>
              ) : (
                <>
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
                </>
              )}
            </div>
          </>
        )}

        {page === 'dmca' && (
          <>
            <header className="bg-[#FFFDF7] border-b border-slate-200 px-6 sm:px-10 py-8 space-y-3">
              <div className="flex items-center gap-2 ds-label text-[#16803C]">
                <FileWarning size={16} />
                <span>
                  {isSw
                    ? 'Heshima ya Hakimiliki na Uzingatiaji wa Sheria'
                    : 'Intellectual Property & Safe Harbor Compliance'}
                </span>
              </div>
              <h1 className="ds-h1 text-[#0F3D75]">
                {isSw ? 'Kanusho la DMCA na Hakimiliki' : 'DMCA & Copyright Disclaimer'}
              </h1>
              <p className="ds-label text-slate-500">
                {isSw
                  ? 'Tovuti: www.lupanulla.co.tz · Muda wa Kushughulikia: Saa 24–48'
                  : 'Website: www.lupanulla.co.tz · Rapid Takedown Response: 24–48 Hours'}
              </p>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7 ds-body text-slate-700">
              {isSw ? (
                <>
                  <section className="rounded-xl border border-[#EFE2A6] bg-[#FFFDF7] p-5 space-y-2">
                    <div className="flex items-center gap-2 font-sans font-bold text-sm text-[#0F3D75]">
                      <BookOpen size={16} className="text-[#16803C]" />
                      <span>Tamko la Jukwaa la Kielimu Lisilo la Kibiashara</span>
                    </div>
                    <p className="text-slate-700">
                      <strong>Lupanulla Elimu Hub</strong> (www.lupanulla.co.tz) ni <strong>jukwaa la kielimu</strong> lililojitolea kusaidia wanafunzi na walimu wa Tanzania kupata rasilimali za marudio, notisi za mtaala, ratiba za mitihani, na miongozo ya kitaaluma.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      1. Heshima kwa Haki za Hakimiliki
                    </h2>
                    <p>
                      Tunaheshimu kikamilifu haki za waandishi, wachapishaji, mabaraza ya mitihani (kama NECTA, TIE, TAMISEMI), walimu, na waundaji wa maudhui. <strong>Lupanulla Elimu Hub haidai umiliki wa mitihani, vitabu, au video za wahusika wa tatu</strong> (kama YouTube) zinazorejelewa kwa madhumuni ya elimu na marudio.
                    </p>
                  </section>

                  <section className="space-y-3">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      2. Utaratibu Rasmi wa Kuondoa Maudhui (Saa 24–48)
                    </h2>
                    <p>
                      Ikiwa wewe ni mmiliki wa hakimiliki au mwakilishi wake rasmi na unaamini nyaraka au kiungo chochote kinakiuka haki zako, tafadhali fuata hatua hizi:
                    </p>
                    <ol className="list-decimal pl-5 space-y-2 text-slate-700">
                      <li>
                        <strong>Tambua kiungo (URL) halisi:</strong> Nakili anwani kamili ya ukurasa au faili kwenye{' '}
                        <span className="font-mono text-xs text-slate-800">www.lupanulla.co.tz</span>.
                      </li>
                      <li>
                        <strong>Ambatanisha uthibitisho wa umiliki:</strong> Jina lako au taasisi, barua pepe, maelezo ya kazi husika, na uthibitisho kuwa wewe ni mmiliki au mwakilishi aliyeidhinishwa.
                      </li>
                      <li>
                        <strong>Taja hatua unayotaka:</strong> Kama unataka maudhui yaondolewe kabisa au yapewe heshima ya chanzo (attribution).
                      </li>
                      <li>
                        <strong>Tuma ombi lako:</strong> Kupitia ukurasa wa{' '}
                        <a
                          href="/contact"
                          onClick={(e) => handleInternalLink(e, 'contact')}
                          className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                        >
                          Wasiliana Nasi
                        </a>{' '}
                        au barua pepe{' '}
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
                        <span>Muda wa Utekelezaji: Saa 24–48</span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-700">
                        Baada ya kupokea taarifa sahihi yenye URL na uthibitisho wa umiliki, timu yetu itakagua na kuondoa au kurekebisha maudhui ndani ya <strong>saa 24–48</strong>.
                      </p>
                    </div>
                    <a
                      href="/contact"
                      onClick={(e) => handleInternalLink(e, 'contact')}
                      className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white whitespace-nowrap shrink-0"
                    >
                      <Mail size={16} />
                      <span>Tuma Ombi la DMCA</span>
                    </a>
                  </section>
                </>
              ) : (
                <>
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
                      className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white whitespace-nowrap shrink-0"
                    >
                      <Mail size={16} />
                      <span>Submit Takedown Notice</span>
                    </a>
                  </section>
                </>
              )}
            </div>
          </>
        )}

        {page === 'terms' && (
          <>
            <header className="bg-[#FFFDF7] border-b border-slate-200 px-6 sm:px-10 py-8 space-y-3">
              <div className="flex items-center gap-2 ds-label text-[#16803C]">
                <Scale size={16} />
                <span>
                  {isSw
                    ? 'Kanuni za Jukwaa na Makubaliano ya Matumizi'
                    : 'Platform Rules & Educational Usage Agreement'}
                </span>
              </div>
              <h1 className="ds-h1 text-[#0F3D75]">
                {isSw ? 'Sheria na Masharti' : 'Terms & Conditions'}
              </h1>
              <p className="ds-label text-slate-500">
                {isSw
                  ? 'Tovuti: www.lupanulla.co.tz · Inaanza Kutumika: Julai 2026'
                  : 'Website: www.lupanulla.co.tz · Effective Date: July 2026'}
              </p>
            </header>

            <div className="px-6 sm:px-10 py-8 space-y-7 ds-body text-slate-700">
              {isSw ? (
                <>
                  <p className="text-slate-800">
                    Karibu kwenye <strong>Lupanulla Elimu Hub</strong> (www.lupanulla.co.tz). Kwa kutumia tovuti yetu, notisi za masomo, mitihani ya zamani, au zana za kitaaluma, unakubali kufuata Sheria na Masharti haya.
                  </p>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      1. Kwa Mwongozo wa Kielimu Pekee
                    </h2>
                    <p>
                      Notisi zote, muhtasari, mitihani ya zamani, ratiba, vikokotoo vya alama, na miongozo inayochapishwa hapa inatolewa <strong>kwa madhumuni ya kujifunza na marudio pekee</strong> — kuongeza nguvu, si kuchukua nafasi ya vitabu rasmi vya mtaala, masomo ya darasani, au matangazo rasmi ya NECTA, TIE, TAMISEMI, TCU, NACTVET, na Wizara ya Elimu.
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      2. Marufuku ya Matumizi Mabaya na Upakiaji Usioruhusiwa
                    </h2>
                    <ul className="list-disc pl-5 space-y-1.5 text-slate-700">
                      <li>
                        <strong>Upakiaji usioidhinishwa:</strong> Kupakia vitabu vyenye hakimiliki, nyaraka za siri, au mitihani iliyovuja bila idhini halali.
                      </li>
                      <li>
                        <strong>Mwenendo usio halali:</strong> Kutumia tovuti kusambaza barua taka (spam), virusi, unyanyasaji kwenye jukwaa, au kujaribu kuvunja usalama wa mfumo.
                      </li>
                      <li>
                        <strong>Kuuza tena bila idhini:</strong> Kufungasha au kuuza tena rasilimali za umma zilizotolewa bure bila idhini ya wamiliki halali.
                      </li>
                    </ul>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      3. Haki ya Kusasisha au Kuondoa Maudhui
                    </h2>
                    <p>
                      Lupanulla Elimu Hub <strong>inahifadhi haki ya kusasisha, kuhariri, kuzuia, au kuondoa maudhui, nyaraka, viungo, au akaunti yoyote muda wowote</strong> ili kuzingatia mabadiliko ya mtaala, ubora, au maombi ya hakimiliki chini ya{' '}
                      <a
                        href="/dmca"
                        onClick={(e) => handleInternalLink(e, 'dmca')}
                        className="font-sans font-semibold text-[#0F3D75] underline underline-offset-2"
                      >
                        Sera ya DMCA na Hakimiliki
                      </a>
                      .
                    </p>
                  </section>

                  <section className="space-y-2.5">
                    <h2 className="font-display font-bold text-lg text-[#0F3D75]">
                      4. Viungo vya Nje
                    </h2>
                    <p>
                      Tovuti yetu inaweka viungo vya mamlaka rasmi za serikali (kama NECTA, TAMISEMI, HESLB, TCU) na tovuti za scholarships duniani. Hatuwajibiki kwa upatikanaji, usahihi, au sera za faragha za tovuti hizo za nje.
                    </p>
                  </section>

                  <section className="rounded-xl border border-slate-200 bg-[#F6F8FA] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                        <CheckCircle2 size={15} className="text-[#16803C]" />
                        <span>Una swali kuhusu Masharti haya?</span>
                      </div>
                      <p className="text-xs text-slate-600">
                        Wasiliana na timu yetu kupitia ukurasa wa Wasiliana Nasi au barua pepe {OFFICIAL_EMAIL}.
                      </p>
                    </div>
                    <div className="ds-btn-group shrink-0">
                      <a
                        href="/contact"
                        onClick={(e) => handleInternalLink(e, 'contact')}
                        className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white"
                      >
                        <span>Wasiliana Nasi</span>
                        <ExternalLink size={15} />
                      </a>
                    </div>
                  </section>
                </>
              ) : (
                <>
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
                    <div className="ds-btn-group shrink-0">
                      <a
                        href="/contact"
                        onClick={(e) => handleInternalLink(e, 'contact')}
                        className="ds-btn bg-[#0F3D75] hover:bg-[#0B2D57] text-white"
                      >
                        <span>Contact Us</span>
                        <ExternalLink size={15} />
                      </a>
                    </div>
                  </section>
                </>
              )}
            </div>
          </>
        )}
      </article>
    </div>
  );
}
