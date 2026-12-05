import { useEffect, useState, useRef } from 'react';
import { Search, BookOpen, Building2, GraduationCap, ArrowRight, ArrowUpRight, Newspaper, Download, FileIcon, X, Lock } from 'lucide-react';
import type { CatalogCategory } from './CatalogPage';

function useCountUp(target: number, duration = 1400, trigger = true) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!trigger || target === 0) return;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      setCount(Math.round(eased * target));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration, trigger]);
  return count;
}

function PdfIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <rect width="48" height="48" rx="8" fill="#DC2626" />
      <path d="M10 8h20l8 8v24a2 2 0 01-2 2H10a2 2 0 01-2-2V10a2 2 0 012-2z" fill="white" fillOpacity=".15"/>
      <path d="M30 8l8 8h-6a2 2 0 01-2-2V8z" fill="white" fillOpacity=".3"/>
      <text x="24" y="34" textAnchor="middle" fontFamily="system-ui,sans-serif" fontWeight="800" fontSize="13" fill="white" letterSpacing="0.5">PDF</text>
    </svg>
  );
}
import { supabase } from '../lib/supabase';
import { downloadPdf } from '../lib/download';
import { fetchMySubscription } from '../lib/subscription';
import { usePaperLock } from '../lib/use-paper-lock';
import type { Faculty, News, ExamPaper } from '../types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface HomePageProps {
  onNavigate: (page: string, data?: Record<string, unknown>) => void;
}

interface SiteContent {
  badge: string;
  hero_title: string;
  hero_accent: string;
  hero_subtitle: string;
  cta_title: string;
  cta_subtitle: string;
  announcement_title: string;
  announcement_message: string;
  announcement_enabled: boolean;
}

export default function HomePage({ onNavigate }: HomePageProps) {
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [recentPapers, setRecentPapers] = useState<ExamPaper[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [totalPapers, setTotalPapers] = useState(0);
   const [totalCourses, setTotalCourses] = useState(0);
  const [totalDepts, setTotalDepts] = useState(0);
  const [statsVisible, setStatsVisible] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [typedTitle, setTypedTitle] = useState('');
  const papersLocked = usePaperLock();
  const [typedAccent, setTypedAccent] = useState('');
  const [siteContent, setSiteContent] = useState<SiteContent>({
    badge: 'Developed by Yusuf Mzee',
    hero_title: 'Find Past Exam Papers',
    hero_accent: 'Easily & Quickly',
    hero_subtitle: 'Access thousands of past examination papers from all faculties and departments. Download and prepare for your exams with confidence.',
    cta_title: 'Ready to Ace Your Exams?',
    cta_subtitle: 'Browse through our extensive collection of past exam papers and start preparing today.',
    announcement_title: '',
    announcement_message: '',
    announcement_enabled: false,
  });
  const [isInstalled, setIsInstalled] = useState(false);
  const [showAnnouncement, setShowAnnouncement] = useState(false);
  const [showSubscriptionNotice, setShowSubscriptionNotice] = useState(false);
  const statsRef = useRef<HTMLDivElement>(null);

  const countFaculties = useCountUp(faculties.length, 1200, statsVisible);
  const countDepts = useCountUp(totalDepts, 1200, statsVisible);
    const countCourses = useCountUp(totalCourses, 1400, statsVisible);
  const countPapers = useCountUp(totalPapers, 1400, statsVisible);


  useEffect(() => {
    fetchData();
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    });
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const typeWords = async () => {
      setTypedTitle('');
      setTypedAccent('');
      for (let index = 0; index <= siteContent.hero_title.length; index += 1) {
        if (cancelled) return;
        setTypedTitle(siteContent.hero_title.slice(0, index));
        await new Promise((resolve) => window.setTimeout(resolve, 62));
      }
      await new Promise((resolve) => window.setTimeout(resolve, 180));
      for (let index = 0; index <= siteContent.hero_accent.length; index += 1) {
        if (cancelled) return;
        setTypedAccent(siteContent.hero_accent.slice(0, index));
        await new Promise((resolve) => window.setTimeout(resolve, 62));
      }
    };
    void typeWords();
    return () => { cancelled = true; };
  }, [siteContent.hero_title, siteContent.hero_accent]);

  useEffect(() => {
    if (!statsRef.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setStatsVisible(true); },
      { threshold: 0.3 }
    );
    obs.observe(statsRef.current);
    return () => obs.disconnect();
  }, [isLoading]);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') setInstallPrompt(null);
  };

  const showInstallButton = !!installPrompt && !isInstalled;

  async function fetchData() {
    setIsLoading(true);
    try {
      const [facultiesRes, papersRes, newsRes, papersCountRes,deptsCountRes, coursesCountRes, contentRes] = await Promise.all([
        supabase.from('faculties').select('*').order('name'),
        supabase
          .from('exam_papers')
          .select('*, course:courses(*, department:departments(*))')
          .order('uploaded_at', { ascending: false })
          .limit(6),
        supabase.from('news').select('*').order('created_at', { ascending: false }).limit(3),
       supabase.from('exam_papers').select('*', { count: 'exact', head: true }),
        supabase.from('departments').select('*', { count: 'exact', head: true }),
         supabase.from('courses').select('*', { count: 'exact', head: true }),
         supabase.from('site_content').select('badge, hero_title, hero_accent, hero_subtitle, cta_title, cta_subtitle, announcement_title, announcement_message, announcement_enabled').eq('content_key', 'home').maybeSingle(),
      ]);

      const subscription = await fetchMySubscription();
      const subscriptionActive = subscription?.status === 'approved' && subscription.access_until !== null && new Date(subscription.access_until) > new Date();
      setShowSubscriptionNotice(!subscriptionActive);

      if (facultiesRes.data) setFaculties(facultiesRes.data);
      if (papersRes.data) setRecentPapers(papersRes.data);
      if (newsRes.data) setNews(newsRes.data);
      if (papersCountRes.count !== null) setTotalPapers(papersCountRes.count);
      if (deptsCountRes.count !== null) setTotalDepts(deptsCountRes.count);
        if (coursesCountRes.count !== null) setTotalCourses(coursesCountRes.count);
        if (contentRes.data) {
          const content = contentRes.data as SiteContent;
          setSiteContent(content);
          setShowAnnouncement(content.announcement_enabled && Boolean(content.announcement_title.trim() || content.announcement_message.trim()));
        }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigate('search', { query: searchQuery });
    }
  };

  return (
    <div className="min-h-screen">
      {showAnnouncement && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="announcement-title">
          <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-blue-700 to-teal-500 p-6 text-white flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">SANGAWIDE update</p><h2 id="announcement-title" className="text-2xl font-bold mt-2">{siteContent.announcement_title}</h2></div><button onClick={() => setShowAnnouncement(false)} aria-label="Close announcement" className="p-2 rounded-full hover:bg-white/15"><X className="w-5 h-5" /></button></div>
            <div className="p-6"><p className="text-gray-700 leading-7 whitespace-pre-wrap">{siteContent.announcement_message}</p><button onClick={() => setShowAnnouncement(false)} className="mt-6 w-full rounded-xl bg-blue-600 py-3 text-white font-semibold hover:bg-blue-700">Continue to SANGAWIDE</button></div>
          </div>
        </div>
      )}
      {showSubscriptionNotice && (
        <section className="bg-amber-50 border-b border-amber-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-amber-900">SANGAWIDE subscription notice</p>
              <p className="text-sm text-amber-800 mt-1">From 1 January 2027, full paper access requires a 500 MWK semester subscription. Pay via Airtel Money 0986468588 or TNM Mpamba 0883113313 to YUSUF MZEE, then submit your proof from the dashboard.</p>
            </div>
            <button onClick={() => onNavigate('dashboard')} className="shrink-0 px-4 py-2 rounded-lg bg-amber-500 text-white text-sm font-bold hover:bg-amber-600 transition-colors">Open subscription</button>
          </div>
        </section>
      )}
      {/* Hero Section */}
      <section
        className="text-white relative"
        style={{
          backgroundImage: 'url(/mzuni.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center top',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-blue-900/80 via-blue-800/75 to-blue-900/90" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 rounded-full text-sm font-medium mb-6 backdrop-blur-sm">
              <GraduationCap className="w-4 h-4" />
              {siteContent.badge}
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-display font-bold mb-6 leading-tight">
              <span className="hero-word">{typedTitle}<span className="text-blue-200/70 animate-pulse">|</span></span><br />
              <span className="text-blue-200 hero-word hero-word-delay">{typedAccent}</span>
            </h1>
            <p className="text-lg md:text-xl text-blue-100 mb-8 max-w-2xl mx-auto animate-fade-in" style={{ animationDelay: '0.55s', opacity: 0 }}>
              {siteContent.hero_subtitle}
            </p>

            <form onSubmit={handleSearch} className="max-w-2xl mx-auto">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by course code, name, or paper title..."
                  className="w-full pl-12 pr-4 py-4 rounded-2xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-300 shadow-lg text-base"
                />
                <button
                  type="submit"
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700 transition-colors"
                >
                  Search
                </button>
              </div>
            </form>

            {showInstallButton && (
              <div className="mt-6 flex justify-center">
                <button
                  onClick={handleInstall}
                  className="inline-flex items-center gap-3 px-7 py-3.5 bg-white text-blue-700 rounded-2xl font-semibold shadow-lg hover:bg-blue-50 transition-all hover:scale-105 active:scale-95"
                >
                  <Download className="w-5 h-5" />
                  Download App
                  <span className="text-xs font-normal text-blue-500 bg-blue-100 px-2 py-0.5 rounded-full">Free</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Stats */}
        <div ref={statsRef} className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { icon: Building2, label: 'Faculties', value: countFaculties, category: 'faculties' as CatalogCategory },
              { icon: BookOpen, label: 'Departments', value: countDepts, category: 'departments' as CatalogCategory },
              { icon: FileIcon, label: 'Exam Papers', value: countPapers, category: 'papers' as CatalogCategory },
              { icon: GraduationCap, label: 'Courses', value: countCourses, category: 'courses' as CatalogCategory },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => onNavigate('catalog', { category: stat.category })}
                aria-label={`View all ${stat.label}`}
                className="group relative bg-white/10 backdrop-blur-sm rounded-xl p-4 text-center border border-white/20 hover:bg-white/20 hover:-translate-y-1 transition-all focus:outline-none focus:ring-2 focus:ring-white/70"
              >
                <span className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-blue-100 transition-colors group-hover:bg-white/25 group-hover:text-white" aria-hidden="true"><ArrowUpRight className="w-4 h-4" /></span>
                <stat.icon className="w-6 h-6 mx-auto mb-2 text-blue-200" />
                <div className="text-2xl font-bold tabular-nums">{stat.value.toLocaleString()}</div>
                <div className="text-sm text-blue-200">{stat.label}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Recent Papers */}
      {recentPapers.length > 0 && (
        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Recently Added</h2>
                <p className="text-gray-600 mt-1">Latest exam papers uploaded to the platform</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {recentPapers.map((paper, idx) => (
                <div
                  key={paper.id}
                  className="bg-white rounded-xl p-5 border border-gray-100 hover-lift"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 flex-shrink-0">
                      <PdfIcon className="w-12 h-12" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-gray-900 truncate">{paper.title}</h3>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {paper.course?.code} - Semester {paper.semester}, {paper.year}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded">
                          {paper.exam_type.replace('_', ' ')}
                        </span>
                        <span className="text-xs text-gray-400">
                          {new Date(paper.uploaded_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>
                  {papersLocked ? (
                    <button
                      onClick={() => onNavigate('dashboard')}
                      className="mt-4 w-full py-2 text-sm font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                      <Lock className="w-4 h-4" />
                      Subscribe to open
                    </button>
                  ) : (
                    <button
                      onClick={() => downloadPdf(paper.file_url, paper.file_name)}
                      className="mt-4 w-full py-2 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    >
                      Download
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* News Section */}
      {news.length > 0 && (
        <section className="py-16 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold text-gray-900">Latest News</h2>
                <p className="text-gray-600 mt-1">Updates and announcements for students</p>
              </div>
              <button
                onClick={() => onNavigate('news')}
                className="hidden md:flex items-center gap-2 text-blue-600 font-medium hover:text-blue-700"
              >
                View All
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {news.map((item, idx) => (
                <article
                  key={item.id}
                  className="bg-white rounded-xl overflow-hidden border border-gray-100 hover-lift"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
                      <Newspaper className="w-4 h-4" />
                      {new Date(item.created_at).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">{item.title}</h3>
                    <p className="text-sm text-gray-600 line-clamp-3">{item.content}</p>
                    <div className="mt-4 text-xs text-gray-500">By {item.author}</div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

    </div>
  );
}
