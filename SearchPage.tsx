import { useEffect, useState } from 'react';
import { Search, Download, FileText, Loader2, Building2, Lock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { downloadPdf } from '../lib/download';
import { usePaperLock } from '../lib/use-paper-lock';
import type { ExamPaper, ExamType } from '../types';
import { EXAM_TYPE_LABELS } from '../types';

interface SearchPageProps {
  query: string;
  onNavigate: (page: string, data?: Record<string, unknown>) => void;
}

export default function SearchPage({ query: initialQuery, onNavigate }: SearchPageProps) {
  const papersLocked = usePaperLock();
  const [searchQuery, setSearchQuery] = useState(initialQuery || '');
  const [results, setResults] = useState<ExamPaper[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState<1 | 2 | 'all'>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedExamType, setSelectedExamType] = useState<ExamType | 'all'>('all');

  useEffect(() => {
    if (initialQuery) {
      performSearch(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (searchQuery.trim()) {
      performSearch(searchQuery);
    }
  }, [selectedSemester, selectedYear, selectedExamType]);

  async function performSearch(query: string) {
    if (!query.trim()) return;

    setIsLoading(true);
    try {
      // Search papers by title
      let titleQuery = supabase
        .from('exam_papers')
        .select('*, course:courses(*, department:departments(*, faculty:faculties(*)))')
        .ilike('title', `%${query}%`);

      if (selectedYear !== 'all') {
        titleQuery = titleQuery.eq('year', parseInt(selectedYear));
      }

      if (selectedSemester !== 'all') {
        titleQuery = titleQuery.eq('semester', selectedSemester);
      }

      if (selectedExamType !== 'all') {
        titleQuery = titleQuery.eq('exam_type', selectedExamType);
      }

      // Search courses by code to get matching course IDs
      let courseQuery = supabase
        .from('courses')
        .select('id')
        .ilike('code', `%${query}%`);

      const [titleResult, courseResult] = await Promise.all([titleQuery, courseQuery]);

      if (titleResult.error) throw titleResult.error;
      if (courseResult.error) throw courseResult.error;

      // Get papers for courses matching the code
      const matchingCourseIds = courseResult.data?.map((c) => c.id) || [];
      let papersByCourse: ExamPaper[] = [];

      if (matchingCourseIds.length > 0) {
        let coursePaperQuery = supabase
          .from('exam_papers')
          .select('*, course:courses(*, department:departments(*, faculty:faculties(*)))')
          .in('course_id', matchingCourseIds);

        if (selectedYear !== 'all') {
          coursePaperQuery = coursePaperQuery.eq('year', parseInt(selectedYear));
        }

        if (selectedSemester !== 'all') {
          coursePaperQuery = coursePaperQuery.eq('semester', selectedSemester);
        }

        if (selectedExamType !== 'all') {
          coursePaperQuery = coursePaperQuery.eq('exam_type', selectedExamType);
        }

        const { data: coursePapers, error: coursePaperError } = await coursePaperQuery.order('uploaded_at', { ascending: false });
        if (coursePaperError) throw coursePaperError;
        papersByCourse = coursePapers || [];
      }

      // Combine and deduplicate results
      const titlePapers = titleResult.data || [];
      const allPapers = [...titlePapers, ...papersByCourse];
      const uniquePapers = allPapers.filter(
        (paper, index, self) => index === self.findIndex((p) => p.id === paper.id)
      );

      // Sort by uploaded_at descending
      uniquePapers.sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime());

      setResults(uniquePapers.slice(0, 50));
    } catch (error) {
      console.error('Error searching:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(searchQuery);
  };

  const availableYears = Array.from(new Set(results.map((r) => r.year).filter(Boolean))).sort((a, b) => b - a);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-gradient-to-br from-blue-600 to-blue-800 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold mb-6">Search Exam Papers</h1>

          <form onSubmit={handleSearch}>
            <div className="relative max-w-2xl">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by course code, paper title, or keywords..."
                className="w-full pl-12 pr-4 py-4 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-300 shadow-lg"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
              >
                Search
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Filters Sidebar */}
          <div className="lg:w-64 flex-shrink-0">
            <div className="bg-white rounded-xl p-5 border border-gray-200 sticky top-20">
              <h3 className="font-semibold text-gray-900 mb-4">Filters</h3>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Semester</label>
                  <select
                    value={selectedSemester}
                    onChange={(e) => setSelectedSemester(e.target.value === 'all' ? 'all' : parseInt(e.target.value) as 1 | 2)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Semesters</option>
                    <option value={1}>Semester 1</option>
                    <option value={2}>Semester 2</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Years</label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Years</option>
                    {availableYears.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Exam Type</label>
                  <select
                    value={selectedExamType}
                    onChange={(e) => setSelectedExamType(e.target.value === 'all' ? 'all' : (e.target.value as ExamType))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">All Types</option>
                    {Object.entries(EXAM_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="flex-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
              </div>
            ) : results.length === 0 ? (
              <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
                <Search className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">
                  {searchQuery ? 'No results found. Try different keywords.' : 'Enter a search term to find exam papers.'}
                </p>
              </div>
            ) : (
              <>
                <div className="mb-4 text-sm text-gray-600">
                  Found <span className="font-semibold text-gray-900">{results.length}</span> exam papers
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {results.map((paper) => (
                    <div
                      key={paper.id}
                      className="bg-white rounded-xl p-5 border border-gray-100 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center flex-shrink-0">
                          <FileText className="w-6 h-6 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-gray-900 line-clamp-2">{paper.title}</h3>
                          <p className="text-sm text-gray-500 mt-0.5">
                            {paper.course?.code} - {paper.course?.name}
                          </p>
                          {paper.course?.department && (
                            <button
                              onClick={() => onNavigate('faculty', { facultyId: paper.course?.department?.faculty_id })}
                              className="flex items-center gap-1 mt-1 text-xs text-gray-400 hover:text-gray-600"
                            >
                              <Building2 className="w-3 h-3" />
                              {paper.course.department.name}
                            </button>
                          )}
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
                              Download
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
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
