import { useEffect, useState, useRef } from 'react';
import {
  Upload,
  ArrowUpRight,
  FileText,
  Building2,
  BookOpen,
  Newspaper,
  Trash2,
  Plus,
  Loader2,
  Check,
  X,
  Pencil,
  AlertCircle,
  GraduationCap,
  Settings,
  ChevronDown,
  FileWarning,
  Download,
  Save,
  CheckCircle2,
  Users,
  CreditCard,
  XCircle,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import {
  isAdminLoggedIn,
  getAdminSession,
  updateAdminSession,
  updateAdminDepartment,
  registerAdminCourse,
  unregisterAdminCourse,
  updateHomeAnnouncement,
  getAdminStudents,
} from '../lib/auth';
import { getAdminSubscriptions, reviewSubscription, type AdminSubscription } from '../lib/subscription';
import { removeAdminUser } from '../lib/auth';
import WhatsAppIcon from '../components/WhatsAppIcon';
import type { AdminStudent } from '../lib/auth';
import type { Faculty, Department, Course, ExamPaper, News, ExamType } from '../types';
import { EXAM_TYPE_LABELS } from '../types';
import SearchableSelect from '../components/SearchableSelect';

interface CatalogReport {
  id: string;
  user_id: string;
  reporter_name: string;
  reporter_contact: string;
  report_type: 'course' | 'department';
  faculty_name: string;
  item_name: string;
  details: string;
  status: string;
  admin_response: string | null;
  resolved_at: string | null;
  created_at: string;
}

interface SiteContent {
  content_key: string;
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

interface AdminPageProps {
  onNavigate: (page: string) => void;
}

interface PendingFile {
  key: string;
  file: File;
  title: string;
  year: number;
  exam_type: ExamType;
  status: 'pending' | 'uploading' | 'done' | 'error';
  errorMsg?: string;
}

type AdminTab = 'papers' | 'courses' | 'students' | 'subscriptions' | 'faculties' | 'departments' | 'all_courses' | 'news' | 'home_content' | 'reports';

export default function AdminPage({ onNavigate }: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('papers');
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [examPapers, setExamPapers] = useState<ExamPaper[]>([]);
  const [news, setNews] = useState<News[]>([]);
  const [reports, setReports] = useState<CatalogReport[]>([]);
  const [siteContent, setSiteContent] = useState<SiteContent | null>(null);
  const [adminCourseIds, setAdminCourseIds] = useState<Set<string>>(new Set());
  const [adminCourseRows, setAdminCourseRows] = useState<{ id: string; course_id: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Paper upload form
  const [selectedFaculty, setSelectedFaculty] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedCourse, setSelectedCourse] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Faculty form
  const [newFacultyName, setNewFacultyName] = useState('');
  const [newFacultyDesc, setNewFacultyDesc] = useState('');
  const [editingFaculty, setEditingFaculty] = useState<Faculty | null>(null);
  const [editFacultyName, setEditFacultyName] = useState('');
  const [editFacultyDesc, setEditFacultyDesc] = useState('');

  // Department form
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptFaculty, setNewDeptFaculty] = useState('');
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const [editDeptName, setEditDeptName] = useState('');
  const [editDeptCode, setEditDeptCode] = useState('');
  const [editDeptFaculty, setEditDeptFaculty] = useState('');

  // Course form (super-admin)
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseDept, setNewCourseDept] = useState('');
  const [newCourseSemester, setNewCourseSemester] = useState<1 | 2>(1);
  const [newCourseLevel, setNewCourseLevel] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editCourseName, setEditCourseName] = useState('');
  const [editCourseCode, setEditCourseCode] = useState('');
  const [editCourseDept, setEditCourseDept] = useState('');
  const [editCourseSemester, setEditCourseSemester] = useState<1 | 2>(1);
  const [editCourseLevel, setEditCourseLevel] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Course registration form (regular admin)
  const [regDept, setRegDept] = useState('');
  const [regSearchCourse, setRegSearchCourse] = useState('');

  // Department change modal
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [newDeptForChange, setNewDeptForChange] = useState('');
  const [deptChangeLoading, setDeptChangeLoading] = useState(false);
  const [deptChangeError, setDeptChangeError] = useState('');

  // News form
  const [newsTitle, setNewsTitle] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [reportResponses, setReportResponses] = useState<Record<string, string>>({});
  const [studentCount, setStudentCount] = useState(0);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState('');
  const [studentsLoaded, setStudentsLoaded] = useState(false);
  const [subscriptions, setSubscriptions] = useState<AdminSubscription[]>([]);
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(false);
  const [subscriptionsLoaded, setSubscriptionsLoaded] = useState(false);
  const [subscriptionsError, setSubscriptionsError] = useState('');
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState('');
  const [removingUserId, setRemovingUserId] = useState('');

  const [admin, setAdmin] = useState(getAdminSession());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isAdminLoggedIn()) {
      onNavigate('login');
      return;
    }
    fetchData();
    if (getAdminSession()?.is_superadmin) void loadSubscriptions();
  }, [onNavigate]);

  async function fetchData() {
    setIsLoading(true);
    try {
      const [facultiesRes, departmentsRes, coursesRes, papersRes, newsRes, adminCoursesRes, reportsRes, contentRes, studentCountRes] = await Promise.all([
        supabase.from('faculties').select('*').order('name'),
        supabase.from('departments').select('*, faculty:faculties(*)').order('name'),
        supabase.from('courses').select('*, department:departments(*)').order('code'),
        supabase
          .from('exam_papers')
          .select('*, course:courses(*, department:departments(*))')
          .order('uploaded_at', { ascending: false }),
        supabase.from('news').select('*').order('created_at', { ascending: false }),
        supabase.from('admin_courses').select('id, course_id').eq('admin_id', admin?.id || ''),
        supabase.from('catalog_reports').select('*').order('created_at', { ascending: false }),
        supabase.from('site_content').select('*').eq('content_key', 'home').maybeSingle(),
        supabase.rpc('count_student_accounts'),
      ]);

      if (typeof studentCountRes.data === 'number') setStudentCount(studentCountRes.data);

      if (facultiesRes.data) setFaculties(facultiesRes.data);
      if (departmentsRes.data) setDepartments(departmentsRes.data);
      if (coursesRes.data) setCourses(coursesRes.data);
      if (papersRes.data) setExamPapers(papersRes.data);
      if (newsRes.data) setNews(newsRes.data);
      if (reportsRes.data) setReports(reportsRes.data as CatalogReport[]);
      if (contentRes.data) setSiteContent(contentRes.data as SiteContent);
      if (adminCoursesRes.data) {
        setAdminCourseRows(adminCoursesRes.data as { id: string; course_id: string }[]);
        setAdminCourseIds(new Set(adminCoursesRes.data.map((r: { course_id: string }) => r.course_id)));
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setIsLoading(false);
    }
  }

  // ── Multi-file paper upload ─────────────────────────────────────────────

  const currentYear = new Date().getFullYear();

  const handleFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const newItems: PendingFile[] = files.map((file) => ({
      key: `${Date.now()}_${Math.random()}`,
      file,
      title: file.name.replace(/\.[^.]+$/, '').replace(/[_\-]+/g, ' ').trim(),
      year: currentYear,
      exam_type: 'end_of_semester' as ExamType,
      status: 'pending',
    }));
    setPendingFiles((prev) => [...prev, ...newItems]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const updatePendingField = <K extends keyof PendingFile>(key: string, field: K, value: PendingFile[K]) => {
    setPendingFiles((prev) => prev.map((p) => (p.key === key ? { ...p, [field]: value } : p)));
  };

  const removePending = (key: string) => {
    setPendingFiles((prev) => prev.filter((p) => p.key !== key));
  };

  const handleUploadAll = async () => {
    if (!selectedCourse) {
      alert('Please select a course before uploading.');
      return;
    }
    const toUpload = pendingFiles.filter((p) => p.status !== 'done');
    if (!toUpload.length) return;

    setIsUploading(true);
    const courseSemester = courses.find((c) => c.id === selectedCourse)?.semester ?? 1;

    for (const pending of toUpload) {
      setPendingFiles((prev) =>
        prev.map((p) => (p.key === pending.key ? { ...p, status: 'uploading' } : p))
      );
      try {
        const ext = pending.file.name.split('.').pop();
        const filePath = `exam_papers/${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;

        const { error: storageErr } = await supabase.storage
          .from('exam-papers')
          .upload(filePath, pending.file);
        if (storageErr) throw storageErr;

        const { data: urlData } = supabase.storage.from('exam-papers').getPublicUrl(filePath);

        const { error: dbErr } = await supabase.from('exam_papers').insert({
          course_id: selectedCourse,
          title: pending.title.trim() || pending.file.name,
          semester: courseSemester,
          year: pending.year,
          exam_type: pending.exam_type,
          file_url: urlData.publicUrl,
          file_name: pending.file.name,
          uploaded_by: admin?.id,
        });
        if (dbErr) throw dbErr;

        setPendingFiles((prev) =>
          prev.map((p) => (p.key === pending.key ? { ...p, status: 'done' } : p))
        );
      } catch (err) {
        console.error('Upload error:', err);
        setPendingFiles((prev) =>
          prev.map((p) =>
            p.key === pending.key ? { ...p, status: 'error', errorMsg: 'Upload failed' } : p
          )
        );
      }
    }

    setIsUploading(false);
    setTimeout(() => {
      setPendingFiles((prev) => prev.filter((p) => p.status !== 'done'));
      fetchData();
    }, 1500);
  };

  // ── Faculty handlers ────────────────────────────────────────────────────

  const handleAddFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFacultyName.trim()) { alert('Please enter a faculty name.'); return; }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('faculties').insert({
        name: newFacultyName.trim(),
        description: newFacultyDesc.trim() || null,
      });
      if (error) throw error;
      setNewFacultyName('');
      setNewFacultyDesc('');
      fetchData();
    } catch { alert('Failed to add faculty.'); } finally { setIsSubmitting(false); }
  };

  const handleEditFaculty = async (faculty: Faculty) => {
    if (!editFacultyName.trim()) { alert('Please enter a faculty name.'); return; }
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('faculties')
        .update({ name: editFacultyName.trim(), description: editFacultyDesc.trim() || null })
        .eq('id', faculty.id);
      if (error) throw error;
      setEditingFaculty(null);
      fetchData();
    } catch { alert('Failed to update faculty.'); } finally { setIsSubmitting(false); }
  };

  const handleDeleteFaculty = async (id: string) => {
    if (!confirm('Delete this faculty? All departments and courses will also be deleted.')) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('faculties').delete().eq('id', id);
      if (error) throw error;
      fetchData();
    } catch { alert('Failed to delete faculty.'); } finally { setIsSubmitting(false); }
  };

  // ── Department handlers ─────────────────────────────────────────────────

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptName.trim() || !newDeptFaculty) { alert('Please fill in all required fields.'); return; }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('departments').insert({
        name: newDeptName.trim(),
        code: newDeptCode.trim() || null,
        faculty_id: newDeptFaculty,
      });
      if (error) throw error;
      setNewDeptName(''); setNewDeptCode(''); setNewDeptFaculty('');
      fetchData();
    } catch { alert('Failed to add department.'); } finally { setIsSubmitting(false); }
  };

  const handleEditDepartment = async (dept: Department) => {
    if (!editDeptName.trim() || !editDeptFaculty) { alert('Please fill in all required fields.'); return; }
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('departments')
        .update({ name: editDeptName.trim(), code: editDeptCode.trim() || null, faculty_id: editDeptFaculty })
        .eq('id', dept.id);
      if (error) throw error;
      setEditingDepartment(null);
      fetchData();
    } catch { alert('Failed to update department.'); } finally { setIsSubmitting(false); }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (!confirm('Delete this department? All courses will also be deleted.')) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('departments').delete().eq('id', id);
      if (error) throw error;
      fetchData();
    } catch { alert('Failed to delete department.'); } finally { setIsSubmitting(false); }
  };

  // ── Course handlers (super-admin) ────────────────────────────────────────

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim() || !newCourseCode.trim() || !newCourseDept) {
      alert('Please fill in all required fields.'); return;
    }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('courses').insert({
        name: newCourseName.trim(),
        code: newCourseCode.trim(),
        department_id: newCourseDept,
        semester: newCourseSemester,
        level: newCourseLevel,
      });
      if (error) throw error;
      setNewCourseName(''); setNewCourseCode(''); setNewCourseDept('');
      fetchData();
    } catch { alert('Failed to add course.'); } finally { setIsSubmitting(false); }
  };

  const handleEditCourse = async (course: Course) => {
    if (!editCourseName.trim() || !editCourseCode.trim() || !editCourseDept) {
      alert('Please fill in all required fields.'); return;
    }
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('courses')
        .update({
          name: editCourseName.trim(),
          code: editCourseCode.trim(),
          department_id: editCourseDept,
          semester: editCourseSemester,
          level: editCourseLevel,
        })
        .eq('id', course.id);
      if (error) throw error;
      setEditingCourse(null);
      fetchData();
    } catch { alert('Failed to update course.'); } finally { setIsSubmitting(false); }
  };

  const handleDeleteCourse = async (id: string) => {
    if (!confirm('Delete this course? All exam papers for it will also be deleted.')) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('courses').delete().eq('id', id);
      if (error) throw error;
      fetchData();
    } catch { alert('Failed to delete course.'); } finally { setIsSubmitting(false); }
  };

  // ── Course registration handlers (regular admin) ──────────────────────────

  const handleRegisterCourse = async (course: Course) => {
    if (!admin) return;
    setIsSubmitting(true);
    try {
      const result = await registerAdminCourse(admin.id, course.id, course.semester as 1 | 2);
      if (!result.success) { alert(result.error); return; }
      fetchData();
    } catch { alert('Failed to register course.'); } finally { setIsSubmitting(false); }
  };

  const handleUnregisterCourse = async (courseId: string) => {
    if (!admin) return;
    setIsSubmitting(true);
    try {
      const result = await unregisterAdminCourse(admin.id, courseId);
      if (!result.success) { alert(result.error); return; }
      fetchData();
    } catch { alert('Failed to unregister course.'); } finally { setIsSubmitting(false); }
  };

  // ── Department change handler ────────────────────────────────────────────

  const handleDeptChange = async () => {
    if (!admin || !newDeptForChange) { setDeptChangeError('Please select a department.'); return; }
    setDeptChangeLoading(true);
    setDeptChangeError('');
    try {
      const result = await updateAdminDepartment(admin.id, newDeptForChange);
      if (!result.success) { setDeptChangeError(result.error || 'Failed to update department.'); return; }
      const updated = updateAdminSession({ department_id: newDeptForChange });
      setAdmin(updated);
      setShowDeptModal(false);
      setNewDeptForChange('');
      fetchData();
    } catch { setDeptChangeError('An unexpected error occurred.'); } finally { setDeptChangeLoading(false); }
  };

  // ── News handlers ───────────────────────────────────────────────────────

  const handleAddNews = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsTitle.trim() || !newsContent.trim()) { alert('Please fill in all required fields.'); return; }
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('news').insert({
        title: newsTitle.trim(),
        content: newsContent.trim(),
        author: admin?.name || 'Administrator',
      });
      if (error) throw error;
      setNewsTitle(''); setNewsContent('');
      fetchData();
    } catch { alert('Failed to post news.'); } finally { setIsSubmitting(false); }
  };

  const handleDeletePaper = async (id: string) => {
    if (!confirm('Delete this exam paper?')) return;
    try {
      const { error } = await supabase.from('exam_papers').delete().eq('id', id);
      if (error) throw error;
      fetchData();
    } catch { alert('Failed to delete paper.'); }
  };

  const handleDeleteNews = async (id: string) => {
    if (!confirm('Delete this news item?')) return;
    try {
      const { error } = await supabase.from('news').delete().eq('id', id);
      if (error) throw error;
      fetchData();
    } catch { alert('Failed to delete news.'); }
  };

  const isSuperAdmin = admin?.is_superadmin ?? false;

  const loadStudents = async () => {
    setStudentsLoading(true);
    setStudentsError('');
    const result = await getAdminStudents();
    if (!result.success || !result.students) {
      setStudentsError(result.error || 'Student records could not be loaded.');
    } else {
      setStudents(result.students);
    }
    setStudentsLoaded(true);
    setStudentsLoading(false);
  };

  const loadSubscriptions = async () => {
    setSubscriptionsLoading(true);
    setSubscriptionsError('');
    const result = await getAdminSubscriptions();
    if (!result.success || !result.submissions) {
      setSubscriptionsError(result.error || 'Subscriptions could not be loaded.');
    } else {
      setSubscriptions(result.submissions);
    }
    setSubscriptionsLoaded(true);
    setSubscriptionsLoading(false);
  };

  const handleReviewSubscription = async (submissionId: string, action: 'approve' | 'reject') => {
    const reason = (rejectionReasons[submissionId] || '').trim();
    if (action === 'reject' && reason.length < 5) {
      alert('Please write a clear rejection reason (at least 5 characters) so the student can fix the proof.');
      return;
    }
    setReviewingId(submissionId);
    const result = await reviewSubscription(submissionId, action, action === 'reject' ? reason : undefined);
    if (!result.success) {
      alert(result.error || 'The review could not be saved.');
    } else {
      setSubscriptions((previous) => previous.map((item) =>
        item.id === submissionId
          ? {
              ...item,
              status: action === 'approve' ? 'approved' : 'rejected',
              rejection_reason: action === 'reject' ? reason : null,
              reviewed_at: new Date().toISOString(),
              access_until: action === 'approve' ? new Date(Date.now() + 5 * 30 * 24 * 60 * 60 * 1000).toISOString() : null,
            }
          : item
      ));
    }
    setReviewingId('');
  };

  const handleRemoveStudent = async (student: AdminStudent) => {
    const label = student.full_name || student.email || 'this student';
    if (!confirm(`Permanently remove ${label}? Their profile, registered courses, payment records and uploads are deleted. This cannot be undone.`)) return;
    if (!confirm('Final confirmation: remove this student account?')) return;
    setRemovingUserId(student.user_id);
    const result = await removeAdminUser(student.user_id);
    if (!result.success) {
      alert(result.error || 'The student account could not be removed.');
    } else {
      setStudents((previous) => previous.filter((item) => item.user_id !== student.user_id));
      setStudentCount((current) => Math.max(0, current - 1));
      alert(`${label} has been removed.`);
    }
    setRemovingUserId('');
  };

  const handleOpenAdminTab = (tab: AdminTab) => {
    setActiveTab(tab);
    if (tab === 'students' && !studentsLoaded) void loadStudents();
    if (tab === 'subscriptions' && !subscriptionsLoaded) void loadSubscriptions();
    window.setTimeout(() => document.getElementById('admin-detail-view')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };

  const handleSaveSiteContent = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!siteContent) return;
    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('site_content').update({
        badge: siteContent.badge.trim(),
        hero_title: siteContent.hero_title.trim(),
        hero_accent: siteContent.hero_accent.trim(),
        hero_subtitle: siteContent.hero_subtitle.trim(),
        cta_title: siteContent.cta_title.trim(),
        cta_subtitle: siteContent.cta_subtitle.trim(),
        updated_at: new Date().toISOString(),
      }).eq('content_key', 'home');
      if (error) throw error;
      alert('Home page wording saved.');
    } catch {
      alert('Failed to save home page wording.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveAnnouncement = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!siteContent) return;
    setIsSubmitting(true);
    const result = await updateHomeAnnouncement({
      title: siteContent.announcement_title,
      message: siteContent.announcement_message,
      enabled: siteContent.announcement_enabled,
    });
    if (result.success) alert('Announcement published.');
    else alert(result.error || 'Failed to publish announcement. Please sign in again.');
    setIsSubmitting(false);
  };

  const handleResolveReport = async (report: CatalogReport) => {
    const response = (reportResponses[report.id] ?? report.admin_response ?? '').trim();
    if (!response) {
      alert('Please write a response before marking this report as actioned.');
      return;
    }
    const resolvedAt = new Date().toISOString();
    const { data, error } = await supabase.from('catalog_reports').update({ status: 'resolved', admin_response: response, resolved_at: resolvedAt }).eq('id', report.id).select('id');
    if (error || !data?.length) {
      alert('Failed to update the report. Please sign out of any student account in this browser and try again.');
      return;
    }
    const { error: notifyError } = await supabase.from('simulated_email_notifications').insert({
      user_id: report.user_id,
      report_id: report.id,
      recipient_email: report.reporter_contact,
      subject: `Update on your ${report.report_type} report: ${report.item_name}`,
      body: `The admin has reviewed your report about ${report.item_name}. Response: ${response}`,
    });
    if (notifyError) console.error('Failed to queue report notification:', notifyError.message);
    setReports((previous) => previous.map((item) => item.id === report.id ? { ...item, status: 'resolved', admin_response: response, resolved_at: resolvedAt } : item));
  };

  const exportReportsCsv = () => {
    const headers = ['Report type', 'Item', 'Reporter', 'Contact', 'Program', 'Details', 'Status', 'Admin response', 'Created at', 'Resolved at'];
    const escapeCsv = (value: string | null | undefined) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const rows = reports.map((report) => [report.report_type, report.item_name, report.reporter_name, report.reporter_contact, report.faculty_name, report.details, report.status, report.admin_response, report.created_at, report.resolved_at].map(escapeCsv).join(','));
    const blob = new Blob([[headers.map(escapeCsv).join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `sangawide-student-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportReportsPdf = () => {
    const escapeHtml = (value: string | null | undefined) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] as string));
    const headers = ['Type', 'Item', 'Reporter', 'Contact', 'Program', 'Details', 'Status', 'Admin response', 'Created'];
    const rowsHtml = reports.map((report) => `<tr>${[report.report_type, report.item_name, report.reporter_name, report.reporter_contact, report.faculty_name, report.details, report.status, report.admin_response, report.created_at ? new Date(report.created_at).toLocaleDateString() : ''].map((value) => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('');
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(`<!doctype html><html><head><title>SANGAWIDE student reports</title><style>body{font-family:Arial,sans-serif;font-size:11px;margin:24px}h1{font-size:18px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ccc;padding:4px;text-align:left;vertical-align:top}th{background:#eef4ff}</style></head><body><h1>Student reports</h1><p>Generated ${new Date().toLocaleString()}</p><table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table></body></html>`);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const handleClearReport = async (id: string) => {
    if (!confirm('Clear this report from the panel? The student will no longer see it.')) return;
    const { data, error } = await supabase.from('catalog_reports').delete().eq('id', id).select('id');
    if (error || !data?.length) {
      alert('Failed to clear the report. Please sign out of any student account in this browser and try again.');
      return;
    }
    setReports((previous) => previous.filter((report) => report.id !== id));
  };

  // Regular admin: only see papers they personally uploaded
  // Super admin: see all papers
  const displayedPapers = isSuperAdmin
    ? examPapers
    : examPapers.filter((p) => p.uploaded_by === admin?.id);

  // Courses available for upload: super-admin selects any; regular admin only sees registered courses
  const filteredDepartments = departments.filter((d) => d.faculty_id === selectedFaculty);
  const filteredCourses = isSuperAdmin
    ? courses.filter((c) => c.department_id === selectedDepartment)
    : courses.filter((c) => adminCourseIds.has(c.id));

  // Courses available for registration (regular admin): from their department
  const regDeptCourses = courses.filter((c) => c.department_id === (regDept || admin?.department_id));
  const regFilteredCourses = regDeptCourses.filter((c) => {
    if (regSearchCourse.trim()) {
      const q = regSearchCourse.trim().toLowerCase();
      if (!c.code.toLowerCase().includes(q) && !c.name.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  const tabs: { id: AdminTab; label: string; icon: React.ElementType; count: number }[] = [
    { id: 'papers', label: 'Exam Papers', icon: FileText, count: displayedPapers.length },
    ...(!isSuperAdmin ? [{ id: 'courses' as AdminTab, label: 'My Courses', icon: GraduationCap, count: adminCourseRows.length }] : []),
    ...(isSuperAdmin ? [
      { id: 'subscriptions' as AdminTab, label: 'Subscriptions', icon: CreditCard, count: subscriptions.filter((item) => item.status === 'pending').length },
      { id: 'faculties' as AdminTab, label: 'Faculties', icon: Building2, count: faculties.length },
      { id: 'departments' as AdminTab, label: 'Departments', icon: Building2, count: departments.length },
      { id: 'all_courses' as AdminTab, label: 'Courses', icon: BookOpen, count: courses.length },
      { id: 'news' as AdminTab, label: 'News', icon: Newspaper, count: news.length },
      { id: 'home_content' as AdminTab, label: 'Home Page', icon: Pencil, count: siteContent ? 1 : 0 },
      { id: 'reports' as AdminTab, label: 'Reports', icon: FileWarning, count: reports.length },
    ] : []),
  ];

  if (!isAdminLoggedIn()) return null;

  const doneCount = pendingFiles.filter((p) => p.status === 'done').length;
  const errorCount = pendingFiles.filter((p) => p.status === 'error').length;
  const pendingCount = pendingFiles.filter((p) => p.status !== 'done').length;

  const adminDept = departments.find((d) => d.id === admin?.department_id);
  const adminFaculty = faculties.find((f) => f.id === admin?.faculty_id || f.id === adminDept?.faculty_id);
  const pendingSubscriptions = subscriptions.filter((item) => item.status === 'pending').length;
  const pendingReports = reports.filter((report) => report.status !== 'resolved').length;
  const whatsappAlertHref = `https://wa.me/265994973601?text=${encodeURIComponent(
    `SANGAWIDE alert: ${pendingSubscriptions} pending subscription proof${pendingSubscriptions === 1 ? '' : 's'} and ${pendingReports} pending report${pendingReports === 1 ? '' : 's'} awaiting your review.`
  )}`;
  const adminStats: { label: string; value: number; tab: AdminTab }[] = [
    { label: 'Registered students', value: studentCount, tab: 'students' },
    { label: 'Pending subscriptions', value: pendingSubscriptions, tab: 'subscriptions' },
    { label: 'Faculties', value: faculties.length, tab: 'faculties' },
    { label: 'Departments', value: departments.length, tab: 'departments' },
    { label: 'Courses', value: courses.length, tab: 'all_courses' },
    { label: 'Exam papers', value: examPapers.length, tab: 'papers' },
    { label: 'Pending reports', value: reports.filter((report) => report.status !== 'resolved').length, tab: 'reports' },
  ];
  const visibleAdminStats = adminStats.filter((stat) => isSuperAdmin || (stat.tab !== 'reports' && stat.tab !== 'subscriptions'));
  const statGridClass = visibleAdminStats.length > 6 ? 'grid-cols-2 md:grid-cols-7' : 'grid-cols-2 md:grid-cols-6';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Admin Dashboard</h1>
              <p className="text-blue-100 mt-1">
                Welcome back, {admin?.title ? `${admin.title} ` : ''}{admin?.name}
              </p>
            </div>
            <div className="hidden md:flex items-center gap-4 text-blue-100">
              <div className="text-right">
                <p className="text-sm">{isSuperAdmin ? 'Super Admin' : 'Department Admin'}</p>
                <p className="text-xs text-blue-200">{admin?.email}</p>
                {!isSuperAdmin && adminDept && (
                  <p className="text-xs text-blue-200">{adminDept.name}</p>
                )}
              </div>
              {!isSuperAdmin && (
                <button
                  onClick={() => { setShowDeptModal(true); setNewDeptForChange(''); setDeptChangeError(''); }}
                  className="p-2 rounded-lg bg-blue-500/30 hover:bg-blue-500/50 transition-colors"
                  title="Change department"
                >
                  <Settings className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>
          <div className={`grid ${statGridClass} gap-3 mt-6`}>
            {visibleAdminStats.map((stat) => (
              <button key={stat.label} type="button" onClick={() => handleOpenAdminTab(stat.tab)} className="group relative rounded-xl bg-white/10 border border-white/15 px-4 py-3 text-left text-white hover:bg-white/20 hover:-translate-y-0.5 transition-all focus:outline-none focus:ring-2 focus:ring-white/70">
                <ArrowUpRight className="absolute top-3 right-3 w-4 h-4 text-blue-100 group-hover:text-white" aria-hidden="true" />
                <p className="text-2xl font-bold">{stat.value.toLocaleString()}</p>
                <p className="text-xs text-blue-100 mt-1 pr-5">{stat.label}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div id="admin-detail-view" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 scroll-mt-6">
        {isSuperAdmin && (pendingSubscriptions > 0 || pendingReports > 0) && (
          <a href={whatsappAlertHref} target="_blank" rel="noreferrer" className="mb-6 flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 transition-colors">
            <span className="w-10 h-10 shrink-0 rounded-full bg-[#25D366] text-white flex items-center justify-center"><WhatsAppIcon className="w-5 h-5" /></span>
            <span className="text-sm font-medium">
              {pendingSubscriptions > 0 && `${pendingSubscriptions} subscription proof${pendingSubscriptions === 1 ? '' : 's'}`}
              {pendingSubscriptions > 0 && pendingReports > 0 && ' and '}
              {pendingReports > 0 && `${pendingReports} report${pendingReports === 1 ? '' : 's'}`}
              {' '}awaiting your review. Tap to get a WhatsApp reminder with the counts.
            </span>
          </a>
        )}
        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              <span
                className={`px-2 py-0.5 rounded-full text-xs ${
                  activeTab === tab.id ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : (
          <>
            {/* ── Exam Papers Tab ── */}
            {activeTab === 'papers' && (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* Left: papers list */}
                <div className="lg:col-span-3 space-y-4">
                  <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                    <div className="p-4 border-b border-gray-200">
                      <h2 className="font-semibold text-gray-900">
                        {isSuperAdmin ? 'All Exam Papers' : 'My Uploaded Papers'} ({displayedPapers.length})
                      </h2>
                    </div>
                    <div className="divide-y divide-gray-100 max-h-[600px] overflow-y-auto scrollbar-thin">
                      {displayedPapers.map((paper) => (
                        <div key={paper.id} className="p-4 flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                            <FileText className="w-5 h-5 text-amber-600" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-gray-900 truncate">{paper.title}</h3>
                            <p className="text-sm text-gray-500">
                              {paper.course?.code} · Sem {paper.semester} · {paper.year}
                            </p>
                          </div>
                          <button
                            onClick={() => handleDeletePaper(paper.id)}
                            className="p-2 text-gray-400 hover:text-red-600 transition-colors flex-shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      {displayedPapers.length === 0 && (
                        <div className="p-8 text-center text-gray-500">
                          {isSuperAdmin ? 'No exam papers uploaded yet.' : 'You have not uploaded any exam papers yet. Select one of your registered courses and upload papers.'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right: upload form */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="bg-white rounded-xl border border-gray-200 p-6">
                    <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <Upload className="w-5 h-5 text-blue-600" />
                      Upload Exam Papers
                    </h2>

                    {/* Course selection (shared for all files) */}
                    <div className="space-y-3 mb-5">
                      {isSuperAdmin ? (
                        <>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Faculty</label>
                            <select
                              value={selectedFaculty}
                              onChange={(e) => {
                                setSelectedFaculty(e.target.value);
                                setSelectedDepartment('');
                                setSelectedCourse('');
                              }}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                              <option value="">Select faculty…</option>
                              {faculties.map((f) => (
                                <option key={f.id} value={f.id}>{f.name}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
                            <SearchableSelect
                              options={filteredDepartments.map((d) => ({ value: d.id, label: d.name }))}
                              value={selectedDepartment}
                              onChange={(val) => { setSelectedDepartment(val); setSelectedCourse(''); }}
                              placeholder="Select department…"
                              disabled={!selectedFaculty}
                              searchPlaceholder="Search department…"
                            />
                          </div>
                        </>
                      ) : (
                        <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                          <p className="text-xs font-medium text-blue-700">Your Department</p>
                          <p className="text-sm font-semibold text-blue-900 mt-0.5">
                            {adminDept?.name || 'Unknown'}
                          </p>
                          {adminCourseIds.size === 0 && (
                            <p className="text-xs text-amber-600 mt-2">
                              You have no registered courses yet. Go to "My Courses" tab to register courses for this semester.
                            </p>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Course</label>
                        <SearchableSelect
                          options={filteredCourses.map((c) => ({ value: c.id, label: `${c.code} – ${c.name}` }))}
                          value={selectedCourse}
                          onChange={setSelectedCourse}
                          placeholder={isSuperAdmin ? 'Select course…' : 'Select your registered course…'}
                          disabled={isSuperAdmin ? !selectedDepartment : filteredCourses.length === 0}
                          searchPlaceholder="Search course…"
                        />
                      </div>
                    </div>

                    {/* File picker */}
                    <div className="mb-4">
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        PDF Files <span className="text-gray-400">(select multiple)</span>
                      </label>
                      <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer bg-gray-50 hover:bg-blue-50 hover:border-blue-400 transition-colors">
                        <div className="flex items-center gap-2 text-gray-500 text-sm">
                          <Upload className="w-4 h-4" />
                          Click to browse PDFs
                        </div>
                        <span className="text-xs text-gray-400 mt-1">Multiple files supported</span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".pdf"
                          multiple
                          onChange={handleFilesSelect}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {/* Pending files list with per-file metadata */}
                    {pendingFiles.length > 0 && (
                      <div className="space-y-2 mb-4 max-h-72 overflow-y-auto scrollbar-thin">
                        {pendingFiles.map((pf) => (
                          <div
                            key={pf.key}
                            className={`p-2.5 rounded-lg border text-sm ${
                              pf.status === 'done'
                                ? 'bg-green-50 border-green-200'
                                : pf.status === 'error'
                                ? 'bg-red-50 border-red-200'
                                : pf.status === 'uploading'
                                ? 'bg-blue-50 border-blue-200'
                                : 'bg-gray-50 border-gray-200'
                            }`}
                          >
                            {/* File name header */}
                            <div className="flex items-center gap-2 mb-2">
                              {pf.status === 'uploading' && (
                                <Loader2 className="w-4 h-4 text-blue-500 animate-spin flex-shrink-0" />
                              )}
                              {pf.status === 'done' && (
                                <Check className="w-4 h-4 text-green-600 flex-shrink-0" />
                              )}
                              {pf.status === 'error' && (
                                <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                              )}
                              {pf.status === 'pending' && (
                                <FileText className="w-4 h-4 text-gray-400 flex-shrink-0" />
                              )}
                              <span className="text-xs text-gray-500 truncate flex-1">
                                {pf.file.name}
                              </span>
                              {pf.status === 'pending' && (
                                <button
                                  onClick={() => removePending(pf.key)}
                                  className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                            {/* Per-file editable fields */}
                            {pf.status === 'pending' && (
                              <div className="grid grid-cols-3 gap-2">
                                <div className="col-span-3">
                                  <input
                                    type="text"
                                    value={pf.title}
                                    onChange={(e) => updatePendingField(pf.key, 'title', e.target.value)}
                                    className="w-full px-2 py-1.5 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                    placeholder="Paper title"
                                  />
                                </div>
                                <div>
                                  <input
                                    type="number"
                                    value={pf.year}
                                    onChange={(e) => updatePendingField(pf.key, 'year', parseInt(e.target.value))}
                                    min={2000} max={2100}
                                    className="w-full px-2 py-1.5 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                    placeholder="Year"
                                  />
                                </div>
                                <div className="col-span-2">
                                  <select
                                    value={pf.exam_type}
                                    onChange={(e) => updatePendingField(pf.key, 'exam_type', e.target.value as ExamType)}
                                    className="w-full px-2 py-1.5 border border-gray-200 rounded text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                                  >
                                    {Object.entries(EXAM_TYPE_LABELS).map(([value, label]) => (
                                      <option key={value} value={value}>{label}</option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Status summary */}
                    {(doneCount > 0 || errorCount > 0) && !isUploading && (
                      <p className="text-xs mb-3">
                        {doneCount > 0 && (
                          <span className="text-green-600">{doneCount} uploaded successfully. </span>
                        )}
                        {errorCount > 0 && (
                          <span className="text-red-600">{errorCount} failed. </span>
                        )}
                      </p>
                    )}

                    <button
                      onClick={handleUploadAll}
                      disabled={isUploading || !selectedCourse || pendingCount === 0}
                      className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {isUploading ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Uploading…
                        </>
                      ) : (
                        <>
                          <Upload className="w-5 h-5" />
                          Upload {pendingCount > 0 ? `${pendingCount} Paper${pendingCount > 1 ? 's' : ''}` : 'Papers'}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ── My Courses Tab (regular admin) ── */}
            {activeTab === 'courses' && !isSuperAdmin && (
              <div className="space-y-6">
                {/* Registered courses */}
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div className="p-4 border-b border-gray-200">
                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-blue-600" />
                      My Registered Courses ({adminCourseRows.length})
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">Courses you are responsible for this semester. You can only upload papers for these courses.</p>
                  </div>
                  <div className="divide-y divide-gray-100">
                    {adminCourseRows.length === 0 ? (
                      <div className="p-8 text-center text-gray-500">
                        You have not registered any courses yet. Use the form below to register courses you are responsible for.
                      </div>
                    ) : (
                      adminCourseRows.map((row) => {
                        const course = courses.find((c) => c.id === row.course_id);
                        if (!course) return null;
                        return (
                          <div key={row.id} className="p-4 flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                              <BookOpen className="w-5 h-5 text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium text-gray-900">{course.code} – {course.name}</h3>
                              <p className="text-sm text-gray-500">
                                {course.department?.name || 'Unknown dept'} · Semester {course.semester} · Level {course.level}
                              </p>
                            </div>
                            <button
                              onClick={() => handleUnregisterCourse(row.course_id)}
                              disabled={isSubmitting}
                              className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              Unregister
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Register new courses */}
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h2 className="font-semibold text-gray-900 mb-4">Register Your Courses</h2>
                  <p className="text-sm text-gray-500 mb-4">
                    Select the courses you are responsible for teaching in your department. Each course already has its semester and level set. You can change your department using the settings icon in the header.
                  </p>

                  {/* Filters */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Department</label>
                      <div className="relative">
                        <select
                          value={regDept}
                          onChange={(e) => setRegDept(e.target.value)}
                          className="w-full appearance-none pl-3 pr-7 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                        >
                          <option value="">My department ({adminDept?.name || 'None'})</option>
                          {departments.filter((d) => d.id !== admin?.department_id).map((d) => (
                            <option key={d.id} value={d.id}>{d.name}</option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Search</label>
                      <input
                        type="text"
                        value={regSearchCourse}
                        onChange={(e) => setRegSearchCourse(e.target.value)}
                        placeholder="Search by course code or name…"
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Course list */}
                  <div className="space-y-2 max-h-80 overflow-y-auto scrollbar-thin">
                    {regFilteredCourses.length === 0 ? (
                      <div className="p-6 text-center text-gray-500 text-sm">
                        No courses found matching your filters. Ask your super-admin to add the course if it doesn't exist.
                      </div>
                    ) : (
                      regFilteredCourses.map((course) => {
                        const isRegistered = adminCourseIds.has(course.id);
                        return (
                          <div key={course.id} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-bold text-blue-600">{course.code}</span>
                              <span className="text-sm text-gray-700 ml-2">{course.name}</span>
                              <span className="text-xs text-gray-400 ml-2">Level {course.level} · Sem {course.semester}</span>
                            </div>
                            {isRegistered ? (
                              <span className="flex items-center gap-1 text-xs text-green-600 font-medium">
                                <Check className="w-4 h-4" /> Registered
                              </span>
                            ) : (
                              <button
                                onClick={() => handleRegisterCourse(course)}
                                disabled={isSubmitting}
                                className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" /> Register
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── Faculties Tab ── */}
            {activeTab === 'faculties' && isSuperAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 grid grid-cols-1 gap-4">
                  {faculties.map((faculty) => (
                    <div key={faculty.id} className="bg-white rounded-xl border border-gray-200 p-4">
                      {editingFaculty?.id === faculty.id ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={editFacultyName}
                            onChange={(e) => setEditFacultyName(e.target.value)}
                            placeholder="Faculty name"
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <textarea
                            value={editFacultyDesc}
                            onChange={(e) => setEditFacultyDesc(e.target.value)}
                            placeholder="Description (optional)"
                            rows={2}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleEditFaculty(faculty)}
                              disabled={isSubmitting}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                            >Save</button>
                            <button
                              onClick={() => setEditingFaculty(null)}
                              className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200"
                            >Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="font-semibold text-gray-900">{faculty.name}</h3>
                            <p className="text-sm text-gray-500 mt-1">{faculty.description || 'No description'}</p>
                            <p className="text-xs text-gray-400 mt-2">
                              {departments.filter((d) => d.faculty_id === faculty.id).length} departments
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => { setEditingFaculty(faculty); setEditFacultyName(faculty.name); setEditFacultyDesc(faculty.description || ''); }}
                              className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                            ><Pencil className="w-4 h-4" /></button>
                            <button
                              onClick={() => handleDeleteFaculty(faculty.id)}
                              className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                            ><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {faculties.length === 0 && (
                    <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">
                      No faculties added yet.
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h2 className="font-semibold text-gray-900 mb-4">Add New Faculty</h2>
                  <form onSubmit={handleAddFaculty} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Faculty Name</label>
                      <input
                        type="text"
                        value={newFacultyName}
                        onChange={(e) => setNewFacultyName(e.target.value)}
                        placeholder="e.g., Faculty of Science"
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                      <textarea
                        value={newFacultyDesc}
                        onChange={(e) => setNewFacultyDesc(e.target.value)}
                        rows={3}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      <Plus className="w-5 h-5" />
                      Add Faculty
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── Departments Tab ── */}
            {activeTab === 'departments' && isSuperAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 grid grid-cols-1 gap-4">
                  {departments.map((dept) => (
                    <div key={dept.id} className="bg-white rounded-xl border border-gray-200 p-4">
                      {editingDepartment?.id === dept.id ? (
                        <div className="space-y-3">
                          <select
                            value={editDeptFaculty}
                            onChange={(e) => setEditDeptFaculty(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          >
                            <option value="">Select faculty…</option>
                            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                          </select>
                          <input
                            type="text"
                            value={editDeptName}
                            onChange={(e) => setEditDeptName(e.target.value)}
                            placeholder="Department name"
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={editDeptCode}
                            onChange={(e) => setEditDeptCode(e.target.value)}
                            placeholder="Code (optional)"
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <button onClick={() => handleEditDepartment(dept)} disabled={isSubmitting} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50">Save</button>
                            <button onClick={() => setEditingDepartment(null)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-gray-900">{dept.name}</h3>
                              {dept.code && <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">{dept.code}</span>}
                            </div>
                            <p className="text-xs text-gray-400 mt-1">{dept.faculty?.name || 'Unknown faculty'}</p>
                            <p className="text-xs text-gray-400">{courses.filter((c) => c.department_id === dept.id).length} courses</p>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => { setEditingDepartment(dept); setEditDeptName(dept.name); setEditDeptCode(dept.code || ''); setEditDeptFaculty(dept.faculty_id); }}
                              className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                            ><Pencil className="w-4 h-4" /></button>
                            <button onClick={() => handleDeleteDepartment(dept.id)} className="p-2 text-gray-400 hover:text-red-600 transition-colors"><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {departments.length === 0 && (
                    <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">No departments added yet.</div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h2 className="font-semibold text-gray-900 mb-4">Add New Department</h2>
                  <form onSubmit={handleAddDepartment} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Faculty</label>
                      <SearchableSelect
                        options={faculties.map((f) => ({ value: f.id, label: f.name }))}
                        value={newDeptFaculty}
                        onChange={setNewDeptFaculty}
                        placeholder="Select faculty…"
                        searchPlaceholder="Search faculty…"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Department Name</label>
                      <input type="text" value={newDeptName} onChange={(e) => setNewDeptName(e.target.value)} placeholder="e.g., Computer Science" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Code (Optional)</label>
                      <input type="text" value={newDeptCode} onChange={(e) => setNewDeptCode(e.target.value)} placeholder="e.g., CSC" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50">
                      <Plus className="w-5 h-5" />Add Department
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── All Courses Tab (super-admin) ── */}
            {activeTab === 'all_courses' && isSuperAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courses.map((course) => (
                    <div key={course.id} className="bg-white rounded-xl border border-gray-200 p-4">
                      {editingCourse?.id === course.id ? (
                        <div className="space-y-2">
                          <select
                            value={editCourseDept}
                            onChange={(e) => setEditCourseDept(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          >
                            <option value="">Select department…</option>
                            {departments.map((d) => (
                              <option key={d.id} value={d.id}>{d.faculty?.name} / {d.name}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={editCourseCode}
                            onChange={(e) => setEditCourseCode(e.target.value)}
                            placeholder="Course code"
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <input
                            type="text"
                            value={editCourseName}
                            onChange={(e) => setEditCourseName(e.target.value)}
                            placeholder="Course name"
                            className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={editCourseSemester}
                              onChange={(e) => setEditCourseSemester(parseInt(e.target.value) as 1 | 2)}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                              <option value={1}>Semester 1</option>
                              <option value={2}>Semester 2</option>
                            </select>
                            <select
                              value={editCourseLevel}
                              onChange={(e) => setEditCourseLevel(parseInt(e.target.value) as 1 | 2 | 3 | 4 | 5)}
                              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                            >
                              {[1, 2, 3, 4, 5].map((l) => (
                                <option key={l} value={l}>Level {l}</option>
                              ))}
                            </select>
                          </div>
                          <div className="flex gap-2 pt-1">
                            <button
                              onClick={() => handleEditCourse(course)}
                              disabled={isSubmitting}
                              className="flex-1 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50"
                            >Save</button>
                            <button
                              onClick={() => setEditingCourse(null)}
                              className="flex-1 py-1.5 bg-gray-100 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-200"
                            >Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="text-sm font-bold text-blue-600">{course.code}</span>
                            <h3 className="font-semibold text-gray-900 mt-0.5">{course.name}</h3>
                            <div className="flex items-center gap-2 mt-2">
                              <span className="text-xs px-2 py-1 bg-gray-100 text-gray-600 rounded">Sem {course.semester}</span>
                              <span className="text-xs px-2 py-1 bg-blue-50 text-blue-700 rounded">Level {course.level}</span>
                            </div>
                            <p className="text-xs text-gray-400 mt-1">{course.department?.name || 'Unknown dept'}</p>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={() => {
                                setEditingCourse(course);
                                setEditCourseName(course.name);
                                setEditCourseCode(course.code);
                                setEditCourseDept(course.department_id);
                                setEditCourseSemester(course.semester as 1 | 2);
                                setEditCourseLevel(course.level as 1 | 2 | 3 | 4 | 5);
                              }}
                              className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                            ><Pencil className="w-4 h-4" /></button>
                            <button
                              onClick={() => handleDeleteCourse(course.id)}
                              className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                            ><Trash2 className="w-4 h-4" /></button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  {courses.length === 0 && (
                    <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500 col-span-2">
                      No courses added yet.
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h2 className="font-semibold text-gray-900 mb-4">Add New Course</h2>
                  <form onSubmit={handleAddCourse} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                      <SearchableSelect
                        options={departments.map((d) => ({ value: d.id, label: `${d.faculty?.name} / ${d.name}` }))}
                        value={newCourseDept}
                        onChange={setNewCourseDept}
                        placeholder="Select department…"
                        searchPlaceholder="Search department…"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Course Code</label>
                      <input type="text" value={newCourseCode} onChange={(e) => setNewCourseCode(e.target.value)} placeholder="e.g., PHYS1101" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Course Name</label>
                      <input type="text" value={newCourseName} onChange={(e) => setNewCourseName(e.target.value)} placeholder="e.g., General physics I" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
                        <select value={newCourseSemester} onChange={(e) => setNewCourseSemester(parseInt(e.target.value) as 1 | 2)} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none">
                          <option value={1}>Semester 1</option>
                          <option value={2}>Semester 2</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Level</label>
                        <select value={newCourseLevel} onChange={(e) => setNewCourseLevel(parseInt(e.target.value) as 1 | 2 | 3 | 4 | 5)} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none">
                          {[1, 2, 3, 4, 5].map((l) => (
                            <option key={l} value={l}>Level {l}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50">
                      <Plus className="w-5 h-5" />Add Course
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── Students Tab ── */}
            {activeTab === 'students' && (
              <div className="space-y-4">
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h2 className="font-semibold text-gray-900 flex items-center gap-2"><Users className="w-5 h-5 text-blue-600" /> Registered students ({students.length})</h2><p className="text-sm text-gray-500 mt-1">Complete student records currently registered on SANGAWIDE.</p></div>
                    <button onClick={() => void loadStudents()} disabled={studentsLoading} className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 disabled:opacity-50">{studentsLoading ? 'Loading…' : 'Refresh list'}</button>
                  </div>
                </div>
                {studentsError && <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">{studentsError}</div>}
                {studentsLoading ? (
                  <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {students.map((student) => (
                      <article key={student.id} className="bg-white rounded-xl border border-gray-200 p-5">
                        <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-gray-900">{student.full_name}</h3><p className="text-sm text-blue-700 mt-1">{student.email || 'Email unavailable'}</p></div><span className={`px-2 py-1 rounded-full text-xs font-semibold ${student.email_verified ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{student.email_verified ? 'Verified' : 'Unverified'}</span></div>
                        <dl className="mt-4 space-y-2 text-sm"><div className="flex justify-between gap-3"><dt className="text-gray-500">Program</dt><dd className="font-medium text-gray-900 text-right">{student.program_of_study}</dd></div><div className="flex justify-between gap-3"><dt className="text-gray-500">Level</dt><dd className="font-medium text-gray-900">{student.level}</dd></div><div className="flex justify-between gap-3"><dt className="text-gray-500">Phone</dt><dd className="font-medium text-gray-900">{student.phone}</dd></div><div className="flex justify-between gap-3"><dt className="text-gray-500">Joined</dt><dd className="font-medium text-gray-900 text-right">{new Date(student.created_at).toLocaleDateString()}</dd></div></dl>
                        {isSuperAdmin && (
                          <button onClick={() => void handleRemoveStudent(student)} disabled={removingUserId === student.user_id} className="mt-4 w-full py-2 rounded-lg bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100 disabled:opacity-50 flex items-center justify-center gap-2">
                            <Trash2 className="w-4 h-4" />{removingUserId === student.user_id ? 'Removing…' : 'Remove user'}
                          </button>
                        )}
                      </article>
                    ))}
                    {students.length === 0 && !studentsError && <div className="md:col-span-2 lg:col-span-3 bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">No registered students found.</div>}
                  </div>
                )}
              </div>
            )}

            {/* ── Subscriptions Tab (super-admin) ── */}
            {activeTab === 'subscriptions' && isSuperAdmin && (
              <div className="space-y-4">
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h2 className="font-semibold text-gray-900 flex items-center gap-2"><CreditCard className="w-5 h-5 text-blue-600" /> Subscription proofs ({subscriptions.length})</h2><p className="text-sm text-gray-500 mt-1">Review each payment screenshot. Approving unlocks the student's full access for 5 months. Rejections require a reason the student will see.</p></div>
                    <button onClick={() => void loadSubscriptions()} disabled={subscriptionsLoading} className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 disabled:opacity-50">{subscriptionsLoading ? 'Loading…' : 'Refresh list'}</button>
                  </div>
                </div>
                {subscriptionsError && <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">{subscriptionsError}</div>}
                {subscriptionsLoading ? (
                  <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div>
                ) : (
                  <div className="space-y-4">
                    {subscriptions.map((submission) => (
                      <article key={submission.id} className="bg-white rounded-xl border border-gray-200 p-5">
                        <div className="flex flex-col lg:flex-row gap-5">
                          <div className="w-full lg:w-56 shrink-0">
                            {submission.screenshot_url ? (
                              <a href={submission.screenshot_url} target="_blank" rel="noreferrer">
                                <img src={submission.screenshot_url} alt={`Payment proof from ${submission.student_name}`} className="w-full rounded-lg border border-gray-200 object-cover" />
                              </a>
                            ) : (
                              <div className="w-full h-40 rounded-lg border border-dashed border-gray-300 flex items-center justify-center text-xs text-gray-400">Screenshot unavailable</div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <h3 className="font-semibold text-gray-900">{submission.student_name}</h3>
                                <p className="text-sm text-gray-500">{submission.program_of_study || 'Program unavailable'}{submission.level ? ` · Level ${submission.level}` : ''}{submission.phone ? ` · ${submission.phone}` : ''}</p>
                              </div>
                              <span className={`px-2 py-1 rounded-full text-xs font-semibold ${submission.status === 'approved' ? 'bg-green-100 text-green-700' : submission.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>{submission.status === 'approved' ? 'Approved' : submission.status === 'rejected' ? 'Rejected' : 'Pending'}</span>
                            </div>
                            <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                              <div><dt className="text-gray-500 text-xs">Amount</dt><dd className="font-semibold text-gray-900">{submission.amount} MWK</dd></div>
                              <div><dt className="text-gray-500 text-xs">Method</dt><dd className="font-semibold text-gray-900">{submission.method === 'airtel' ? 'Airtel Money' : 'TNM Mpamba'}</dd></div>
                              <div><dt className="text-gray-500 text-xs">Submitted</dt><dd className="font-semibold text-gray-900">{new Date(submission.created_at).toLocaleDateString()}</dd></div>
                              <div><dt className="text-gray-500 text-xs">Access until</dt><dd className="font-semibold text-gray-900">{submission.access_until ? new Date(submission.access_until).toLocaleDateString() : '—'}</dd></div>
                            </dl>
                            {submission.status === 'rejected' && submission.rejection_reason && <p className="mt-3 p-3 rounded-lg bg-red-50 border border-red-100 text-sm text-red-800">Rejection reason: {submission.rejection_reason}</p>}
                            {submission.status === 'pending' && (
                              <div className="mt-4 space-y-2">
                                <input value={rejectionReasons[submission.id] || ''} onChange={(event) => setRejectionReasons((previous) => ({ ...previous, [submission.id]: event.target.value }))} placeholder="Rejection reason (required only when rejecting)…" className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                                <div className="flex flex-wrap gap-2">
                                  <button onClick={() => void handleReviewSubscription(submission.id, 'approve')} disabled={reviewingId === submission.id} className="px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Approve (5 months)</button>
                                  <button onClick={() => void handleReviewSubscription(submission.id, 'reject')} disabled={reviewingId === submission.id} className="px-4 py-2 rounded-lg bg-red-50 text-red-700 text-sm font-semibold hover:bg-red-100 disabled:opacity-50 flex items-center gap-2"><XCircle className="w-4 h-4" /> Reject with reason</button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    ))}
                    {subscriptions.length === 0 && !subscriptionsError && <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">No subscription proofs submitted yet.</div>}
                  </div>
                )}
              </div>
            )}

            {/* ── News Tab ── */}
            {activeTab === 'news' && isSuperAdmin && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  {news.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-gray-200 p-5">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold text-gray-900">{item.title}</h3>
                          <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                            <span>{new Date(item.created_at).toLocaleDateString()}</span>
                            <span>{item.author}</span>
                          </div>
                          <p className="text-sm text-gray-600 mt-2 line-clamp-3">{item.content}</p>
                        </div>
                        <button onClick={() => handleDeleteNews(item.id)} className="p-2 text-gray-400 hover:text-red-600 transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {news.length === 0 && (
                    <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-500">No news posted yet.</div>
                  )}
                </div>

                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <h2 className="font-semibold text-gray-900 mb-4">Create News Post</h2>
                  <form onSubmit={handleAddNews} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                      <input type="text" value={newsTitle} onChange={(e) => setNewsTitle(e.target.value)} placeholder="e.g., Exam Schedule Released" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
                      <textarea value={newsContent} onChange={(e) => setNewsContent(e.target.value)} rows={5} placeholder="Write your announcement here…" className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                    </div>
                    <button type="submit" disabled={isSubmitting} className="w-full py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 flex items-center justify-center gap-2 disabled:opacity-50">
                      <Plus className="w-5 h-5" />Post News
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── Home Content Tab (super-admin) ── */}
            {activeTab === 'home_content' && isSuperAdmin && siteContent && (
              <div className="max-w-3xl bg-white rounded-xl border border-gray-200 p-6">
                <div className="mb-6"><h2 className="font-semibold text-gray-900">Home page wording</h2><p className="text-sm text-gray-500 mt-1">Update the words visitors see on the home page.</p></div>
                <form onSubmit={handleSaveSiteContent} className="space-y-4">
                  {([
                    ['badge', 'Badge', 'Small label above the headline'],
                    ['hero_title', 'Main headline', 'First line of the hero headline'],
                    ['hero_accent', 'Headline accent', 'Highlighted second line'],
                    ['hero_subtitle', 'Supporting text', 'Short explanation below the headline'],
                    ['cta_title', 'Bottom call-to-action title', 'Title in the blue section near the bottom'],
                    ['cta_subtitle', 'Bottom call-to-action text', 'Supporting text in the blue section near the bottom'],
                  ] as const).map(([field, label, hint]) => (
                    <div key={field}><label className="block text-sm font-medium text-gray-700 mb-1">{label}</label><p className="text-xs text-gray-400 mb-1">{hint}</p>{field.includes('subtitle') ? <textarea value={siteContent[field]} onChange={(event) => setSiteContent({ ...siteContent, [field]: event.target.value })} rows={3} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" /> : <input value={siteContent[field]} onChange={(event) => setSiteContent({ ...siteContent, [field]: event.target.value })} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" />}</div>
                  ))}
                  <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"><Save className="w-4 h-4" /> Save home wording</button>
                </form>
                <form onSubmit={handleSaveAnnouncement} className="mt-8 pt-6 border-t border-gray-200 space-y-4">
                  <div><h3 className="font-semibold text-gray-900">Visitor announcement popup</h3><p className="text-sm text-gray-500 mt-1">Publish an important message that appears whenever someone opens the home page.</p></div>
                  <div><label className="block text-sm font-medium text-gray-700 mb-1">Announcement title</label><input value={siteContent.announcement_title} onChange={(event) => setSiteContent({ ...siteContent, announcement_title: event.target.value })} maxLength={120} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" /></div>
                  <div><label className="block text-sm font-medium text-gray-700 mb-1">Announcement message</label><textarea value={siteContent.announcement_message} onChange={(event) => setSiteContent({ ...siteContent, announcement_message: event.target.value })} maxLength={1000} rows={4} className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none" /></div>
                  <label className="flex items-center gap-3 text-sm font-medium text-gray-700"><input type="checkbox" checked={siteContent.announcement_enabled} onChange={(event) => setSiteContent({ ...siteContent, announcement_enabled: event.target.checked })} className="w-4 h-4 rounded text-blue-600" /> Show this announcement on the home page</label>
                  <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 rounded-lg bg-teal-600 text-white font-medium hover:bg-teal-700 disabled:opacity-50 flex items-center gap-2"><Save className="w-4 h-4" /> Publish announcement</button>
                </form>
              </div>
            )}

            {/* ── Reports Tab (super-admin) ── */}
            {activeTab === 'reports' && isSuperAdmin && (
              <div className="space-y-4">
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <div className="p-4 border-b border-gray-200">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><h2 className="font-semibold text-gray-900 flex items-center gap-2"><FileWarning className="w-5 h-5 text-amber-600" /> Student Reports ({reports.length})</h2><p className="text-sm text-gray-500 mt-1">Catalog issues reported by students. Review and take action as needed.</p></div>
                      <button onClick={exportReportsCsv} disabled={reports.length === 0} className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 disabled:opacity-50 flex items-center gap-2"><Download className="w-4 h-4" /> Export spreadsheet</button><button onClick={exportReportsPdf} disabled={reports.length === 0} className="px-3 py-2 rounded-lg bg-blue-50 text-blue-700 text-sm font-semibold hover:bg-blue-100 disabled:opacity-50 flex items-center gap-2"><Download className="w-4 h-4" /> Export PDF</button>
                    </div>
                  </div>
                  <div className="divide-y divide-gray-100 max-h-[700px] overflow-y-auto scrollbar-thin">
                    {reports.length === 0 ? (
                      <div className="p-8 text-center text-gray-500">No reports submitted yet.</div>
                    ) : (
                      reports.map((report) => (
                        <div key={report.id} className="p-5">
                          <div className="flex items-start justify-between gap-3 mb-2">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                                report.report_type === 'course'
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}>
                                {report.report_type === 'course' ? 'Course' : 'Department'}
                              </span>
                              <span className="font-semibold text-gray-900">{report.item_name}</span>
                            </div>
                            <span className="text-xs text-gray-400 flex-shrink-0">
                              {new Date(report.created_at).toLocaleString()}
                            </span>
                          </div>
                          <div className="text-sm text-gray-500 mb-2">
                            <span className="font-medium text-gray-700">From:</span> {report.reporter_name} ({report.reporter_contact})
                            {report.faculty_name && <> &middot; <span className="font-medium text-gray-700">Program:</span> {report.faculty_name}</>}
                          </div>
                          <p className="text-sm text-gray-600 bg-gray-50 rounded-lg p-3 border border-gray-100">{report.details}</p>
                          <div className="mt-3 flex items-center gap-2"><span className={`px-2 py-1 rounded-full text-xs font-semibold ${report.status === 'resolved' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>{report.status === 'resolved' ? 'Actioned' : 'Pending'}</span>{report.resolved_at && <span className="text-xs text-gray-400">Resolved {new Date(report.resolved_at).toLocaleString()}</span>}</div>
                          <textarea value={reportResponses[report.id] ?? report.admin_response ?? ''} onChange={(event) => setReportResponses((previous) => ({ ...previous, [report.id]: event.target.value }))} rows={2} placeholder="Write the response the student will see…" className="mt-3 w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none" />
                          <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => void handleResolveReport(report)} className="px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> Mark actioned</button><button onClick={() => void handleClearReport(report.id)} className="px-3 py-2 rounded-lg bg-red-50 text-red-700 text-sm font-medium hover:bg-red-100 flex items-center gap-2"><Trash2 className="w-4 h-4" /> Clear report</button></div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Department Change Modal ── */}
      {showDeptModal && !isSuperAdmin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900">Change Department</h3>
                <p className="text-sm text-gray-500">Select the correct department if you made a mistake during signup.</p>
              </div>
            </div>
            {deptChangeError && (
              <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{deptChangeError}</div>
            )}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Current Department</label>
                <p className="text-sm font-medium text-gray-900 px-3 py-2 bg-gray-50 rounded-lg border border-gray-200">
                  {adminDept?.name || 'None'} {adminFaculty ? `(${adminFaculty.name})` : ''}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">New Department</label>
                <div className="relative">
                  <select
                    value={newDeptForChange}
                    onChange={(e) => setNewDeptForChange(e.target.value)}
                    className="w-full appearance-none pl-3 pr-7 py-2.5 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
                  >
                    <option value="">Select department…</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.faculty?.name} / {d.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>
            <div className="flex gap-2 mt-5">
              <button
                onClick={handleDeptChange}
                disabled={deptChangeLoading}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 text-sm"
              >
                {deptChangeLoading ? 'Saving…' : 'Save Changes'}
              </button>
              <button
                onClick={() => setShowDeptModal(false)}
                className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
