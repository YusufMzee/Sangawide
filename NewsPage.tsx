import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, FileWarning, Send, BookOpen, Building2, UserRound, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStudentAuth } from '../lib/student-auth';

type ReportType = 'course' | 'department';

interface StudentProfileInfo {
  full_name: string;
  program_of_study: string;
  level: number;
  phone: string;
}

export default function NewsPage() {
  const { user } = useStudentAuth();
  const [reportType, setReportType] = useState<ReportType>('course');
  const [itemName, setItemName] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [profile, setProfile] = useState<StudentProfileInfo | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('student_profiles')
      .select('full_name, program_of_study, level, phone')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setProfile(data);
      });
  }, [user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess(false);

    if (!user) {
      setError('Please sign in before submitting a report.');
      return;
    }
    if (!itemName.trim() || !details.trim()) {
      setError('Please complete all fields before submitting your report.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: report, error: insertError } = await supabase
        .from('catalog_reports')
        .insert({
          reporter_name: profile?.full_name || user.email || 'Unknown',
          reporter_contact: profile?.phone || user.email || '',
          report_type: reportType,
          faculty_name: profile?.program_of_study || '',
          item_name: itemName.trim(),
          details: details.trim(),
        })
        .select('id')
        .maybeSingle();

      if (insertError || !report) {
        setError('We could not save your report. Please try again.');
        return;
      }

      setItemName('');
      setDetails('');
      setSuccess(true);
    } catch {
      setError('We could not submit your report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center flex-shrink-0">
              <FileWarning className="w-6 h-6 text-blue-100" />
            </div>
            <div>
              <p className="text-blue-200 text-sm font-semibold uppercase tracking-wider">Student support</p>
              <h1 className="text-3xl md:text-4xl font-bold mt-1">Report a catalog issue</h1>
              <p className="text-blue-100 mt-3 max-w-2xl leading-relaxed">
                Tell us about a missing or misplaced course or department so it can be corrected quickly. Your report will be sent directly to the super admin.
              </p>
            </div>
          </div>
        </div>
      </section>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-6 md:p-8">
          {/* User info auto-filled banner */}
          {profile && (
            <div className="mb-7 p-4 rounded-xl bg-blue-50 border border-blue-100 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                <UserRound className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-sm">
                <p className="font-semibold text-blue-900">{profile.full_name}</p>
                <p className="text-blue-700 mt-0.5 flex items-center gap-1">
                  <Mail className="w-3 h-3" /> {user?.email}
                </p>
                <p className="text-blue-600 mt-0.5">{profile.program_of_study} &middot; Level {profile.level} &middot; {profile.phone}</p>
                <p className="text-xs text-blue-500 mt-1">Your details are included automatically with the report.</p>
              </div>
            </div>
          )}

          <div className="mb-7">
            <h2 className="text-xl font-semibold text-gray-900">Issue details</h2>
            <p className="text-sm text-gray-500 mt-1">Just tell us what needs fixing — your information is already attached.</p>
          </div>

          {success && (
            <div className="mb-6 p-4 rounded-xl border border-green-200 bg-green-50 text-green-800 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 mt-0.5 flex-shrink-0 text-green-600" />
              <div>
                <p className="font-semibold">Report submitted successfully</p>
                <p className="text-sm mt-1">Thank you. Your report is now available in the padministration's panel for action.</p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="report-type" className="block text-sm font-medium text-gray-700 mb-2">What needs correction?</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setReportType('course')}
                  className={`flex items-center gap-2 px-4 py-3 rounded-xl border-2 text-sm font-medium transition-colors ${
                    reportType === 'course'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <BookOpen className="w-4 h-4" /> A course
                </button>
                <button
                  type="button"
                  onClick={() => setReportType('department')}
                  className={`flex items-center gap-2 px-4 py-3 rounded-xl border-2 text-sm font-medium transition-colors ${
                    reportType === 'department'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Building2 className="w-4 h-4" /> A department
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="item-name" className="block text-sm font-medium text-gray-700 mb-2">
                {reportType === 'course' ? 'Course name or code' : 'Department name'}
              </label>
              <input
                id="item-name"
                value={itemName}
                onChange={(event) => setItemName(event.target.value)}
                required
                placeholder={reportType === 'course' ? 'e.g., PHYS 1101' : 'e.g., Physics'}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>

            <div>
              <label htmlFor="report-details" className="block text-sm font-medium text-gray-700 mb-2">What is wrong?</label>
              <textarea
                id="report-details"
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                required
                rows={5}
                placeholder="Explain whether it is missing, misplaced, or shown under the wrong faculty or department."
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSubmitting ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Send className="w-4 h-4" />}
              {isSubmitting ? 'Submitting report…' : 'Submit report'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
