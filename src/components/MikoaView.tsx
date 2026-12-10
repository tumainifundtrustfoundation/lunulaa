import React from 'react';
import { Trophy, ExternalLink, Info } from 'lucide-react';

export default function MikoaView() {
  return (
    <div id="mikoa-view" className="space-y-8 animate-fade-in text-slate-800 max-w-5xl mx-auto pb-12">
      {/* Standings Banner */}
      <section className="bg-[#0F3D75] p-6 sm:p-8 rounded-2xl text-white shadow-sm relative overflow-hidden border border-[#0B2D57]">
        <div className="relative z-10 space-y-2">
          <p className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
            <Trophy size={14} /> NECTA National Standings &amp; Official Results
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold">
            Viwango vya Shule Kitaifa (School Rankings)
          </h1>
          <p className="text-blue-100 text-sm leading-relaxed max-w-2xl">
            Verified national and regional secondary school performance analytics are published here strictly from official NECTA examination releases.
          </p>
        </div>
      </section>

      {/* Clean Empty State with Official NECTA Link */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#EDF4FC] text-[#0F3D75] flex items-center justify-center mx-auto">
          <Info size={24} />
        </div>
        <h2 className="font-display font-bold text-lg text-slate-900">
          No verified school rankings have been published yet.
        </h2>
        <p className="text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
          To guarantee accuracy, Lupanulla Elimu Hub does not display unverified or estimated school rankings. Check official examination performance directly on the National Examinations Council of Tanzania (NECTA) portal while verified summaries are prepared.
        </p>
        <div className="pt-2">
          <a
            href="https://matokeo.necta.go.tz/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16803C] hover:bg-[#146C33] text-white text-xs font-semibold transition-colors"
          >
            <span>Open Official NECTA Results Portal</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </div>
    </div>
  );
}
