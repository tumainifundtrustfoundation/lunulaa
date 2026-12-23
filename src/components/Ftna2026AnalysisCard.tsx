import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Award,
  BarChart3,
  ChevronDown,
  Clock,
  ExternalLink,
  Lightbulb,
  MapPin,
  School,
  Share2,
  ShieldCheck,
} from 'lucide-react';
import {
  FTNA_2026_ANALYSIS_META,
  FTNA_2026_RECOMMENDATIONS,
  FTNA_2026_REGION_STATS,
  FTNA_2026_SCHOOL_GROUPS,
  FTNA_2026_TOP_50,
} from '../data/ftna2026Top50';

export default function Ftna2026AnalysisCard() {
  const [expandedGroup, setExpandedGroup] = useState<string>('11-20');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);

  const top10 = FTNA_2026_TOP_50.slice(0, 10);
  const govtSchools = FTNA_2026_TOP_50.filter((s) => s.ownership === 'government');
  const maxRegionCount = Math.max(...FTNA_2026_REGION_STATS.map((r) => r.count));

  const shareText = encodeURIComponent(
    `📊 Uchambuzi wa Shule 50 Bora Kitaifa — Matokeo ya Kidato cha Pili (FTNA) 2026 (NECTA). Top 10, Top 50, Shule za Serikali & GPA rasmi: https://www.lupanulla.co.tz/matangazo`
  );

  return (
    <motion.article
      id="ftna-2026-top50-analysis"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="bg-white dark:bg-slate-950 border-2 border-[#0F3D75]/20 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm text-left"
    >
      {/* Top Accent Header */}
      <div className="bg-[#0F3D75] text-white px-5 py-6 sm:px-7 sm:py-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-[#FDE047]">
            <Clock size={12} />
            <span>{FTNA_2026_ANALYSIS_META.publishedDate} · Ripoti Maalum</span>
          </span>
          <a
            href={FTNA_2026_ANALYSIS_META.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-slate-200 hover:text-[#FDE047] underline decoration-slate-400/60"
          >
            <span>Chanzo Rasmi: NECTA 2026</span>
            <ExternalLink size={11} />
          </a>
        </div>

        <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-snug text-white">
          {FTNA_2026_ANALYSIS_META.title}
        </h2>
        <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-w-3xl">
          {FTNA_2026_ANALYSIS_META.subtitle}
        </p>

        {/* Share & Quick Link */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <a
            href={FTNA_2026_ANALYSIS_META.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FDE047] hover:bg-[#FEF08A] text-[#0F3D75] text-xs font-extrabold transition-colors btn-press"
          >
            <span>Fungua NECTA FTNA 2026</span>
            <ExternalLink size={13} />
          </a>
          <a
            href={`https://wa.me/?text=${shareText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16803C] hover:bg-[#15803D] text-white text-xs font-bold transition-colors btn-press"
          >
            <Share2 size={13} />
            <span>Sambaza WhatsApp</span>
          </a>
        </div>
      </div>

      <div className="p-5 sm:p-7 space-y-8 text-slate-800 dark:text-slate-200">
        {/* Note on Official Methodology */}
        <div className="rounded-xl bg-[#FFFDF7] dark:bg-slate-900 border border-[#EFE2A6] dark:border-slate-700 p-4 flex items-start gap-3">
          <ShieldCheck size={18} className="text-[#16803C] shrink-0 mt-0.5" />
          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
            <strong>Uthibitisho wa Takwimu:</strong> Namba za vituo, mikoa, GPA, na idadi ya madaraja (Division I–0) kwa shule zote 50 hapa chini zimethibitishwa moja kwa moja kutoka kurasa rasmi za matokeo za NECTA 2026 (<code>matokeo.necta.go.tz/results/2026/ftna/</code>). Bonyeza jina la shule yoyote kufungua matokeo yake rasmi.
          </p>
        </div>

        {/* 1. Muhtasari Mkuu (Key Takeaways) */}
        <section className="space-y-4">
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0F3D75] dark:text-sky-300 flex items-center gap-2">
            <BarChart3 size={18} className="text-[#16803C] shrink-0" />
            <span>1. Muhtasari Mkuu (Key Takeaways)</span>
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-[#F6F8FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">GPA Bora (#1)</p>
              <p className="font-display font-extrabold text-xl text-[#0F3D75] dark:text-white tabular-nums">
                {FTNA_2026_ANALYSIS_META.gpaMin}
              </p>
              <p className="text-[10px] text-slate-500">St. Francis Girls&apos;</p>
            </div>
            <div className="rounded-xl bg-[#F6F8FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">Ufaulu Div I (Top 50)</p>
              <p className="font-display font-extrabold text-xl text-[#16803C] tabular-nums">
                {FTNA_2026_ANALYSIS_META.div1Percent}
              </p>
              <p className="text-[10px] text-slate-500 tabular-nums">
                5,628 / 5,667 (Div 0: 0)
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F8FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">Mikoa Kinara</p>
              <p className="font-display font-extrabold text-xl text-[#0F3D75] dark:text-white tabular-nums">
                Dar &amp; Pwani
              </p>
              <p className="text-[10px] text-slate-500">Shule 10 kila mkoa (40%)</p>
            </div>
            <div className="rounded-xl bg-[#F6F8FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <p className="text-[10px] font-bold uppercase text-slate-500">Shule za Serikali</p>
              <p className="font-display font-extrabold text-xl text-[#0F3D75] dark:text-white tabular-nums">
                {FTNA_2026_ANALYSIS_META.govtCount} / 50
              </p>
              <p className="text-[10px] text-slate-500">GPA wastani 1.3185</p>
            </div>
          </div>

          <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed list-disc list-inside">
            <li>
              <strong>Ufaulu wa juu sana:</strong> Kati ya watahiniwa <strong>5,667</strong> katika shule 50 bora, <strong>5,628 (99.31%)</strong> walipata Division I, <strong>33</strong> Division II, <strong>5</strong> Division III, <strong>1</strong> Division IV na <strong>hakuna Division 0</strong> hata moja.
            </li>
            <li>
              <strong>GPA ya juu zaidi:</strong> Nafasi ya 1 hadi 50 inaanzia GPA <strong>1.0435</strong> (Daraja A) hadi <strong>1.3731</strong> (Daraja A). Kumbuka kuwa kwenye mfumo wa NECTA, GPA <em>ndogo</em> huwakilisha ufaulu <em>bora</em> zaidi.
            </li>
            <li>
              <strong>Mgawanyo wa Mikoa (mikoa 14):</strong> <strong>Dar es Salaam (10)</strong> na <strong>Pwani (10)</strong> zinaongoza zikishikilia shule 20/50 (40%). Zinafuatiwa na <strong>Arusha (5)</strong>, <strong>Morogoro (5)</strong>, <strong>Kilimanjaro (4)</strong>, <strong>Dodoma (3)</strong>, <strong>Iringa (3)</strong>, <strong>Mbeya (2)</strong>, <strong>Kagera (2)</strong>, <strong>Njombe (2)</strong>, na mikoa ya <strong>Kigoma, Katavi, Geita, Manyara</strong> (shule 1 kila mkoa).
            </li>
            <li>
              <strong>Ushindani mkali wa kipekee:</strong> Shule zote 10 katika kundi la <strong>11–20</strong> zilipata <strong>100% Division I</strong> (watahiniwa 1,380/1,380), huku <strong>Top 10</strong> ikipata <strong>99.89% Division I</strong> (950/951).
            </li>
          </ul>

          {/* Compact regional bar chart */}
          <div className="pt-2 space-y-2">
            <p className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
              <MapPin size={13} className="text-[#16803C]" />
              <span>Idadi ya Shule kwenye Top 50 kwa Mkoa</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
              {FTNA_2026_REGION_STATS.map((item, idx) => (
                <div key={item.region} className="flex items-center gap-2 text-xs">
                  <span className="w-28 truncate font-medium text-slate-700 dark:text-slate-300">
                    {item.region}
                  </span>
                  <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#0F3D75] dark:bg-cyan-500 rounded-full origin-left"
                      style={{ width: `${Math.round((item.count / maxRegionCount) * 100)}%` }}
                      initial={{ scaleX: 0 }}
                      whileInView={{ scaleX: 1 }}
                      viewport={{ once: true, amount: 0.2 }}
                      transition={{ duration: 0.5, delay: Math.min(idx * 0.03, 0.35), ease: [0.16, 1, 0.3, 1] }}
                    />
                  </div>
                  <span className="w-6 text-right font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Jedwali la Top 10 Bora Kitaifa */}
        <section className="space-y-3">
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0F3D75] dark:text-sky-300 flex items-center gap-2">
            <Award size={18} className="text-[#16803C] shrink-0" />
            <span>2. Jedwali la Top 10 Bora Kitaifa (FTNA 2026)</span>
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F6F8FA] dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Nafasi</th>
                  <th className="py-2.5 px-3 font-bold">Jina la Shule</th>
                  <th className="py-2.5 px-3 font-bold">Namba</th>
                  <th className="py-2.5 px-3 font-bold">Mkoa</th>
                  <th className="py-2.5 px-3 font-bold text-right">GPA</th>
                  <th className="py-2.5 px-3 font-bold text-right">Div I</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {top10.map((s) => (
                  <tr key={s.code} className="hover:bg-blue-50/50 dark:hover:bg-slate-900/60">
                    <td className="py-2.5 px-3 font-extrabold text-[#0F3D75] dark:text-sky-300">
                      {s.pos}
                    </td>
                    <td className="py-2.5 px-3 font-semibold">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-900 dark:text-white hover:text-[#0F3D75] dark:hover:text-cyan-400 hover:underline inline-flex items-center gap-1"
                      >
                        <span>{s.name}</span>
                        <ExternalLink size={10} className="shrink-0 opacity-60" />
                      </a>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {s.code}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {s.region}
                    </td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-[#16803C]">
                      {s.gpa}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {s.div1}/{s.total}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 3. Uchambuzi wa Shule za Nafasi ya 11 hadi 50 */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0F3D75] dark:text-sky-300">
              3. Uchambuzi wa Shule za Nafasi ya 11 hadi 50
            </h3>
            <button
              type="button"
              onClick={() => setShowAllRows((prev) => !prev)}
              className="text-xs font-bold text-[#0F3D75] dark:text-cyan-400 hover:underline cursor-pointer"
            >
              {showAllRows ? 'Funga Orodha ya Makundi' : 'Fungua Zote (11–50)'}
            </button>
          </div>

          <div className="space-y-3">
            {FTNA_2026_SCHOOL_GROUPS.map((group) => {
              const isOpen = showAllRows || expandedGroup === group.id;
              return (
                <div
                  key={group.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllRows(false);
                      setExpandedGroup(isOpen ? '' : group.id);
                    }}
                    className="w-full px-4 py-3.5 bg-[#F6F8FA] dark:bg-slate-900 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="space-y-0.5">
                      <p className="font-display font-bold text-sm text-[#0F3D75] dark:text-white">
                        {group.label}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {group.summary}
                      </p>
                    </div>
                    <ChevronDown
                      size={16}
                      className={`text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                      className="p-3 sm:p-4 space-y-3 bg-white dark:bg-slate-950"
                    >
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/40 rounded-lg px-3 py-2">
                        {group.highlight}
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                            <tr>
                              <th className="py-2 pr-2 font-semibold">#</th>
                              <th className="py-2 pr-2 font-semibold">Shule</th>
                              <th className="py-2 pr-2 font-semibold">Namba</th>
                              <th className="py-2 pr-2 font-semibold">Mkoa</th>
                              <th className="py-2 pr-2 font-semibold text-right">GPA</th>
                              <th className="py-2 font-semibold text-right">Div I</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                            {group.schools.map((s) => (
                              <tr key={s.code}>
                                <td className="py-2 pr-2 font-bold text-[#0F3D75] dark:text-sky-300">
                                  {s.pos}
                                </td>
                                <td className="py-2 pr-2 font-medium">
                                  <a
                                    href={s.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="hover:underline text-slate-900 dark:text-slate-100"
                                  >
                                    {s.name}
                                  </a>
                                  {s.ownership === 'government' && (
                                    <span className="ml-1.5 inline-block text-[10px] font-bold text-[#16803C] bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded">
                                      Serikali
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 pr-2 font-mono text-slate-500">{s.code}</td>
                                <td className="py-2 pr-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {s.region}
                                </td>
                                <td className="py-2 pr-2 text-right font-bold text-[#16803C]">
                                  {s.gpa}
                                </td>
                                <td className="py-2 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                  {s.div1}/{s.total}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </motion.div>
                  )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Kumbuka: Nafasi ya 16 (Bethel Sabs Girls&apos;, S0268) na nafasi ya 17 (Bright Future, S7071) zilifungana kwa GPA ya <strong>1.2129</strong>.
          </p>
        </section>

        {/* 4. Mchango wa Shule za Serikali */}
        <section className="space-y-4">
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0F3D75] dark:text-sky-300 flex items-center gap-2">
            <School size={18} className="text-[#16803C] shrink-0" />
            <span>4. Mchango wa Shule za Serikali (Dhidi ya Binafsi)</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            Kati ya shule 50 bora kitaifa, <strong>shule 5 (10%) ni za Serikali</strong> (zote zikiwa shule kongwe/maalum za kitaifa) na <strong>shule 45 (90%) ni za binafsi/taasisi za dini</strong>. Licha ya idadi ndogo, shule hizi za serikali zilifanya vizuri sana:
          </p>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-emerald-50/70 dark:bg-emerald-950/30 text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Nafasi</th>
                  <th className="py-2.5 px-3 font-bold">Shule ya Serikali</th>
                  <th className="py-2.5 px-3 font-bold">Namba</th>
                  <th className="py-2.5 px-3 font-bold">Mkoa</th>
                  <th className="py-2.5 px-3 font-bold text-right">GPA</th>
                  <th className="py-2.5 px-3 font-bold text-right">Div I / Jumla</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {govtSchools.map((s) => (
                  <tr key={s.code}>
                    <td className="py-2.5 px-3 font-extrabold text-[#16803C]">#{s.pos}</td>
                    <td className="py-2.5 px-3 font-semibold">
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline text-slate-900 dark:text-white"
                      >
                        {s.name}
                      </a>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                      {s.code}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">{s.region}</td>
                    <td className="py-2.5 px-3 text-right font-extrabold text-[#16803C]">
                      {s.gpa}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {s.div1}/{s.total} (II:{s.div2}, III:{s.div3}{s.div4 > 0 ? `, IV:${s.div4}` : ''})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-[#F6F8FA] dark:bg-slate-900 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="py-2 px-3 font-bold">Kundi</th>
                  <th className="py-2 px-3 font-bold text-right">Shule</th>
                  <th className="py-2 px-3 font-bold text-right">Watahiniwa</th>
                  <th className="py-2 px-3 font-bold text-right">Div I (%)</th>
                  <th className="py-2 px-3 font-bold text-right">Wastani wa GPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    Shule za Binafsi / Taasisi
                  </td>
                  <td className="py-2.5 px-3 text-right">45</td>
                  <td className="py-2.5 px-3 text-right">5,054</td>
                  <td className="py-2.5 px-3 text-right font-bold text-[#16803C]">
                    5,030 ({FTNA_2026_ANALYSIS_META.privateDiv1Percent})
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold">{FTNA_2026_ANALYSIS_META.privateAvgGpa}</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                    Shule za Serikali (Top 50)
                  </td>
                  <td className="py-2.5 px-3 text-right">5</td>
                  <td className="py-2.5 px-3 text-right">613</td>
                  <td className="py-2.5 px-3 text-right font-bold text-[#0F3D75] dark:text-sky-300">
                    598 ({FTNA_2026_ANALYSIS_META.govtDiv1Percent})
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold">{FTNA_2026_ANALYSIS_META.govtAvgGpa}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Shule za binafsi ziliongoza kwa wastani wa GPA ({FTNA_2026_ANALYSIS_META.privateAvgGpa}) dhidi ya shule za serikali ({FTNA_2026_ANALYSIS_META.govtAvgGpa}), tofauti ya <strong>0.0634</strong> tu — ikionyesha kuwa shule maalum za serikali zina ushindani mkubwa sana.
          </p>
        </section>

        {/* 5. Ushauri wa Kitaaluma */}
        <section className="space-y-4">
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0F3D75] dark:text-sky-300 flex items-center gap-2">
            <Lightbulb size={18} className="text-[#16803C] shrink-0" />
            <span>5. Ushauri wa Kitaaluma kwa Shule Nyingine</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FTNA_2026_RECOMMENDATIONS.map((rec, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-[#F6F8FA] dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-1"
              >
                <h4 className="font-display font-bold text-xs sm:text-sm text-[#0F3D75] dark:text-white">
                  {idx + 1}. {rec.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {rec.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </motion.article>
  );
}
