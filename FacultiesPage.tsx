import { useEffect, useState } from 'react';
import { Search, ChevronRight, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { Faculty } from '../types';

interface FacultiesPageProps {
  onNavigate: (page: string, data?: Record<string, unknown>) => void;
}

export default function FacultiesPage({ onNavigate }: FacultiesPageProps) {
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [filteredFaculties, setFilteredFaculties] = useState<Faculty[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchFaculties();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredFaculties(faculties);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredFaculties(
        faculties.filter(
          (f) =>
            f.name.toLowerCase().includes(query) ||
            f.description?.toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, faculties]);

  async function fetchFaculties() {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('faculties')
        .select('*')
        .order('name');

      if (error) throw error;
      setFaculties(data || []);
      setFilteredFaculties(data || []);
    } catch (error) {
      console.error('Error fetching faculties:', error);
    } finally {
      setIsLoading(false);
    }
  }

  const facultyColors = [
    'from-blue-500 to-blue-600',
    'from-emerald-500 to-emerald-600',
    'from-amber-500 to-amber-600',
    'from-rose-500 to-rose-600',
    'from-indigo-500 to-indigo-600',
    'from-cyan-500 to-cyan-600',
    'from-orange-500 to-orange-600',
    'from-teal-500 to-teal-600',
  ];

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">All Faculties</h1>
          <p className="text-gray-600">Browse departments and courses across all faculties</p>

          <div className="mt-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search faculties..."
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
          </div>
        ) : filteredFaculties.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">No faculties found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFaculties.map((faculty, idx) => (
              <button
                key={faculty.id}
                onClick={() => onNavigate('faculty', { facultyId: faculty.id })}
                className="group bg-white rounded-xl overflow-hidden border border-gray-100 hover-lift text-left"
              >
                <div className={`h-2 bg-gradient-to-r ${facultyColors[idx % facultyColors.length]}`} />
                <div className="p-6">
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-14 h-14 rounded-xl bg-gradient-to-br ${facultyColors[idx % facultyColors.length]} flex items-center justify-center text-white font-bold text-xl`}
                    >
                      {faculty.name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h2 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                        {faculty.name}
                      </h2>
                      <p className="text-sm text-gray-500 mt-0.5 line-clamp-1">
                        {faculty.description || 'View departments'}
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-blue-600 transition-colors" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
