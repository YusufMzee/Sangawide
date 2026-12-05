import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Building2, Download, FileText, GraduationCap, Loader2, Lock, Search } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { downloadPdf } from '../lib/download';
import { usePaperLock } from '../lib/use-paper-lock';
import type { Course, Department, ExamPaper, Faculty } from '../types';

export type CatalogCategory = 'faculties' | 'departments' | 'papers' | 'courses';

interface CatalogPageProps {
  category: CatalogCategory;
  onNavigate: (page: string, data?: Record<string, unknown>) => void;
}

export default function CatalogPage({ category, onNavigate }: CatalogPageProps) {
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const papersLocked = usePaperLock();

  useEffect(() => {
    async function loadCatalog() {
      setLoading(true);
      if (category === 'faculties') {
        const { data } = await supabase.from('faculties').select('*').order('name');
        setFaculties((data || []) as Faculty[]);
      } else if (category === 'departments') {
        const { data } = await supabase.from('departments').select('*, faculty:faculties(*)').order('name');
        setDepartments((data || []) as Department[]);
      } else if (category === 'courses') {
        const { data } = await supabase.from('courses').select('*, department:departments(*, faculty:faculties(*))').order('code');
        setCourses((data || []) as Course[]);
      } else {
        const { data } = await supabase.from('exam_papers').select('*, course:courses(*, department:departments(*, faculty:faculties(*)))').order('uploaded_at', { ascending: false });
        setPapers((data || []) as ExamPaper[]);
      }
      setLoading(false);
    }
    void loadCatalog();
  }, [category]);

  const filteredFaculties = useMemo(() => faculties.filter((faculty) => `${faculty.name} ${faculty.description || ''}`.toLowerCase().includes(searchQuery.trim().toLowerCase())), [faculties, searchQuery]);
  const filteredDepartments = useMemo(() => departments.filter((department) => `${department.name} ${department.code || ''} ${department.faculty?.name || ''}`.toLowerCase().includes(searchQuery.trim().toLowerCase())), [departments, searchQuery]);
  const filteredCourses = useMemo(() => courses.filter((course) => `${course.code} ${course.name} ${course.department?.name || ''}`.toLowerCase().includes(searchQuery.trim().toLowerCase())), [courses, searchQuery]);
  const filteredPapers = useMemo(() => papers.filter((paper) => `${paper.title} ${paper.file_name} ${paper.course?.code || ''} ${paper.course?.name || ''}`.toLowerCase().includes(searchQuery.trim().toLowerCase())), [papers, searchQuery]);

  const title = category === 'faculties' ? 'All Faculties' : category === 'departments' ? 'All Departments' : category === 'courses' ? 'All Courses' : 'All Exam Papers';
  const subtitle = category === 'papers' ? 'Browse every past paper available on SANGAWIDE.' : 'Choose an item to explore everything connected to it.';

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-blue-700 to-blue-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <button onClick={() => onNavigate('home')} className="flex items-center gap-2 text-blue-100 hover:text-white text-sm mb-6"><ArrowLeft className="w-4 h-4" /> Back home</button>
          <p className="text-blue-200 text-sm font-semibold uppercase tracking-wider">SANGAWIDE catalog</p>
          <h1 className="text-3xl md:text-4xl font-bold mt-2">{title}</h1>
          <p className="text-blue-100 mt-2">{subtitle}</p>
          <div className="relative max-w-xl mt-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={`Search ${title.toLowerCase()}…`} className="w-full pl-11 pr-4 py-3 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-300" />
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div> : (
          <>
            {category === 'faculties' && <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{filteredFaculties.map((faculty) => <button key={faculty.id} onClick={() => onNavigate('faculty', { facultyId: faculty.id })} className="bg-white rounded-2xl border border-gray-200 p-6 text-left hover:border-blue-400 hover:shadow-md transition-all"><div className="flex items-center justify-between"><div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center"><Building2 className="w-6 h-6" /></div><ArrowRight className="w-5 h-5 text-gray-300" /></div><h2 className="font-bold text-gray-900 mt-5">{faculty.name}</h2><p className="text-sm text-gray-500 mt-1">{faculty.description || 'Explore departments, courses, and papers.'}</p></button>)}</div>}
            {category === 'departments' && <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{filteredDepartments.map((department) => <button key={department.id} onClick={() => onNavigate('faculty', { facultyId: department.faculty_id, departmentId: department.id, view: 'courses' })} className="bg-white rounded-2xl border border-gray-200 p-6 text-left hover:border-blue-400 hover:shadow-md transition-all"><div className="flex items-center justify-between"><div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center"><BookOpen className="w-6 h-6" /></div><ArrowRight className="w-5 h-5 text-gray-300" /></div><p className="text-xs text-blue-600 font-bold uppercase tracking-wide mt-5">{department.faculty?.name || 'Faculty'}</p><h2 className="font-bold text-gray-900 mt-1">{department.name}</h2><p className="text-sm text-gray-500 mt-1">{department.code || 'Explore courses and papers.'}</p></button>)}</div>}
            {category === 'courses' && <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{filteredCourses.map((course) => <button key={course.id} onClick={() => onNavigate('faculty', { facultyId: course.department?.faculty_id, departmentId: course.department_id, courseId: course.id, view: 'papers' })} className="bg-white rounded-2xl border border-gray-200 p-6 text-left hover:border-blue-400 hover:shadow-md transition-all"><div className="flex items-center justify-between"><div className="w-12 h-12 rounded-xl bg-amber-500 text-white flex items-center justify-center"><GraduationCap className="w-6 h-6" /></div><ArrowRight className="w-5 h-5 text-gray-300" /></div><p className="text-xs text-blue-600 font-bold uppercase tracking-wide mt-5">{course.department?.name || 'Department'}</p><h2 className="font-bold text-gray-900 mt-1">{course.code}</h2><p className="text-sm text-gray-600 mt-1">{course.name}</p><p className="text-xs text-gray-400 mt-3">Semester {course.semester} · Level {course.level}</p></button>)}</div>}
            {category === 'papers' && <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{filteredPapers.map((paper) => <article key={paper.id} className="bg-white rounded-2xl border border-gray-200 p-5"><div className="flex items-start gap-4"><div className="w-12 h-12 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0"><FileText className="w-6 h-6" /></div><div className="min-w-0"><h2 className="font-bold text-gray-900 line-clamp-2">{paper.title}</h2><p className="text-sm text-gray-600 mt-1">{paper.course?.code} · {paper.course?.name}</p><p className="text-xs text-gray-400 mt-2">{paper.year} · {paper.exam_type.replace('_', ' ')}</p></div></div>{papersLocked ? <button onClick={() => onNavigate('dashboard')} className="mt-4 w-full py-2.5 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 flex items-center justify-center gap-2"><Lock className="w-4 h-4" /> Subscribe to open</button> : <button onClick={() => void downloadPdf(paper.file_url, paper.file_name)} className="mt-4 w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center justify-center gap-2"><Download className="w-4 h-4" /> Download paper</button>}</article>)}</div>}
            {((category === 'faculties' && filteredFaculties.length === 0) || (category === 'departments' && filteredDepartments.length === 0) || (category === 'courses' && filteredCourses.length === 0) || (category === 'papers' && filteredPapers.length === 0)) && <p className="text-center py-16 text-gray-500">Nothing matches your search.</p>}
          </>
        )}
      </main>
    </div>
  );
}
