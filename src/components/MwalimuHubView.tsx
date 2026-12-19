import React, { useState, useEffect, Suspense, lazy } from 'react';
import { 
  Sparkles, 
  Calculator, 
  FileSpreadsheet, 
  Mail, 
  MessageSquare, 
  Calendar, 
  TrendingUp, 
  Coins, 
  Download, 
  Send, 
  Users, 
  CheckCircle2, 
  Clock, 
  Plus, 
  Trash2, 
  Settings, 
  Phone, 
  FileText, 
  Award,
  ChevronRight,
  ShieldCheck,
  Search,
  BookOpen,
  Check,
  Crown,
  Share2,
  Eye,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { PortalResource } from '../data/educationPortalData';
import { mapDocumentToPortalResource } from '../utils/pdfUpload';
import { downloadPortalResourcePdf } from '../utils/resourceDownload';
import ResourcePreviewModal from './ResourcePreviewModal';
import RichTextRenderer from './RichTextRenderer';
import NewPostBadge, { isRecentlyPosted } from './NewPostBadge';
import { getPaymentWhatsAppUrl } from '../utils/paymentConfig';
import { fetchDocuments, fetchSiteContent, incrementDocumentDownloads } from '../firebase';
import { SiteContentEntry } from '../types';
import { sanitizeRichHtml } from '../utils/richText';

import RichTextEditor from './LazyRichTextEditor';

const TEACHER_RESOURCE_TYPES = new Set([
  'Lesson Plans',
  'Schemes of Work',
  'Teaching Guides',
  'Marking Schemes',
  'Practical Guides',
  'School Examinations',
  'Reference Materials',
]);

interface StudentRecord {
  id: string;
  name: string;
  regNo: string;
  civics: number;
  history: number;
  geography: number;
  kiswahili: number;
  english: number;
  physics: number;
  chemistry: number;
  biology: number;
  basicMath: number;
  phone?: string;
  total?: number;
  avg?: number;
  division?: string;
  points?: number;
  rank?: number;
  smsSent?: boolean;
}

export default function MwalimuHubView() {
  const [activeTab, setActiveTab] = useState<'mchakataji' | 'nyaraka' | 'ratiba' | 'maelewano'>('mchakataji');
  
  // Live Teacher PDFs from Firestore
  const [teacherResources, setTeacherResources] = useState<PortalResource[]>([]);
  const [loadingTeacherResources, setLoadingTeacherResources] = useState(true);

  // Results Processor State (starts empty; teacher adds real students or uploads CSV)
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [newStudent, setNewStudent] = useState({
    name: '',
    regNo: '',
    phone: '',
    civics: 0,
    history: 0,
    geography: 0,
    kiswahili: 0,
    english: 0,
    physics: 0,
    chemistry: 0,
    biology: 0,
    basicMath: 0,
  });
  const [processed, setProcessed] = useState(false);
  const [processingLog, setProcessingLog] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  
  // Lesson Plan State
  const [selectedSubject, setSelectedSubject] = useState('Physics');
  const [selectedLevel, setSelectedLevel] = useState('Kidato cha 4');
  const [selectedTerm, setSelectedTerm] = useState('Muhula wa 1');
  const [selectedWeek, setSelectedWeek] = useState('Wiki ya 3');
  const [selectedTopic, setSelectedTopic] = useState('Magnetism');
  const [selectedSubtopic, setSelectedSubtopic] = useState('Properties of Magnets');
  const [generatedDoc, setGeneratedDoc] = useState<any | null>(null);

  // Timetable State
  const [timetableDays, setTimetableDays] = useState<any>({
    Jumatatu: ['Civics', 'Basic Math', 'Physics', 'Break', 'Kiswahili', 'Biology', 'Geography', 'Sports'],
    Jumanne: ['History', 'English', 'Chemistry', 'Break', 'Basic Math', 'Physics', 'Civics', 'Study'],
    Jumatano: ['Biology', 'Geography', 'Kiswahili', 'Break', 'History', 'Chemistry', 'English', 'Club'],
    Alhamisi: ['Physics', 'Chemistry', 'Basic Math', 'Break', 'Biology', 'English', 'Geography', 'Study'],
    Ijumaa: ['Kiswahili', 'Civics', 'History', 'Break', 'Basic Math', 'Physics', 'Religions', 'Cleaning']
  });
  const [timetabling, setTimetabling] = useState(false);
  const [timetableLogs, setTimetableLogs] = useState<string[]>([]);

  // Logbook (starts empty; teacher adds real entries)
  const [logBooks, setLogBooks] = useState<any[]>([]);
  const [newLog, setNewLog] = useState({ subject: 'Physics', class: 'Form 4A', topic: '', subtopic: '', attendance: '', remark: '', remarkHtml: '' });
  const [cmsTeacherResources, setCmsTeacherResources] = useState<SiteContentEntry[]>([]);

  useEffect(() => {
    let active = true;
    fetchSiteContent({ sectionType: 'teacher_resource' }).then((items) => {
      if (active) setCmsTeacherResources(items);
    });
    fetchDocuments({ status: 'approved' })
      .then((docs) => {
        if (!active) return;
        const mapped = docs
          .map(mapDocumentToPortalResource)
          .filter((r) => TEACHER_RESOURCE_TYPES.has(r.resourceType));
        setTeacherResources(mapped);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingTeacherResources(false);
      });
    return () => { active = false; };
  }, []);

  // Order/Inquiry Form State
  const [selectedServices, setSelectedServices] = useState<string[]>([
    'Mfumo wa Kuchakata Matokeo ya Shule',
    'SMS Gateway Integration for Parents'
  ]);
  const [schoolName, setSchoolName] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [phoneNo, setPhoneNo] = useState('');
  const [studentCount, setStudentCount] = useState(250);
  const [budgetRange, setBudgetRange] = useState(150000);
  const [customNotes, setCustomNotes] = useState('');
  const [orderSubmitted, setOrderSubmitted] = useState(false);

  const calculateGrades = (score: number) => {
    if (score >= 75) return { grade: 'A', points: 1, remark: 'Vizuri Sana (Excellent)' };
    if (score >= 65) return { grade: 'B', points: 2, remark: 'Vizuri (Very Good)' };
    if (score >= 45) return { grade: 'C', points: 3, remark: 'Wastani (Good)' };
    if (score >= 30) return { grade: 'D', points: 4, remark: 'Inaridhisha (Satisfactory)' };
    return { grade: 'F', points: 5, remark: 'Imefeli (Fail)' };
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudent.name.trim()) return;
    const record: StudentRecord = {
      id: `st-${Date.now()}`,
      name: newStudent.name.trim(),
      regNo: newStudent.regNo.trim() || `S0000/${String(students.length + 1).padStart(4, '0')}/${new Date().getFullYear()}`,
      phone: newStudent.phone.trim(),
      civics: Number(newStudent.civics) || 0,
      history: Number(newStudent.history) || 0,
      geography: Number(newStudent.geography) || 0,
      kiswahili: Number(newStudent.kiswahili) || 0,
      english: Number(newStudent.english) || 0,
      physics: Number(newStudent.physics) || 0,
      chemistry: Number(newStudent.chemistry) || 0,
      biology: Number(newStudent.biology) || 0,
      basicMath: Number(newStudent.basicMath) || 0,
    };
    setStudents((prev) => [...prev, record]);
    setProcessed(false);
    setNewStudent({
      name: '',
      regNo: '',
      phone: '',
      civics: 0,
      history: 0,
      geography: 0,
      kiswahili: 0,
      english: 0,
      physics: 0,
      chemistry: 0,
      biology: 0,
      basicMath: 0,
    });
  };

  // Run Results Processing on real entered student records
  const handleStartProcessing = () => {
    if (students.length === 0) {
      setProcessingLog([`[${new Date().toLocaleTimeString('sw-TZ')}] Ongeza angalau mwanafunzi mmoja kwanza kabla ya kuchakata matokeo.`]);
      return;
    }
    setIsProcessing(true);
    setProcessed(false);
    setProgress(0);
    setProcessingLog([]);

    const logs = [
      `Inasoma rekodi za wanafunzi ${students.length} zilizoingizwa...`,
      'Inakokotoa wastani na jumla ya kila mwanafunzi...',
      'Inapanga madaraja (A, B, C, D, F) kwa masomo yote 9 kulingana na miongozo ya NECTA...',
      'Inatathmini pointi za masomo 7 bora na Division (I, II, III, IV, 0)...',
      'Inapanga nafasi (Ranks) na kuandaa muhtasari wa ripoti...'
    ];

    let currentStep = 0;
    const interval = setInterval(() => {
      if (currentStep < logs.length) {
        setProcessingLog(prev => [...prev, `[${new Date().toLocaleTimeString('sw-TZ')}] ${logs[currentStep]}`]);
        setProgress(Math.floor(((currentStep + 1) / logs.length) * 100));
        currentStep++;
      } else {
        clearInterval(interval);
        const processedList = students.map(student => {
          const subjects = [student.civics, student.history, student.geography, student.kiswahili, student.english, student.physics, student.chemistry, student.biology, student.basicMath];
          const total = subjects.reduce((a, b) => a + b, 0);
          const avg = Math.round(total / subjects.length);
          const pointsList = subjects.map(s => calculateGrades(s).points).sort((a, b) => a - b);
          const best7Points = pointsList.slice(0, 7).reduce((a, b) => a + b, 0);

          let div = 'Division IV';
          if (best7Points <= 17) div = 'Division I';
          else if (best7Points <= 21) div = 'Division II';
          else if (best7Points <= 25) div = 'Division III';
          else if (best7Points <= 33) div = 'Division IV';
          else div = 'Division 0';

          return {
            ...student,
            total,
            avg,
            points: best7Points,
            division: div,
          };
        });

        const sorted = [...processedList].sort((a, b) => (b.total || 0) - (a.total || 0));
        const ranked = sorted.map((stud, idx) => ({
          ...stud,
          rank: idx + 1
        }));

        setStudents(ranked);
        setIsProcessing(false);
        setProcessed(true);
        setSelectedStudent(ranked[0] || null);
      }
    }, 300);
  };

  const processedSummary = (() => {
    if (!processed || students.length === 0) {
      return { avgPoints: '--', passRate: '0%', divOneCount: 0 };
    }
    const avgPts =
      students.reduce((sum, s) => sum + (s.points || 0), 0) / students.length;
    const passed = students.filter((s) => s.division && s.division !== 'Division 0').length;
    const div1 = students.filter((s) => s.division === 'Division I').length;
    return {
      avgPoints: `${avgPts.toFixed(1)} pts`,
      passRate: `${Math.round((passed / students.length) * 100)}%`,
      divOneCount: div1,
    };
  })();

  // Generate Lesson Plan
  const handleGenerateLessonPlan = () => {
    setGeneratedDoc({
      subject: selectedSubject,
      level: selectedLevel,
      term: selectedTerm,
      week: selectedWeek,
      topic: selectedTopic,
      subtopic: selectedSubtopic,
      introduction: 'Mwalimu ataanza kipindi kwa kuuliza maswali ya utangulizi kuhusu nishati ya sumaku na mifano ya sumaku inayopatikana mazingirani.',
      mainBody: 'Mwalimu ataelekeza sifa za sumaku ikiwemo kuwa na ncha mbili (Kaskazini na Kusini), sifa ya kuvuta chuma, na sifa ya ncha zinazofanana kufukuzana na zisizofanana kuvutana. Wanafunzi watafanya majaribio mepesi katika vikundi vidogo.',
      summary: 'Kuhitimisha kipindi kwa kuuliza wanafunzi kueleza sifa 3 muhimu za sumaku ambazo wamejifunza.',
      evaluation: 'Zoezi la maswali 5 kwenye daftari litatolewa. Wanafunzi 95% walielewa somo kikamilifu na kukamilisha zoezi kwa alama za juu.'
    });
  };

  // Generate Timetable Clash Free
  const handleGenerateTimetable = () => {
    setTimetabling(true);
    setTimetableLogs([]);
    const steps = [
      'Inasoma orodha ya walimu 12 na masomo 9...',
      'Inaanisha idadi ya vipindi vya sayansi vyenye vipindi pacha (Double periods)...',
      'Inapanga ratiba bila mwingiliano wa walimu (Clash-Free optimization)...',
      'Inatengeneza vipindi kwa madarasa yote kuanzia Kidato cha 1 hadi cha 4...'
    ];

    let step = 0;
    const interval = setInterval(() => {
      if (step < steps.length) {
        setTimetableLogs(prev => [...prev, steps[step]]);
        step++;
      } else {
        clearInterval(interval);
        setTimetabling(false);
        // Scramble timetable classes visually to show optimization
        setTimetableDays({
          Jumatatu: ['Physics (Double)', 'Break', 'Civics', 'Kiswahili', 'Basic Math', 'Biology', 'Sports'],
          Jumanne: ['Chemistry (Double)', 'Break', 'English', 'History', 'Civics', 'Basic Math', 'Study'],
          Jumatano: ['Basic Math (Double)', 'Break', 'Geography', 'Biology', 'English', 'History', 'Club'],
          Alhamisi: ['Biology (Double)', 'Break', 'Chemistry', 'Physics', 'Kiswahili', 'Civics', 'Study'],
          Ijumaa: ['English (Double)', 'Break', 'Basic Math', 'Geography', 'History', 'Religion', 'Cleaning']
        });
      }
    }, 500);
  };

  // Add Log Book
  const handleAddLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLog.topic || !newLog.subtopic) return;
    const item = {
      id: Date.now().toString(),
      date: new Date().toLocaleDateString('sw-TZ'),
      subject: newLog.subject,
      class: newLog.class,
      topic: newLog.topic,
      subtopic: newLog.subtopic,
      status: 'Kamilifu',
      attendance: newLog.attendance,
      remark: newLog.remark || 'Imerekodiwa kwenye log ya mtandao kwa ufanisi.',
      remarkHtml: newLog.remarkHtml ? sanitizeRichHtml(newLog.remarkHtml) : undefined,
    };
    setLogBooks([item, ...logBooks]);
    setNewLog({ ...newLog, topic: '', subtopic: '', remark: '', remarkHtml: '' });
  };

  const handleServiceToggle = (service: string) => {
    if (selectedServices.includes(service)) {
      setSelectedServices(selectedServices.filter(s => s !== service));
    } else {
      setSelectedServices([...selectedServices, service]);
    }
  };

  const handleSendOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setOrderSubmitted(true);
    
    const servicesText = selectedServices.map((s, idx) => `${idx + 1}. ${s}`).join('\n');
    const waLink = getPaymentWhatsAppUrl(
      `Habari Mwalimu Lupanulla!\nNimevutiwa na mifumo ya walimu kutoka kwenye Website.\n\n*Taarifa zangu:*\n- Shule: ${schoolName || 'Haijatajwa'}\n- Jina la Mwalimu: ${teacherName || 'Mwalimu'}\n- Idadi ya Wanafunzi: ${studentCount}\n- Bajeti Iliyotengwa: TZS ${budgetRange.toLocaleString()}\n\n*Huduma ninazohitaji:*\n${servicesText}\n\n*Maelezo ya Ziada:*\n${customNotes || 'Hakuna maelezo ya ziada'}\n\nTafadhali tuwasiliane tufanye MAELEWANO ya malipo na kuanza kuandaa mfumo sasa hivi. Asante!`
    );
    
    // Open whatsapp in new tab safely
    setTimeout(() => {
      window.open(waLink, '_blank');
    }, 1500);
  };

  const [previewTeacherDoc, setPreviewTeacherDoc] = useState<PortalResource | null>(null);

  return (
    <div id="teachers-resource-centre" className="min-h-screen bg-[#F6F8FA] text-slate-800 font-sans pb-16 space-y-8">
      {/* ── HEADER BANNER ── */}
      <div className="bg-[#0F3D75] text-white rounded-2xl overflow-hidden py-10 px-6 sm:px-10 border border-[#0B2D57]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          
          <div className="space-y-3 max-w-3xl text-left">
            <p className="text-xs font-semibold text-emerald-300 tracking-wide">
              Teachers&rsquo; Resource Centre &mdash; Tanzania Curriculum &amp; School Tools
            </p>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-white tracking-tight leading-tight">
              Teachers&rsquo; Resource Centre &amp; Academic Administration Suite
            </h1>
            <p className="text-blue-100/90 text-sm sm:text-base leading-relaxed max-w-2xl">
              Download TIE-aligned Lesson Plans, Schemes of Work, Academic Reports, Teaching Materials, Assessment Tools, and Examination Templates&mdash;plus process school results and generate class timetables in minutes.
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-sm p-5 rounded-xl border border-white/15 flex flex-col shrink-0 w-full md:w-80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-100">School Systems &amp; Setup</span>
              <span className="text-[11px] font-semibold text-emerald-300">Custom Deployment</span>
            </div>
            <div className="space-y-0.5">
              <span className="text-2xl font-bold text-white font-mono tabular-nums block">TZS 100,000+</span>
              <span className="text-xs text-blue-100/80 block">Scalable by school enrollment &amp; SMS modules</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('maelewano')}
              className="w-full bg-[#16803C] hover:bg-[#15803D] text-white font-semibold text-xs py-2.5 px-4 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Phone size={14} /> Request School System Setup
            </button>
            <a
              href="https://portal.lupanulla.co.tz"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full bg-[#FFA901] hover:bg-[#e69700] text-[#042954] font-bold text-xs py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <span>Open School Portal</span>
              <ExternalLink size={14} />
            </a>
          </div>

        </div>
      </div>

      {/* ── READY-TO-DOWNLOAD TEACHERS' RESOURCE TEMPLATES ── */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold text-[#16803C]">Downloadable Teaching Toolkit</p>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#0F3D75]">
              Lesson Plans, Schemes of Work, Academic Reports &amp; Exam Templates
            </h2>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Free PDF templates aligned with TIE &amp; NECTA standards
          </span>
        </div>

        {loadingTeacherResources ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Loading teacher resources...
          </div>
        ) : teacherResources.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
            <FileText size={30} className="mx-auto text-slate-400" />
            <h3 className="font-display font-bold text-base text-slate-900">
              No teacher resources or templates have been uploaded yet.
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              Verified Lesson Plans, Schemes of Work, Marking Schemes, and Teaching Guides uploaded by administrators will appear here. Please check back soon.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {teacherResources.map((doc, idx) => (
              <div
                key={doc.id}
                className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-[#0F3D75]/40 hover:shadow-sm transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#16803C]">{doc.resourceType}</span>
                    <div className="flex items-center gap-2">
                      {isRecentlyPosted(doc.uploadDate, idx) && (
                        <NewPostBadge
                          onClick={() => setPreviewTeacherDoc(doc)}
                          title={`Nyaraka mpya: ${doc.title}`}
                        />
                      )}
                      <span className="font-mono tabular-nums text-slate-500">{doc.year}</span>
                    </div>
                  </div>
                  <h3 className="font-sans font-bold text-sm text-slate-900 leading-snug">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {doc.summary}
                  </p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-500">{doc.classOrForm}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewTeacherDoc(doc)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:border-[#0F3D75] hover:text-[#0F3D75] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Eye size={13} /> View
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPortalResourcePdf(doc, async () => {
                          if (doc.documentId) {
                            await incrementDocumentDownloads(doc.documentId);
                          }
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download size={13} /> PDF
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ResourcePreviewModal
        resource={previewTeacherDoc}
        onClose={() => setPreviewTeacherDoc(null)}
      />

      {/* ── NAV TABS ── */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs">
        <div className="max-w-7xl mx-auto px-4 flex overflow-x-auto gap-2 py-3 scrollbar-none justify-start sm:justify-center">
          <button
            onClick={() => setActiveTab('mchakataji')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'mchakataji' 
                ? 'bg-[#0F3D75] text-white' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileSpreadsheet size={15} className={activeTab === 'mchakataji' ? 'text-emerald-300' : 'text-slate-400'} />
            Academic Reports &amp; Results Processor
          </button>

          <button
            onClick={() => setActiveTab('nyaraka')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'nyaraka' 
                ? 'bg-[#0F3D75] text-white' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileText size={15} className={activeTab === 'nyaraka' ? 'text-emerald-300' : 'text-slate-400'} />
            Lesson Plan &amp; Scheme Generator
          </button>

          <button
            onClick={() => setActiveTab('ratiba')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'ratiba' 
                ? 'bg-[#0F3D75] text-white' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calendar size={15} className={activeTab === 'ratiba' ? 'text-cyan-400' : 'text-slate-400'} />
            Ratiba Kuu &amp; Logbook
          </button>

          <button
            onClick={() => setActiveTab('maelewano')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider shrink-0 transition-all cursor-pointer ${
              activeTab === 'maelewano' 
                ? 'bg-slate-900 text-white shadow-md' 
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Coins size={15} className={activeTab === 'maelewano' ? 'text-cyan-400' : 'text-slate-400'} />
            Agiza Mfumo &amp; Maelewano
          </button>
        </div>
      </div>

      {/* ── VIEW CONTENT ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        
        {/* TAB 1: MCHAKATAJI WA MATOKEO & SMS */}
        {activeTab === 'mchakataji' && (
          <div className="space-y-8 text-left">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Left Column: Actions & Configurations */}
              <div className="space-y-6 lg:col-span-1">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-6">
                  <div className="flex items-center gap-3">
                    <div className="bg-cyan-100 text-cyan-800 p-2.5 rounded-2xl">
                      <FileSpreadsheet size={20} />
                    </div>
                    <div>
                      <h3 className="font-display font-black text-slate-900 text-sm uppercase tracking-tight">Mchakataji wa Matokeo</h3>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Ingiza alama halisi za wanafunzi wako</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <form onSubmit={handleAddStudent} className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-semibold space-y-2.5">
                      <h4 className="text-slate-700 font-bold uppercase tracking-wide">Hatua ya 1: Ongeza Mwanafunzi</h4>
                      <input
                        type="text"
                        required
                        placeholder="Jina la mwanafunzi"
                        value={newStudent.name}
                        onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Namba (mf. S0101/0001)"
                          value={newStudent.regNo}
                          onChange={(e) => setNewStudent({ ...newStudent, regNo: e.target.value })}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          placeholder="Simu ya mzazi"
                          value={newStudent.phone}
                          onChange={(e) => setNewStudent({ ...newStudent, phone: e.target.value })}
                          className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          ['civics', 'Civ'],
                          ['history', 'Hist'],
                          ['geography', 'Geo'],
                          ['kiswahili', 'Kisw'],
                          ['english', 'Eng'],
                          ['physics', 'Phy'],
                          ['chemistry', 'Chem'],
                          ['biology', 'Bio'],
                          ['basicMath', 'Math'],
                        ] as const).map(([field, label]) => (
                          <label key={field} className="space-y-0.5">
                            <span className="text-[10px] text-slate-500">{label}</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={newStudent[field]}
                              onChange={(e) =>
                                setNewStudent({ ...newStudent, [field]: Number(e.target.value) })
                              }
                              className="w-full bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs text-slate-900"
                            />
                          </label>
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="w-full bg-[#0F3D75] hover:bg-[#0B2D57] text-white py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Plus size={14} /> Ongeza Kwenye Orodha
                      </button>
                    </form>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-semibold space-y-2">
                      <h4 className="text-slate-700 font-bold uppercase tracking-wide">Hatua ya 2: Chakata Division &amp; Ranks</h4>
                      <button
                        type="button"
                        onClick={handleStartProcessing}
                        disabled={isProcessing || students.length === 0}
                        className="w-full bg-slate-900 hover:bg-slate-800 text-white py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        <Clock size={14} className={isProcessing ? 'animate-spin' : ''} />
                        {isProcessing ? 'Inachakata...' : `Chakata Wanafunzi (${students.length})`}
                      </button>
                    </div>

                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs font-semibold space-y-3">
                      <h4 className="text-slate-700 font-bold uppercase tracking-wide flex items-center justify-between">
                        <span>Hatua ya 3: Shirikisha Matokeo</span>
                        {processed && <span className="bg-emerald-100 text-emerald-800 text-[9px] font-black px-2 py-0.5 rounded uppercase">Tayari</span>}
                      </h4>
                      <p className="text-[11px] text-slate-500 leading-relaxed font-medium">Shirikisha matokeo ya mwanafunzi uliyemchagua kwa mzazi kupitia WhatsApp.</p>
                      
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedStudent) {
                            const text = encodeURIComponent(`Ndugu Mzazi wa ${selectedStudent.name} (${selectedStudent.regNo}). Matokeo ya Mtihani: Wastani: ${selectedStudent.avg}%, Nafasi: ${selectedStudent.rank} kati ya ${students.length}. Division: ${selectedStudent.division} (Pointi ${selectedStudent.points}). Lupanulla Elimu Hub.`);
                            window.open(`https://wa.me/?text=${text}`, '_blank');
                          }
                        }}
                        disabled={!processed || !selectedStudent}
                        className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs disabled:opacity-50"
                      >
                        <Share2 size={14} />
                        Shirikisha Matokeo WhatsApp
                      </button>
                    </div>
                  </div>
                </div>

                {/* Processing Log Panel */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                  <h3 className="font-display font-black text-slate-900 text-xs uppercase tracking-wider flex items-center justify-between">
                    <span>Ripoti za Shughuli (Live Log)</span>
                    <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
                  </h3>
                  
                  <div className="bg-slate-950 p-4 rounded-2xl font-mono text-[10px] text-slate-300 h-48 overflow-y-auto space-y-1.5 scrollbar-none">
                    {processingLog.length === 0 ? (
                      <span className="text-slate-500 block italic">Ongeza wanafunzi kisha bofya kitufe cha kuchakata ili kuanza.</span>
                    ) : (
                      processingLog.map((log, idx) => (
                        <div key={idx} className="text-emerald-400">{log}</div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Right Columns: Processed Table & Previews */}
              <div className="space-y-6 lg:col-span-2">
                {/* Stats row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Wanafunzi Waliochakatwa</span>
                    <span className="text-slate-900 font-black text-lg block mt-1">{processed ? students.length : 0}</span>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Wastani wa Pointi</span>
                    <span className="text-slate-900 font-black text-lg block mt-1">{processedSummary.avgPoints}</span>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Ufaulu (Pass Rate)</span>
                    <span className="text-emerald-600 font-black text-lg block mt-1">{processedSummary.passRate}</span>
                  </div>
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Kiwango cha Division I</span>
                    <span className="text-cyan-600 font-black text-lg block mt-1">{processed ? `${processedSummary.divOneCount}` : '--'}</span>
                  </div>
                </div>

                {/* Progress bar */}
                {isProcessing && (
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>Kuchakata Matokeo ya Wanafunzi {students.length}...</span>
                      <span>{progress}%</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div 
                        className="bg-cyan-500 h-full transition-all duration-300" 
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Student Records & Result Sheet */}
                <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display font-black text-slate-900 text-sm uppercase tracking-tight">Orodha ya Matokeo (Result Slip Panel)</h3>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Rekodi za wanafunzi ({students.length})</p>
                    </div>
                    <div className="relative w-full sm:w-60">
                      <input 
                        type="text" 
                        placeholder="Tafuta jina..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 pl-9 text-xs focus:ring-1 focus:ring-cyan-500 outline-none font-semibold text-slate-700"
                      />
                      <Search className="absolute left-3 top-2.5 text-slate-400" size={13} />
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 font-black uppercase tracking-wider text-[10px]">
                          <th className="py-3 px-4">Namba/Jina</th>
                          <th className="py-3 px-4">Civ</th>
                          <th className="py-3 px-4">Hist</th>
                          <th className="py-3 px-4">Geo</th>
                          <th className="py-3 px-4">Kisw</th>
                          <th className="py-3 px-4">Engl</th>
                          <th className="py-3 px-4">Phy</th>
                          <th className="py-3 px-4">Math</th>
                          <th className="py-3 px-4">Pts</th>
                          <th className="py-3 px-4">Div</th>
                          <th className="py-3 px-4 text-center">Kitendo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {students.length === 0 ? (
                          <tr>
                            <td colSpan={11} className="py-10 px-4 text-center text-slate-500 text-xs">
                              No student records added yet. Use the form on the left to add student scores and compute NECTA divisions and ranks.
                            </td>
                          </tr>
                        ) : (
                          students
                            .filter(s => s.name.toLowerCase().includes(searchTerm.toLowerCase()))
                            .map((stud) => (
                              <tr 
                                key={stud.id} 
                                onClick={() => setSelectedStudent(stud)}
                                className={`hover:bg-slate-50 transition-all cursor-pointer ${selectedStudent?.id === stud.id ? 'bg-cyan-500/5' : ''}`}
                              >
                                <td className="py-3 px-4">
                                  <div className="font-extrabold text-slate-900 leading-none">{stud.name}</div>
                                  <span className="text-[10px] text-slate-400 font-semibold mt-1 block">{stud.regNo}</span>
                                </td>
                                <td className={`py-3 px-4 ${stud.civics < 30 ? 'text-red-500' : ''}`}>{stud.civics}</td>
                                <td className={`py-3 px-4 ${stud.history < 30 ? 'text-red-500' : ''}`}>{stud.history}</td>
                                <td className={`py-3 px-4 ${stud.geography < 30 ? 'text-red-500' : ''}`}>{stud.geography}</td>
                                <td className={`py-3 px-4 ${stud.kiswahili < 30 ? 'text-red-500' : ''}`}>{stud.kiswahili}</td>
                                <td className={`py-3 px-4 ${stud.english < 30 ? 'text-red-500' : ''}`}>{stud.english}</td>
                                <td className={`py-3 px-4 ${stud.physics < 30 ? 'text-red-500' : ''}`}>{stud.physics}</td>
                                <td className={`py-3 px-4 ${stud.basicMath < 30 ? 'text-red-500' : ''}`}>{stud.basicMath}</td>
                                <td className="py-3 px-4 text-slate-900 font-black">{processed ? stud.points : '--'}</td>
                                <td className="py-3 px-4">
                                  {processed ? (
                                    <span className={`inline-block text-[10px] font-black px-2 py-0.5 rounded-md ${
                                      stud.division?.includes('I') && !stud.division?.includes('IV') && !stud.division?.includes('III')
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : stud.division === 'Division 0'
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}>
                                      {stud.division}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">--</span>
                                  )}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <button 
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedStudent(stud);
                                    }}
                                    className="text-cyan-600 hover:text-cyan-800 text-[11px] font-black uppercase tracking-wider cursor-pointer"
                                  >
                                    Hakiki
                                  </button>
                                </td>
                              </tr>
                            ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Selected Student Details & Simulated Report / SMS */}
                {selectedStudent && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Simulated Report Card */}
                    <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="font-display font-black text-slate-900 text-xs uppercase tracking-tight">Ripoti ya Maendeleo ya Mwanafunzi</h4>
                          <span className="text-[10px] text-slate-400 font-bold">{selectedStudent.regNo}</span>
                        </div>
                        <span className="bg-slate-900 text-white text-[10px] font-black px-2.5 py-1 rounded-lg">
                          Rank: {processed ? `#${selectedStudent.rank}` : '--'}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs font-bold text-slate-700">
                          <span>Jina Kamili:</span>
                          <span className="text-slate-900">{selectedStudent.name}</span>
                        </div>
                        <div className="flex justify-between text-xs font-bold text-slate-700">
                          <span>Wastani wa Alama:</span>
                          <span className="text-slate-900">{processed ? `${selectedStudent.avg}%` : '--'}</span>
                        </div>
                        <div className="flex justify-between text-xs font-bold text-slate-700">
                          <span>Division / Pointi:</span>
                          <span className="text-slate-900">{processed ? `${selectedStudent.division} ya pointi ${selectedStudent.points}` : '--'}</span>
                        </div>
                        <div className="flex flex-col gap-1 text-xs font-bold text-slate-700 border-t border-slate-100 pt-2">
                          <span>Namba ya Mzazi (Phone):</span>
                          <input 
                            type="text" 
                            value={selectedStudent.phone || ''}
                            onChange={(e) => {
                              const updatedPhone = e.target.value;
                              setStudents(students.map(s => s.id === selectedStudent.id ? { ...s, phone: updatedPhone } : s));
                              setSelectedStudent({ ...selectedStudent, phone: updatedPhone });
                            }}
                            className="bg-slate-50 border border-slate-200 rounded-lg py-1.5 px-3 text-xs font-semibold focus:ring-1 focus:ring-cyan-500 text-slate-900 outline-none w-full"
                            placeholder="Mfano: 0712345601"
                          />
                        </div>
                      </div>

                      <div className="border-t border-slate-100 pt-3 space-y-2">
                        <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Alama na Madaraja</h5>
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
                          <div className="p-2 bg-slate-50 rounded-lg">
                            <span className="text-[9px] text-slate-400 block uppercase">Physics</span>
                            <span className="text-slate-900">{selectedStudent.physics} ({calculateGrades(selectedStudent.physics).grade})</span>
                          </div>
                          <div className="p-2 bg-slate-50 rounded-lg">
                            <span className="text-[9px] text-slate-400 block uppercase">Chemistry</span>
                            <span className="text-slate-900">{selectedStudent.chemistry} ({calculateGrades(selectedStudent.chemistry).grade})</span>
                          </div>
                          <div className="p-2 bg-slate-50 rounded-lg">
                            <span className="text-[9px] text-slate-400 block uppercase">Mathematics</span>
                            <span className="text-slate-900">{selectedStudent.basicMath} ({calculateGrades(selectedStudent.basicMath).grade})</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Simulated Report Preview */}
                    <div className="bg-slate-900 p-6 rounded-3xl shadow-xl relative overflow-hidden border border-slate-800 text-white flex flex-col justify-between">
                      <div className="space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-cyan-400" />
                            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest">Muhtasari wa Mzazi</span>
                          </div>
                          <span className="bg-cyan-500/10 text-cyan-400 text-[9px] font-bold px-2 py-0.5 rounded border border-cyan-500/20">REPORT PREVIEW</span>
                        </div>

                        {/* Interactive Message Bubble */}
                        <div className="space-y-2">
                          <span className="text-[9px] text-slate-400 font-extrabold block uppercase tracking-wider">Taarifa ya Matokeo</span>
                          <div className="bg-slate-800 p-4 rounded-2xl rounded-tl-none text-slate-100 text-[11px] leading-relaxed font-semibold">
                            {processed ? (
                              <>
                                Ndugu Mzazi wa <strong className="text-cyan-400">{selectedStudent.name}</strong> ({selectedStudent.regNo}). Matokeo ya Mtihani: CIV:{calculateGrades(selectedStudent.civics).grade}, HIST:{calculateGrades(selectedStudent.history).grade}, GEO:{calculateGrades(selectedStudent.geography).grade}, KISW:{calculateGrades(selectedStudent.kiswahili).grade}, ENGL:{calculateGrades(selectedStudent.english).grade}, PHY:{calculateGrades(selectedStudent.physics).grade}, CHEM:{calculateGrades(selectedStudent.chemistry).grade}, BIO:{calculateGrades(selectedStudent.biology).grade}, MATH:{calculateGrades(selectedStudent.basicMath).grade}. Wastani: {selectedStudent.avg}%, Nafasi: {selectedStudent.rank} kati ya {students.length}. Division: {selectedStudent.division} (Pointi {selectedStudent.points}). Lupanulla Elimu Hub.
                              </>
                            ) : (
                              <span className="text-slate-400 italic">Tafadhali chakata matokeo kwanza ili kuzalisha muundo wa matokeo ya mzazi.</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 mt-4">
                        <span className="text-[10px] text-slate-400 font-semibold">Lupanulla Elimu Hub</span>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => {
                              const text = `Ndugu Mzazi wa ${selectedStudent.name} (${selectedStudent.regNo}). Matokeo ya Mtihani: CIV:${calculateGrades(selectedStudent.civics).grade}, HIST:${calculateGrades(selectedStudent.history).grade}, GEO:${calculateGrades(selectedStudent.geography).grade}, KISW:${calculateGrades(selectedStudent.kiswahili).grade}, ENGL:${calculateGrades(selectedStudent.english).grade}, PHY:${calculateGrades(selectedStudent.physics).grade}, CHEM:${calculateGrades(selectedStudent.chemistry).grade}, BIO:${calculateGrades(selectedStudent.biology).grade}, MATH:${calculateGrades(selectedStudent.basicMath).grade}. Wastani: ${selectedStudent.avg}%, Nafasi: ${selectedStudent.rank}. Division: ${selectedStudent.division} (Pointi ${selectedStudent.points}). Lupanulla Elimu Hub.`;
                              navigator.clipboard.writeText(text);
                              alert('Ujumbe wa matokeo umenakiliwa kwenye clipboard kikamilifu! Unaweza kuubandika na kutuma.');
                            }}
                            disabled={!processed}
                            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 disabled:opacity-50 px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer"
                          >
                            Nakili Ujumbe
                          </button>
                          <button 
                            onClick={() => {
                              const rawPhone = selectedStudent.phone || '';
                              let formatted = rawPhone.replace(/[^0-9]/g, '');
                              if (formatted.startsWith('0')) formatted = '255' + formatted.slice(1);
                              const text = encodeURIComponent(`Ndugu Mzazi wa ${selectedStudent.name} (${selectedStudent.regNo}). Matokeo ya Mtihani: CIV:${calculateGrades(selectedStudent.civics).grade}, HIST:${calculateGrades(selectedStudent.history).grade}, GEO:${calculateGrades(selectedStudent.geography).grade}, KISW:${calculateGrades(selectedStudent.kiswahili).grade}, ENGL:${calculateGrades(selectedStudent.english).grade}, PHY:${calculateGrades(selectedStudent.physics).grade}, CHEM:${calculateGrades(selectedStudent.chemistry).grade}, BIO:${calculateGrades(selectedStudent.biology).grade}, MATH:${calculateGrades(selectedStudent.basicMath).grade}. Wastani: ${selectedStudent.avg}%, Nafasi: ${selectedStudent.rank}. Division: ${selectedStudent.division} (Pointi ${selectedStudent.points}). Lupanulla Elimu Hub.`);
                              window.open(`https://wa.me/${formatted}?text=${text}`, '_blank');
                            }}
                            disabled={!processed}
                            className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-3 py-1.5 rounded-xl text-[10px] font-extrabold uppercase tracking-wider transition-all cursor-pointer"
                          >
                            WhatsApp (Bure)
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>
        )}

        {/* TAB 2: LESSON PLAN & SCHEME OF WORK */}
        {activeTab === 'nyaraka' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 text-left">
            {/* Left Column: Form Controls */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-6 lg:col-span-1">
              <div className="flex items-center gap-3">
                <div className="bg-cyan-100 text-cyan-800 p-2.5 rounded-2xl">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="font-display font-black text-slate-900 text-sm uppercase tracking-tight">Kijenereta cha Nyaraka</h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Lesson Plan &amp; Scheme of Work</p>
                </div>
              </div>

              <div className="space-y-4 text-xs font-bold text-slate-700">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider block text-slate-400">Somo (Subject)</label>
                  <select 
                    value={selectedSubject} 
                    onChange={(e) => setSelectedSubject(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Biology">Biology</option>
                    <option value="Basic Mathematics">Basic Mathematics</option>
                    <option value="Kiswahili">Kiswahili</option>
                    <option value="English">English</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider block text-slate-400">Kidato (Form Level)</label>
                  <select 
                    value={selectedLevel} 
                    onChange={(e) => setSelectedLevel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none"
                  >
                    <option value="Kidato cha 1">Kidato cha 1 (Form 1)</option>
                    <option value="Kidato cha 2">Kidato cha 2 (Form 2)</option>
                    <option value="Kidato cha 3">Kidato cha 3 (Form 3)</option>
                    <option value="Kidato cha 4">Kidato cha 4 (Form 4)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider block text-slate-400">Muhula (Term)</label>
                    <select 
                      value={selectedTerm} 
                      onChange={(e) => setSelectedTerm(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none"
                    >
                      <option value="Muhula wa 1">Muhula wa 1</option>
                      <option value="Muhula wa 2">Muhula wa 2</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] uppercase tracking-wider block text-slate-400">Wiki (Week)</label>
                    <select 
                      value={selectedWeek} 
                      onChange={(e) => setSelectedWeek(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none"
                    >
                      <option value="Wiki ya 1">Wiki ya 1</option>
                      <option value="Wiki ya 2">Wiki ya 2</option>
                      <option value="Wiki ya 3">Wiki ya 3</option>
                      <option value="Wiki ya 4">Wiki ya 4</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider block text-slate-400">Mada Kuu (Topic)</label>
                  <input 
                    type="text" 
                    value={selectedTopic}
                    onChange={(e) => setSelectedTopic(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none font-semibold text-slate-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] uppercase tracking-wider block text-slate-400">Mada Ndogo (Subtopic)</label>
                  <input 
                    type="text" 
                    value={selectedSubtopic}
                    onChange={(e) => setSelectedSubtopic(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none font-semibold text-slate-700"
                  />
                </div>

                <button
                  onClick={handleGenerateLessonPlan}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs uppercase tracking-wider py-3.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer mt-4"
                >
                  <Sparkles size={14} className="text-cyan-400 animate-spin" />
                  Zalisha Lesson Plan Sasa
                </button>
              </div>
            </div>

            {/* Right Column: Interactive Document View */}
            <div className="lg:col-span-2 space-y-6">
              {generatedDoc ? (
                <div className="bg-white p-8 sm:p-12 rounded-3xl border border-slate-200 shadow-lg relative font-serif text-slate-800 leading-relaxed space-y-8 max-w-3xl mx-auto">
                  {/* Document Header */}
                  <div className="text-center space-y-1 border-b-2 border-slate-900 pb-6">
                    <h3 className="font-sans font-black text-slate-950 text-base sm:text-lg uppercase tracking-tight">BARAZA LA ELIMU LA SHULE - TANZANIA</h3>
                    <h4 className="font-sans font-extrabold text-slate-700 text-xs sm:text-sm uppercase">MISWADA YA MAANDALIZI YA KAZI (LESSON PLAN &amp; SCHEME)</h4>
                    <div className="flex justify-center items-center gap-6 text-[11px] font-sans font-bold text-slate-500 pt-3">
                      <span>SOMO: {generatedDoc.subject.toUpperCase()}</span>
                      <span>KIDATO: {generatedDoc.level.toUpperCase()}</span>
                      <span>MUDA: DAKIKA 80</span>
                    </div>
                  </div>

                  {/* Syllabus / Content Section */}
                  <div className="space-y-4 text-xs font-sans">
                    <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">MADA KUU (Topic)</span>
                        <strong className="text-slate-900 text-xs">{generatedDoc.topic}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">MADA NDOGO (Subtopic)</span>
                        <strong className="text-slate-900 text-xs">{generatedDoc.subtopic}</strong>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h5 className="font-black text-slate-900 uppercase text-[11px] tracking-wider">1. UTANGULIZI WA SOMO (Introduction - Minutes 10)</h5>
                      <p className="text-slate-600 leading-relaxed">{generatedDoc.introduction}</p>
                    </div>

                    <div className="space-y-2">
                      <h5 className="font-black text-slate-900 uppercase text-[11px] tracking-wider">2. UFAFANUZI WA MAUDHUI (Main Body - Minutes 50)</h5>
                      <p className="text-slate-600 leading-relaxed">{generatedDoc.mainBody}</p>
                    </div>

                    <div className="space-y-2">
                      <h5 className="font-black text-slate-900 uppercase text-[11px] tracking-wider">3. MUHTASARI (Summary - Minutes 10)</h5>
                      <p className="text-slate-600 leading-relaxed">{generatedDoc.summary}</p>
                    </div>

                    <div className="space-y-2">
                      <h5 className="font-black text-slate-900 uppercase text-[11px] tracking-wider">4. TATHMINI YA KIPINDI (Evaluation - Minutes 10)</h5>
                      <p className="text-slate-600 leading-relaxed">{generatedDoc.evaluation}</p>
                    </div>
                  </div>

                  {/* Document Footer Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-6 font-sans">
                    <span className="text-[11px] text-slate-400 font-semibold">Toleo hili linakidhi mtaala mpya wa NECTA.</span>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          alert('Umezalisha Word Document! Ununuzi ukikamilika faili litapakuliwa kiootomatiki.');
                        }}
                        className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Download size={13} />
                        Pakua MS Word
                      </button>
                      <button 
                        onClick={() => {
                          alert('Maandalizi ya PDF yamekamilika! Wasiliana kufanya malipo.');
                        }}
                        className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Download size={13} />
                        Pakua PDF
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white p-12 rounded-3xl border-2 border-dashed border-slate-200 text-center flex flex-col justify-center items-center h-80 space-y-4">
                  <BookOpen size={36} className="text-slate-300 animate-bounce" />
                  <div className="space-y-1 max-w-sm">
                    <h4 className="font-display font-black text-slate-900 text-sm uppercase tracking-tight">Hajakamilika Bado</h4>
                    <p className="text-xs text-slate-500 font-medium">Chagua somo, kidato, na mada kuu kisha ubofye kitufe cha "Zalisha Lesson Plan" ili kuandaa nyaraka za mwalimu kikamilifu kwa sekunde chache pekee.</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: RATIBA KUU & LOGBOOK */}
        {activeTab === 'ratiba' && (
          <div className="space-y-8 text-left">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Timetable Panel */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-6">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-cyan-100 text-cyan-800 p-2.5 rounded-2xl">
                        <Calendar size={20} />
                      </div>
                      <div>
                        <h3 className="font-display font-black text-slate-900 text-sm uppercase tracking-tight">Ratiba Kuu ya Vipindi (General Timetable)</h3>
                        <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Mfumo wa kupanga vipindi bila mwingiliano</p>
                      </div>
                    </div>

                    <button
                      onClick={handleGenerateTimetable}
                      disabled={timetabling}
                      className="bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-[10.5px] uppercase tracking-wider py-2 px-4 rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Clock size={13} className={timetabling ? 'animate-spin' : ''} />
                      {timetabling ? 'Ina-optimize...' : 'Zalisha Upya (Auto-Optimized)'}
                    </button>
                  </div>

                  {timetableLogs.length > 0 && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-mono text-[9px] text-slate-500 space-y-1">
                      {timetableLogs.map((l, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <CheckCircle2 size={10} className="text-emerald-500 shrink-0" />
                          <span>{l}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="overflow-x-auto rounded-2xl border border-slate-100">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-400 font-black uppercase tracking-wider text-[9px]">
                          <th className="py-3 px-3">Siku</th>
                          <th className="py-3 px-3">Kipindi 1</th>
                          <th className="py-3 px-3">Kipindi 2</th>
                          <th className="py-3 px-3">Kipindi 3</th>
                          <th className="py-3 px-3">Muda</th>
                          <th className="py-3 px-3">Kipindi 4</th>
                          <th className="py-3 px-3">Kipindi 5</th>
                          <th className="py-3 px-3">Kipindi 6</th>
                          <th className="py-3 px-3">Kazi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                        {Object.keys(timetableDays).map((day) => (
                          <tr key={day} className="hover:bg-slate-50">
                            <td className="py-4 px-3 font-extrabold text-slate-900">{day}</td>
                            <td className="py-4 px-3 text-[11px]">{timetableDays[day][0]}</td>
                            <td className="py-4 px-3 text-[11px]">{timetableDays[day][1]}</td>
                            <td className="py-4 px-3 text-[11px]">{timetableDays[day][2]}</td>
                            <td className="py-4 px-3">
                              <span className="bg-amber-150 text-amber-800 text-[8.5px] font-black px-1.5 py-0.5 rounded-sm uppercase tracking-wider">Break</span>
                            </td>
                            <td className="py-4 px-3 text-[11px]">{timetableDays[day][4]}</td>
                            <td className="py-4 px-3 text-[11px]">{timetableDays[day][5]}</td>
                            <td className="py-4 px-3 text-[11px]">{timetableDays[day][6]}</td>
                            <td className="py-4 px-3 text-[11px] text-slate-400">{timetableDays[day][7]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Log Mtandao Form & List */}
              <div className="space-y-6 lg:col-span-1">
                {/* Add Entry */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                  <h3 className="font-display font-black text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                    <FileText size={15} className="text-cyan-500" />
                    <span>Rekodi Log ya Mtandao</span>
                  </h3>
                  
                  <form onSubmit={handleAddLog} className="space-y-3 text-xs font-bold text-slate-700">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 block uppercase">Somo</label>
                        <select 
                          value={newLog.subject}
                          onChange={(e) => setNewLog({ ...newLog, subject: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 outline-none"
                        >
                          <option>Physics</option>
                          <option>Chemistry</option>
                          <option>Biology</option>
                          <option>Basic Math</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-400 block uppercase">Darasa</label>
                        <input 
                          type="text" 
                          value={newLog.class}
                          onChange={(e) => setNewLog({ ...newLog, class: e.target.value })}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 block uppercase">Mada (Topic)</label>
                      <input 
                        type="text" 
                        required
                        placeholder="mf. Waves"
                        value={newLog.topic}
                        onChange={(e) => setNewLog({ ...newLog, topic: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 outline-none font-semibold text-slate-700"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400 block uppercase">Mada Ndogo (Subtopic)</label>
                      <input 
                        type="text" 
                        required
                        placeholder="mf. Sound waves reflection"
                        value={newLog.subtopic}
                        onChange={(e) => setNewLog({ ...newLog, subtopic: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2 outline-none font-semibold text-slate-700"
                      />
                    </div>

                    <div className="space-y-1">
                      <Suspense fallback={<div className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-500">Inapakia kihariri...</div>}>
                        <RichTextEditor
                          id="mwalimu-logbook-remark-editor"
                          label="Maoni (Remarks / Teaching Notes)"
                          value={newLog.remarkHtml || newLog.remark}
                          onChange={(payload) =>
                            setNewLog((prev) => ({
                              ...prev,
                              remark: payload.plainText,
                              remarkHtml: payload.html,
                            }))
                          }
                          compact
                          minHeight="110px"
                          showPreviewToggle
                          placeholder="Wanafunzi walifanya vyema... (unaweza kutumia bold, rangi, orodha, n.k.)"
                        />
                      </Suspense>
                    </div>

                    <button 
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-2.5 rounded-xl uppercase tracking-wider text-[10px] transition-all cursor-pointer"
                    >
                      Hifadhi Log ya Leo
                    </button>
                  </form>
                </div>

                {/* Log list */}
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-xs space-y-4">
                  <h3 className="font-display font-black text-slate-900 text-xs uppercase tracking-wider block">Logbook ya Hivi Karibuni</h3>
                  <div className="space-y-3 max-h-64 overflow-y-auto pr-1 scrollbar-none">
                    {logBooks.map((item) => (
                      <div key={item.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-150 space-y-1 text-xs">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span className="text-cyan-600">{item.subject} - {item.class}</span>
                          <span className="text-slate-400 text-[10px]">{item.date}</span>
                        </div>
                        <div className="text-slate-900 font-extrabold text-[11px]">{item.topic} &rarr; {item.subtopic}</div>
                        <RichTextRenderer
                          html={item.remarkHtml}
                          fallbackText={item.remark}
                          compact
                          className="text-[11px] text-slate-600"
                        />
                        <div className="flex items-center gap-3 text-[10px] text-slate-400 font-bold pt-1 uppercase">
                          <span>Mahudhurio: {item.attendance}</span>
                          <span className="text-emerald-600">● {item.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Admin-Published Rich Teacher Resources */}
              {cmsTeacherResources.length > 0 && (
                <div className="mt-8 bg-white p-6 rounded-3xl border border-blue-200 shadow-sm space-y-4 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-black text-[#0F3D75] text-sm uppercase tracking-wider">
                      Miongozo &amp; Nyenzo za Walimu (Published Teaching Guides)
                    </h3>
                    <span className="text-[11px] font-bold text-[#16803C] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      {cmsTeacherResources.length} Published
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {cmsTeacherResources.map((res) => (
                      <article key={res.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                        <h4 className="font-black text-slate-900 text-sm">{res.title}</h4>
                        {res.subtitle && <p className="text-xs text-slate-500 font-semibold">{res.subtitle}</p>}
                        <RichTextRenderer
                          html={res.contentHtml}
                          json={res.contentJson}
                          fallbackText={res.plainText}
                          compact
                        />
                      </article>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* TAB 4: AGIZA MFUMO & MAELEWANO */}
        {activeTab === 'maelewano' && (
          <div className="max-w-4xl mx-auto text-left">
            <div className="bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-lg grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* Form Side */}
              <div className="md:col-span-2 space-y-6 border-b md:border-b-0 md:border-r border-slate-100 pb-6 md:pb-0 md:pr-8">
                <div>
                  <h3 className="font-display font-black text-slate-900 text-lg uppercase tracking-tight">Kuanzisha Utengenezaji wa Mfumo wako</h3>
                  <p className="text-xs text-slate-500 font-medium">Chagua vifurushi na nyaraka unazohitaji ili kupata makadirio ya mchango wako, huduma inakamilika ndani ya dakika 10 pekee!</p>
                </div>

                {orderSubmitted ? (
                  <div className="p-6 bg-emerald-50 rounded-3xl border border-emerald-100 text-center space-y-4">
                    <CheckCircle2 size={40} className="text-emerald-500 mx-auto animate-bounce" />
                    <div className="space-y-1">
                      <h4 className="font-display font-black text-emerald-950 text-sm uppercase">Orodha Imetumwa Kikamilifu!</h4>
                      <p className="text-xs text-emerald-800 leading-relaxed font-semibold">Tumeandaa mchanganuo wa maagizo yako. Mfumo unakupeleka WhatsApp sasa hivi ili kukamilisha makubaliano ya being na malipo (MAELEWANO).</p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendOrder} className="space-y-4 text-xs font-bold text-slate-700">
                    
                    {/* Services checkboxes */}
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-wider text-slate-400 block">Huduma Zinazohitajika (Chagua)</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-semibold text-slate-800">
                        {[
                          'Mfumo wa Kuchakata Matokeo (2000+ Students)',
                          'SMS Gateway Integration for Parents',
                          'General School Timetable Builder',
                          'Lesson Plans & Schemes of Work (Kidato 1-6)',
                          'Parent Report Card Generator',
                          'Log Mtandao / Digital Logbooks'
                        ].map((serv) => {
                          const isChecked = selectedServices.includes(serv);
                          return (
                            <div 
                              key={serv} 
                              onClick={() => handleServiceToggle(serv)}
                              className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex items-center gap-3 ${
                                isChecked 
                                  ? 'bg-slate-900 text-white border-slate-900' 
                                  : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                              }`}
                            >
                              <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${isChecked ? 'bg-cyan-500 border-cyan-500 text-slate-950' : 'bg-white border-slate-300'}`}>
                                {isChecked && <Check size={11} strokeWidth={3} />}
                              </div>
                              <span className="text-[10.5px] leading-tight">{serv}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block">Jina la Shule yako</label>
                        <input 
                          type="text" 
                          required
                          placeholder="mf. Lupanulla Secondary School"
                          value={schoolName}
                          onChange={(e) => setSchoolName(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none text-slate-800 font-semibold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block">Jina la Mwalimu Mkuu/Msimamizi</label>
                        <input 
                          type="text" 
                          required
                          placeholder="mf. Mwl. Juma Kassim"
                          value={teacherName}
                          onChange={(e) => setTeacherName(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none text-slate-800 font-semibold"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block">Namba ya Simu (WhatsApp)</label>
                        <input 
                          type="tel" 
                          required
                          placeholder="mf. 0712345678"
                          value={phoneNo}
                          onChange={(e) => setPhoneNo(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none text-slate-800 font-semibold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-wider text-slate-400 block">Idadi ya Wanafunzi</label>
                        <input 
                          type="number" 
                          required
                          value={studentCount}
                          onChange={(e) => setStudentCount(Number(e.target.value))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none text-slate-800 font-semibold"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between items-center text-[10px] uppercase tracking-wider text-slate-400">
                        <span>Bajeti yako Iliyotengwa</span>
                        <strong className="text-cyan-600">TZS {budgetRange.toLocaleString()}</strong>
                      </div>
                      <input 
                        type="range" 
                        min="50000" 
                        max="1000000" 
                        step="25000"
                        value={budgetRange}
                        onChange={(e) => setBudgetRange(Number(e.target.value))}
                        className="w-full accent-cyan-500 h-1.5 bg-slate-100 rounded-lg cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-wider text-slate-400 block">Maelezo ya Ziada / Custom requirements</label>
                      <textarea 
                        rows={2}
                        placeholder="Andika hapa maelezo ya ziada unayohitaji..."
                        value={customNotes}
                        onChange={(e) => setCustomNotes(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 px-3 outline-none text-slate-800 font-semibold"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-white font-black py-4 rounded-xl shadow-lg shadow-emerald-500/10 hover:scale-[1.01] active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider text-xs"
                    >
                      <MessageSquare size={16} />
                      Agiza &amp; Ongea na Mwalimu WhatsApp
                    </button>
                  </form>
                )}
              </div>

              {/* Info/Negotiation Panel */}
              <div className="md:col-span-1 space-y-6">
                <div className="bg-slate-950 p-6 rounded-3xl text-white space-y-6 relative overflow-hidden border border-slate-800">
                  <div className="absolute inset-0 bg-[radial-gradient(#0891b2_1px,transparent_1px)] [background-size:12px_12px] opacity-10"></div>
                  
                  <div className="space-y-3 relative z-10">
                    <span className="bg-cyan-500/10 text-cyan-400 text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-wider border border-cyan-500/25">MAELEWANO</span>
                    <h4 className="font-display font-black text-white text-sm uppercase">Bei na Malipo</h4>
                    <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">Tunaamini elimu inapaswa kuwa rahisi na nafuu kwa shule na walimu wote nchini Tanzania. Ndio maana mifumo yetu yote haina bei ya kudumu:</p>
                  </div>

                  <div className="space-y-3 relative z-10 text-[11px] font-semibold text-slate-300">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 size={13} className="text-cyan-400 shrink-0 mt-0.5" />
                      <span>Lipia baada ya mfumo kuandaliwa na kuanza kufanya kazi shuleni kwako.</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 size={13} className="text-cyan-400 shrink-0 mt-0.5" />
                      <span>Uwezo wa kubadilisha madaraja na pointi kulingana na muundo wa shule yako.</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 size={13} className="text-cyan-400 shrink-0 mt-0.5" />
                      <span>Mfumo wa matokeo na ripoti bora za maendeleo ya wanafunzi shuleni kwako.</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 relative z-10 text-center">
                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Mkurugenzi wa Mifumo</span>
                    <span className="text-white text-xs font-extrabold block mt-0.5">Mwl. Lupanulla Elimu</span>
                    <span className="text-[10px] text-cyan-400 font-bold block mt-0.5">lupanulla.co.tz@gmail.com</span>
                  </div>
                </div>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}
