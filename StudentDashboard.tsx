import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Check, CheckCircle2, Eye, FileText, Loader2, Lock, MessageSquare, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { downloadPdf } from '../lib/download';
import { useStudentAuth } from '../lib/student-auth';
import PaperPreviewModal from '../components/PaperPreviewModal';
import SubscriptionCountdown from '../components/SubscriptionCountdown';
import SubscriptionSection from '../components/SubscriptionSection';
import { SUBSCRIPTION_DEADLINE, fetchMySubscription, type SubscriptionPayment } from '../lib/subscription';
import type { Course, ExamPaper } from '../types';

const LOCKED_AFTER = new Date(SUBSCRIPTION_DEADLINE);

interface StudentDashboardProps {
  onNavigate: (page: string) => void;
}

interface StudentCourseRow {
  id: string;
  course_id: string;
  course: Course;
}

interface StudentNotification {
  id: string;
  recipient_email: string;
  subject: string;
  body: string;
  created_at: string;
}

interface StudentReport {
  id: string;
  report_type: 'course' | 'department';
  item_name: string;
  details: string;
  status: string;
  admin_response: string | null;
  created_at: string;
  resolved_at: string | null;
}

export default function StudentDashboard({ onNavigate }: StudentDashboardProps) {
  const { user } = useStudentAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [reports, setReports] = useState<StudentReport[]>([]);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [showCoursePicker, setShowCoursePicker] = useState(false);
  const [pendingCourseIds, setPendingCourseIds] = useState<Set<string>>(new Set());
  const [previewPaper, setPreviewPaper] = useState<ExamPaper | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingCourses, setSavingCourses] = useState(false);
  const [error, setError] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [paperSearch, setPaperSearch] = useState('');
  const [subscription, setSubscription] = useState<SubscriptionPayment | null>(null);

  function scrollToSubscription() {
    document.getElementById('subscription-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  useEffect(() => {
    if (!user) return;
    void fetchDashboard();
  }, [user]);

  useEffect(() => {
    void fetchMySubscription().then(setSubscription);
  }, []);

  useEffect(() => {
    if (!selectedCourseId || !registeredIds.has(selectedCourseId) || new Date() >= LOCKED_AFTER) return;
    void refreshPapersForCourse(selectedCourseId);
  }, [selectedCourseId, registeredIds]);

  async function refreshPapersForCourse(courseId: string) {
    const { data, error: papersError } = await supabase
      .from('exam_papers')
      .select('*, course:courses(*, department:departments(*))')
      .eq('course_id', courseId)
      .order('uploaded_at', { ascending: false });

    if (papersError) {
      setError('We could not load the papers for this course. Please try again.');
      return;
    }

    const freshPapers = (data || []) as ExamPaper[];
    setPapers((previous) => [
      ...previous.filter((paper) => paper.course_id !== courseId),
      ...freshPapers,
    ]);
  }

  async function fetchDashboard() {
    if (!user) return;
    setLoading(true);
    setError('');
    const [coursesRes, registrationsRes, papersRes, reportsRes, notificationsRes] = await Promise.all([
      supabase.from('courses').select('*, department:departments(*)').order('code'),
      supabase.from('student_courses').select('id, course_id, course:courses(*)').eq('user_id', user.id),
      supabase.from('exam_papers').select('*, course:courses(*, department:departments(*))').order('uploaded_at', { ascending: false }),
      supabase.from('catalog_reports').select('id, report_type, item_name, details, status, admin_response, created_at, resolved_at').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('simulated_email_notifications').select('id, recipient_email, subject, body, created_at').order('created_at', { ascending: false }),
    ]);

    if (coursesRes.error || registrationsRes.error || reportsRes.error || notificationsRes.error) {
      setError('We could not load your dashboard. Please try again.');
    } else {
      setCourses((coursesRes.data || []) as Course[]);
      const rows = (registrationsRes.data || []) as unknown as StudentCourseRow[];
      setRegisteredIds(new Set(rows.map((row) => row.course_id)));
      setPapers((papersRes.data || []) as ExamPaper[]);
      setReports((reportsRes.data || []) as StudentReport[]);
      setNotifications((notificationsRes.data || []) as StudentNotification[]);
      if (!selectedCourseId && rows[0]) setSelectedCourseId(rows[0].course_id);
    }
    setLoading(false);
  }

  const normalizedCourseSearch = courseSearch.trim().toLowerCase();
  const availableCourses = useMemo(
    () => courses.filter((course) => !registeredIds.has(course.id) && (!normalizedCourseSearch || `${course.code} ${course.name}`.toLowerCase().includes(normalizedCourseSearch))),
    [courses, registeredIds, normalizedCourseSearch]
  );

  const registeredCourses = useMemo(
    () => courses.filter((course) => registeredIds.has(course.id) && (!normalizedCourseSearch || `${course.code} ${course.name}`.toLowerCase().includes(normalizedCourseSearch))),
    [courses, registeredIds, normalizedCourseSearch]
  );

  const selectedCourse = courses.find((course) => course.id === selectedCourseId && registeredIds.has(course.id)) || courses.find((course) => registeredIds.has(course.id));
  const normalizedPaperSearch = paperSearch.trim().toLowerCase();
  const papersLocked = new Date() >= LOCKED_AFTER && !(subscription?.status === 'approved' && subscription.access_until && new Date(subscription.access_until) > new Date());
  const selectedPapers = papers.filter((paper) => selectedCourse?.id === paper.course_id && (!normalizedPaperSearch || `${paper.title} ${paper.file_name} ${paper.year} ${paper.course?.code || ''}`.toLowerCase().includes(normalizedPaperSearch)));

  function togglePendingCourse(courseId: string) {
    setPendingCourseIds((previous) => {
      const next = new Set(previous);
      if (next.has(courseId)) next.delete(courseId);
      else next.add(courseId);
      return next;
    });
  }

  async function addSelectedCourses() {
    if (!user || pendingCourseIds.size === 0) return;
    const courseIds = [...pendingCourseIds];
    setSavingCourses(true);
    const { error: insertError } = await supabase.from('student_courses').insert(courseIds.map((course_id) => ({ course_id })));
    if (insertError) {
      setError('We could not add those courses. Please try again.');
    } else {
      setRegisteredIds((previous) => new Set([...previous, ...courseIds]));
      setSelectedCourseId(courseIds[0]);
      setPendingCourseIds(new Set());
      await refreshPapersForCourse(courseIds[0]);
      setShowCoursePicker(false);
    }
    setSavingCourses(false);
  }

  async function removeCourse(courseId: string) {
    if (!user) return;
    const { error: deleteError } = await supabase.from('student_courses').delete().eq('user_id', user.id).eq('course_id', courseId);
    if (deleteError) {
      setError('We could not remove that course. Please try again.');
      return;
    }
    setRegisteredIds((previous) => {
      const next = new Set(previous);
      next.delete(courseId);
      return next;
    });
    if (selectedCourseId === courseId) setSelectedCourseId('');
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <p className="text-blue-200 text-sm font-semibold uppercase tracking-wider">Student dashboard</p>
          <h1 className="text-3xl md:text-4xl font-bold mt-2">Your study space</h1>
          <p className="text-blue-100 mt-3 max-w-2xl">Manage this semester&apos;s courses, find their past papers, and follow up on reports you have submitted.</p><button onClick={() => onNavigate('faculties')} className="mt-5 px-4 py-2.5 rounded-xl bg-white/15 border border-white/20 text-white text-sm font-semibold hover:bg-white/25 transition-colors">Browse all platform resources</button>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {error && <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">{error}</div>}
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>
        ) : (
          <>
            {papersLocked ? (
              <section className="rounded-2xl border border-amber-300 bg-amber-50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-amber-900">Papers are locked</p>
                    <p className="text-sm text-amber-800 mt-1">Your semester subscription is not active. Viewing and downloading papers is disabled until you subscribe.</p>
                  </div>
                </div>
                <button onClick={scrollToSubscription} className="shrink-0 px-5 py-2.5 rounded-xl bg-amber-500 text-white text-sm font-bold hover:bg-amber-600 transition-colors">Subscribe now</button>
              </section>
            ) : (
              <SubscriptionCountdown onSubscribe={scrollToSubscription} />
            )}

            <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6">
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="p-6 border-b border-gray-100 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-blue-600 uppercase tracking-wider">My courses</p>
                    <h2 className="text-2xl font-bold text-gray-900 mt-1">Courses for this semester</h2>
                  </div>
                  <button onClick={() => { setShowCoursePicker((open) => !open); setPendingCourseIds(new Set()); }} className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center gap-2">
                    <Plus className="w-4 h-4" /> Add course
                  </button>
                </div>
                <div className="px-5 pt-5"><div className="relative"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input value={courseSearch} onChange={(event) => setCourseSearch(event.target.value)} placeholder="Search your courses or courses to add…" className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div></div>
                {showCoursePicker && (
                  <div className="p-5 bg-blue-50 border-b border-blue-100">
                    <p className="text-sm font-semibold text-blue-900 mb-3">Choose one or more courses to add</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-64 overflow-y-auto">
                      {availableCourses.map((course) => {
                        const isPending = pendingCourseIds.has(course.id);
                        return (
                          <button key={course.id} onClick={() => togglePendingCourse(course.id)} aria-pressed={isPending} className={`text-left p-3 rounded-xl bg-white border flex items-start gap-3 transition-colors ${isPending ? 'border-blue-600 ring-2 ring-blue-200' : 'border-blue-100 hover:border-blue-400'}`}>
                            <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${isPending ? 'border-blue-600 bg-blue-600 text-white' : 'border-gray-300 text-transparent'}`}><Check className="w-3.5 h-3.5" /></span>
                            <span className="min-w-0">
                              <span className="block font-semibold text-gray-900">{course.code}</span>
                              <span className="block text-sm text-gray-600 truncate">{course.name}</span>
                              <span className="block text-xs text-gray-400 mt-1">Semester {course.semester} · Level {course.level}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {availableCourses.length === 0 && <p className="text-sm text-blue-700">All available courses are already selected.</p>}
                    <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm text-blue-800">{pendingCourseIds.size} selected</p>
                      <button onClick={() => void addSelectedCourses()} disabled={pendingCourseIds.size === 0 || savingCourses} className="px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                        {savingCourses ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                        {savingCourses ? 'Adding…' : pendingCourseIds.size === 0 ? 'Add selected courses' : `Add ${pendingCourseIds.size} course${pendingCourseIds.size === 1 ? '' : 's'}`}
                      </button>
                    </div>
                  </div>
                )}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
                  {registeredCourses.map((course) => (
                    <div key={course.id} className={`rounded-xl border p-4 transition-colors ${selectedCourse?.id === course.id ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'}`}>
                      <button onClick={() => setSelectedCourseId(course.id)} aria-pressed={selectedCourse?.id === course.id} className="group w-full text-left">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-sm font-bold text-blue-700">{course.code}</span>
                          <ArrowRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 transition-colors" />
                        </div>
                        <h3 className="font-semibold text-gray-900 mt-1">{course.name}</h3>
                        <p className="text-xs text-gray-500 mt-2">Semester {course.semester} · Level {course.level}</p>
                      </button>
                      <button onClick={() => void removeCourse(course.id)} className="mt-3 text-xs text-red-600 hover:text-red-700 flex items-center gap-1"><Trash2 className="w-3.5 h-3.5" /> Remove</button>
                    </div>
                  ))}
                  {registeredCourses.length === 0 && <div className="md:col-span-2 text-center py-10 text-gray-500"><BookOpen className="w-8 h-8 mx-auto mb-2 text-gray-300" /><p>You have not selected any courses yet.</p><p className="text-sm mt-1">Use Add course to build your semester list.</p></div>}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 p-6 h-fit">
                <p className="text-sm font-semibold text-blue-600 uppercase tracking-wider">Selected course</p>
                <h2 className="text-xl font-bold text-gray-900 mt-1">{selectedCourse ? selectedCourse.code : 'No course selected'}</h2>
                <p className="text-sm text-gray-600 mt-1">{selectedCourse?.name || 'Add a course to see its papers.'}</p>
                <div className="mt-5 pt-5 border-t border-gray-100">
                  <div className="text-3xl font-bold text-gray-900">{selectedPapers.length}</div>
                  <p className="text-sm text-gray-500">papers for this course</p>
                </div>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4"><div className="flex items-center gap-3"><FileText className="w-5 h-5 text-blue-600" /><div><h2 className="text-xl font-bold text-gray-900">Papers for {selectedCourse?.code || 'selected course'}</h2><p className="text-sm text-gray-500 mt-1">Click a course above to view every paper under it.</p></div></div><div className="relative w-full md:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input value={paperSearch} onChange={(event) => setPaperSearch(event.target.value)} placeholder="Search papers…" className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" /></div></div>
              {papersLocked && (
                <div className="px-5 pt-5"><div className="p-4 rounded-xl border border-amber-200 bg-amber-50 flex items-center gap-3"><Lock className="w-4 h-4 text-amber-600" /><p className="text-sm text-amber-800">Subscribe below to unlock preview and download for these papers.</p></div></div>
              )}
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {selectedPapers.map((paper) => <article key={paper.id} className="border border-gray-200 rounded-xl p-4 hover:border-blue-300 transition-colors"><h3 className="font-semibold text-gray-900 line-clamp-2">{paper.title}</h3><p className="text-sm text-blue-700 mt-2 font-medium">{paper.course?.code}</p><p className="text-sm text-gray-500 mt-1">{paper.exam_type.replace('_', ' ')} · {paper.year}</p><div className="mt-4 grid grid-cols-2 gap-2">{papersLocked ? <button onClick={scrollToSubscription} className="col-span-2 flex items-center justify-center gap-2 py-2 rounded-lg bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 transition-colors"><Lock className="w-4 h-4" /> Subscribe to open</button> : <><button onClick={() => setPreviewPaper(paper)} className="flex items-center justify-center gap-2 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"><Eye className="w-4 h-4" /> Preview</button><button onClick={() => void downloadPdf(paper.file_url, paper.file_name)} className="py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 transition-colors">Download</button></>}</div></article>)}
                {registeredCourses.length > 0 && selectedPapers.length === 0 && <p className="md:col-span-3 text-center py-10 text-gray-500">{paperSearch ? 'No papers match your search.' : 'No papers have been added for your selected courses yet.'}</p>}
                {registeredCourses.length === 0 && <p className="md:col-span-3 text-center py-10 text-gray-500">Select a course above to view its papers.</p>}
              </div>
            </section>

            <div id="subscription-section" className="scroll-mt-20">
              <SubscriptionSection subscription={subscription} onRefresh={setSubscription} />
            </div>

            <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex items-center gap-3"><MessageSquare className="w-5 h-5 text-blue-600" /><div><h2 className="text-xl font-bold text-gray-900">Notifications</h2><p className="text-sm text-gray-500 mt-1">These portal messages show what would be sent to your email.</p></div></div>
              <div className="divide-y divide-gray-100">{notifications.map((notification) => <div key={notification.id} className="p-5"><p className="text-xs text-gray-400">To: {notification.recipient_email} · {new Date(notification.created_at).toLocaleString()}</p><h3 className="font-semibold text-gray-900 mt-1">{notification.subject}</h3><p className="text-sm text-gray-600 mt-2">{notification.body}</p></div>)}{notifications.length === 0 && <p className="p-8 text-center text-gray-500">No notifications yet.</p>}</div>
            </section>

            <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="p-6 border-b border-gray-100 flex items-center gap-3"><MessageSquare className="w-5 h-5 text-blue-600" /><div><h2 className="text-xl font-bold text-gray-900">My reports</h2><p className="text-sm text-gray-500 mt-1">See when the admin has reviewed your report.</p></div></div>
              <div className="divide-y divide-gray-100">
                {reports.map((report) => <div key={report.id} className="p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><span className="font-semibold text-gray-900">{report.item_name}</span><span className={`px-2 py-1 rounded-full text-xs font-semibold ${report.status === 'resolved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{report.status === 'resolved' ? 'Action taken' : 'Pending review'}</span></div><span className="text-xs text-gray-400">{new Date(report.created_at).toLocaleDateString()}</span></div><p className="text-sm text-gray-600 mt-2">{report.details}</p>{report.admin_response && <div className="mt-3 p-3 rounded-lg bg-green-50 border border-green-100 text-sm text-green-800"><div className="flex items-center gap-2 font-semibold"><CheckCircle2 className="w-4 h-4" /> Admin response</div><p className="mt-1">{report.admin_response}</p></div>}</div>)}
                {reports.length === 0 && <p className="p-8 text-center text-gray-500">You have not submitted any reports yet. <button onClick={() => onNavigate('news')} className="text-blue-600 font-semibold hover:underline">Report an issue</button></p>}
              </div>
            </section>
          </>
        )}
      </main>

      {previewPaper && <PaperPreviewModal paper={previewPaper} onClose={() => setPreviewPaper(null)} />}
    </div>
  );
}
