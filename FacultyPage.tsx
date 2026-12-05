import { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Search, Download, FileText, Loader2, BookOpen, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { downloadPdf } from '../lib/download';
import type { Faculty, Department, Course, ExamPaper, ExamType } from '../types';
import { EXAM_TYPE_LABELS } from '../types';
import { usePaperLock } from '../lib/use-paper-lock';

interface FacultyPageProps {
  facultyId: string;
  initialDepartmentId?: string;
  initialCourseId?: string;
  initialView?: 'departments' | 'courses' | 'papers';
  onNavigate: (page: string, data?: Record<string, unknown>) => void;
}

type ViewMode = 'departments' | 'courses' | 'papers';

export default function FacultyPage({
  facultyId,
  initialDepartmentId,
  initialCourseId,
  initialView,
  onNavigate,
}: FacultyPageProps) {
  const [faculty, setFaculty] = useState<Faculty | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [examPapers, setExamPapers] = useState<ExamPaper[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>(initialView ?? 'departments');
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedSemester, setSelectedSemester] = useState<1 | 2 | 'all'>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedExamType, setSelectedExamType] = useState<ExamType | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  // While true, skip the department-wide papers fetch so we don't flash all department papers
  // before the specific course is resolved from initialCourseId.
  const [pendingInitialCourse, setPendingInitialCourse] = useState(!!initialCourseId);
  const papersLocked = usePaperLock();

  useEffect(() => {
    fetchFaculty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facultyId]);

  useEffect(() => {
    if (selectedDepartment) {
      fetchCourses(selectedDepartment.id);
    }
  }, [selectedDepartment, selectedSemester]);

  useEffect(() => {
    if (selectedCourse) {
      fetchPapersForCourse(selectedCourse.id);
    } else if (selectedDepartment && !pendingInitialCourse) {
      fetchPapersForDepartment(selectedDepartment.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourse, selectedDepartment, selectedYear, selectedExamType, pendingInitialCourse]);

  async function fetchFaculty() {
    setIsLoading(true);
    try {
      const { data: facultyData, error: facultyError } = await supabase
        .from('faculties')
        .select('*')
        .eq('id', facultyId)
        .single();

      if (facultyError) throw facultyError;
      setFaculty(facultyData);

      const { data: deptData, error: deptError } = await supabase
        .from('departments')
        .select('*')
        .eq('faculty_id', facultyId)
        .order('name');

      if (deptError) throw deptError;
      setDepartments(deptData || []);

      if (initialDepartmentId && deptData) {
        const dept = deptData.find((d) => d.id === initialDepartmentId);
        if (dept) {
          setSelectedDepartment(dept);
          setViewMode(initialView ?? 'courses');
        }
      }
    } catch (error) {
      console.error('Error fetching faculty:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchCourses(departmentId: string) {
    setIsLoading(true);
    try {
      let courseQuery = supabase
        .from('courses')
        .select('*, department:departments(*)')
        .eq('department_id', departmentId);

      if (selectedSemester !== 'all') {
        courseQuery = courseQuery.eq('semester', selectedSemester);
      }

      const { data: courseData, error: courseError } = await courseQuery.order('name');

      if (courseError) throw courseError;
      setCourses(courseData || []);

      if (initialCourseId && courseData) {
        const course = courseData.find((c) => c.id === initialCourseId);
        if (course) {
          setSelectedCourse(course);
          setViewMode('papers');
        }
      }
      setPendingInitialCourse(false);
    } catch (error) {
      console.error('Error fetching courses:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchPapersForCourse(courseId: string) {
    setIsLoading(true);
    try {
      let paperQuery = supabase
        .from('exam_papers')
        .select('*, course:courses(*, department:departments(*))')
        .eq('course_id', courseId);

      if (selectedYear !== 'all') {
        paperQuery = paperQuery.eq('year', parseInt(selectedYear));
      }

      if (selectedExamType !== 'all') {
        paperQuery = paperQuery.eq('exam_type', selectedExamType);
      }

      const { data: paperData, error: paperError } = await paperQuery.order('uploaded_at', { ascending: false });

      if (paperError) throw paperError;
      setExamPapers(paperData || []);
    } catch (error) {
      console.error('Error fetching papers:', error);
    } finally {
      setIsLoading(false);
    }
  }

  async function fetchPapersForDepartment(departmentId: string) {
    setIsLoading(true);
    try {
      const { data: courseData, error: courseError } = await supabase
        .from('courses')
        .select('id')
        .eq('department_id', departmentId);

      if (courseError) throw courseError;

      const courseIds = courseData?.map((c) => c.id) || [];
      if (courseIds.length > 0) {
        let paperQuery = supabase
          .from('exam_papers')
          .select('*, course:courses(*, department:departments(*))')
          .in('course_id', courseIds);

        if (selectedYear !== 'all') {
          paperQuery = paperQuery.eq('year', parseInt(selectedYear));
        }

        if (selectedExamType !== 'all') {
          paperQuery = paperQuery.eq('exam_type', selectedExamType);
        }

        const { data: paperData, error: paperError } = await paperQuery.order('uploaded_at', { ascending: false });

        if (paperError) throw paperError;
        setExamPapers(paperData || []);
      } else {
        setExamPapers([]);
      }
    } catch (error) {
      console.error('Error fetching papers:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const handleDepartmentClick = (dept: Department) => {
    onNavigate('faculty', { facultyId, departmentId: dept.id, view: 'courses' });
  };

  const handleCourseClick = (course: Course) => {
    onNavigate('faculty', {
      facultyId,
      departmentId: selectedDepartment?.id,
      courseId: course.id,
      view: 'papers',
    });
  };

  const handleViewAllPapers = () => {
    onNavigate('faculty', { facultyId, departmentId: selectedDepartment?.id, view: 'papers' });
  };

  const handleBackToDepartments = () => {
    onNavigate('faculty', { facultyId, view: 'departments' });
  };

  const handleBackToCourses = () => {
    onNavigate('faculty', { facultyId, departmentId: selectedDepartment?.id, view: 'courses' });
  };

  const filteredDepartments = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.code?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredCourses = courses.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredPapers = examPapers.filter(
    (p) =>
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.course?.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const availableYears = Array.from(
    new Set(examPapers.map((p) => p.year).filter(Boolean))
  ).sort((a, b) => b - a);

  if (isLoading && !faculty) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (!faculty) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-500">Faculty not found.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <button
            onClick={() => onNavigate('faculties')}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Faculties
          </button>

          <h1 className="text-3xl font-bold text-gray-900">{faculty.name}</h1>
          <p className="text-gray-600 mt-1">{faculty.description}</p>

          {/* Breadcrumb-style navigation */}
          <div className="mt-6 flex items-center gap-2 flex-wrap">
            <button
              onClick={handleBackToDepartments}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                viewMode === 'departments' && !selectedDepartment
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Departments ({departments.length})
            </button>

            {selectedDepartment && (
              <>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <button
                  onClick={handleBackToCourses}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    viewMode === 'courses'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Courses ({courses.length})
                </button>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <button
                  onClick={handleViewAllPapers}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    viewMode === 'papers'
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  Exam Papers ({examPapers.length})
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Search & Filters */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                viewMode === 'departments'
                  ? 'Search departments...'
                  : viewMode === 'courses'
                  ? 'Search courses...'
                  : 'Search exam papers...'
              }
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {viewMode === 'papers' && (
            <div className="flex flex-wrap gap-3">
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value === 'all' ? 'all' : parseInt(e.target.value) as 1 | 2)}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Semesters</option>
                <option value={1}>Semester 1</option>
                <option value={2}>Semester 2</option>
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Years</option>
                {availableYears.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>

              <select
                value={selectedExamType}
                onChange={(e) => setSelectedExamType(e.target.value === 'all' ? 'all' : (e.target.value as ExamType))}
                className="px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Exam Types</option>
                {Object.entries(EXAM_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Departments View */}
        {viewMode === 'departments' && (
          <>
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            ) : filteredDepartments.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No departments found.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDepartments.map((dept) => (
                  <button
                    key={dept.id}
                    onClick={() => handleDepartmentClick(dept)}
                    className="group bg-white rounded-xl p-5 text-left border border-gray-100 hover-lift"
                  >
                    <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                      {dept.name}
                    </h3>
                    {dept.code && <p className="text-sm text-gray-500 mt-1">{dept.code}</p>}
                    <div className="mt-3 text-sm text-blue-600 flex items-center gap-1">
                      View courses <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {/* Courses View */}
        {viewMode === 'courses' && selectedDepartment && (
          <>
            <div className="mb-4 text-sm text-gray-600">
              Showing courses for <span className="font-medium text-gray-900">{selectedDepartment.name}</span>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                <BookOpen className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No courses found for this department.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredCourses.map((course) => (
                  <button
                    key={course.id}
                    onClick={() => handleCourseClick(course)}
                    className="group bg-white rounded-xl p-5 text-left border border-gray-100 hover:shadow-md transition-all"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0 group-hover:bg-blue-200 transition-colors">
                        <BookOpen className="w-5 h-5 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">{course.code}</h3>
                        <p className="text-sm text-gray-600 mt-0.5 line-clamp-2">{course.name}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-medium rounded">
                            Semester {course.semester}
                          </span>
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded">
                            Level {course.level}
                          </span>
                        </div>
                        <div className="mt-3 text-sm text-blue-600 flex items-center gap-1">
                          View papers <ChevronRight className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {/* Exam Papers View */}
        {viewMode === 'papers' && selectedDepartment && (
          <>
            <div className="mb-4 text-sm text-gray-600">
              {selectedCourse ? (
                <>
                  Showing exam papers for <span className="font-medium text-gray-900">{selectedCourse.code} - {selectedCourse.name}</span>
                  <button
                    onClick={handleViewAllPapers}
                    className="ml-2 text-blue-600 hover:underline"
                  >
                    (View all for {selectedDepartment.name})
                  </button>
                </>
              ) : (
                <>
                  Showing exam papers for <span className="font-medium text-gray-900">{selectedDepartment.name}</span>
                </>
              )}
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            ) : filteredPapers.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                <FileText className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No exam papers found with the selected filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPapers.map((paper) => (
                  <div
                    key={paper.id}
                    className="bg-white rounded-xl p-5 border border-gray-100 hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0">
                        <FileText className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900">{paper.title}</h3>
                        <p className="text-sm text-gray-500 mt-0.5">
                          {paper.course?.code} - {paper.course?.name}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-medium rounded">
                            Semester {paper.semester}
                          </span>
                          <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs font-medium rounded">
                            {paper.year}
                          </span>
                          <span className="px-2 py-0.5 bg-amber-50 text-amber-700 text-xs font-medium rounded">
                            {EXAM_TYPE_LABELS[paper.exam_type]}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center gap-2">
                      {papersLocked ? (
                        <button
                          onClick={() => onNavigate('dashboard')}
                          className="flex-1 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-semibold hover:bg-amber-600 transition-colors flex items-center justify-center gap-2"
                        >
                          <Lock className="w-4 h-4" />
                          Subscribe to open
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={() => downloadPdf(paper.file_url, paper.file_name)}
                            className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
                          >
                            <Download className="w-4 h-4" />
                            Download PDF
                          </button>
                          <button
                            onClick={() => window.open(paper.file_url, '_blank')}
                            className="px-4 py-2.5 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                          >
                            Preview
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
