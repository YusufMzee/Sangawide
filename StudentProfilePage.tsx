import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Mail, Save, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useStudentAuth } from '../lib/student-auth';

interface StudentProfilePageProps {
  onNavigate: (page: string) => void;
}

interface ProfileForm {
  full_name: string;
  program_of_study: string;
  level: number;
  phone: string;
}

const emptyProfile: ProfileForm = { full_name: '', program_of_study: '', level: 1, phone: '' };

export default function StudentProfilePage({ onNavigate }: StudentProfilePageProps) {
  const { user } = useStudentAuth();
  const [profile, setProfile] = useState<ProfileForm>(emptyProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase.from('student_profiles').select('full_name, program_of_study, level, phone').eq('user_id', user.id).maybeSingle().then(({ data, error: fetchError }) => {
      if (fetchError) setError('We could not load your profile.');
      if (data) setProfile(data as ProfileForm);
      setLoading(false);
    });
  }, [user]);

  const updateField = (field: keyof ProfileForm, value: string | number) => {
    setProfile((current) => ({ ...current, [field]: value }));
    setMessage('');
    setError('');
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user || !profile.full_name.trim() || !profile.program_of_study.trim() || !profile.phone.trim()) {
      setError('Please complete all profile fields.');
      return;
    }
    setSaving(true);
    setMessage('');
    setError('');
    const { error: saveError } = await supabase.from('student_profiles').update({
      full_name: profile.full_name.trim(),
      program_of_study: profile.program_of_study.trim(),
      level: profile.level,
      phone: profile.phone.trim(),
    }).eq('user_id', user.id);
    if (saveError) setError('We could not save your profile. Please try again.');
    else setMessage('Your profile has been updated.');
    setSaving(false);
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <section className="bg-gradient-to-br from-blue-700 to-blue-900 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
          <p className="text-blue-200 text-sm font-semibold uppercase tracking-wider">Account settings</p>
          <h1 className="text-3xl md:text-4xl font-bold mt-2">Student profile</h1>
          <p className="text-blue-100 mt-3">Keep your details current so reports and account information stay accurate.</p>
        </div>
      </section>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 text-blue-600 animate-spin" /></div> : <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="p-6 md:p-8 border-b border-gray-100 flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-100 flex items-center justify-center"><UserRound className="w-7 h-7 text-blue-600" /></div>
            <div><h2 className="text-xl font-bold text-gray-900">Your information</h2><p className="text-sm text-gray-500 mt-1 flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> {user.email}</p></div>
          </div>
          <form onSubmit={handleSubmit} className="p-6 md:p-8 space-y-5">
            {message && <div className="p-3 rounded-xl bg-green-50 border border-green-200 text-green-800 text-sm flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> {message}</div>}
            {error && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Full name</label><input value={profile.full_name} onChange={(event) => updateField('full_name', event.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" required /></div>
            <div><label className="block text-sm font-medium text-gray-700 mb-1">Program of study</label><input value={profile.program_of_study} onChange={(event) => updateField('program_of_study', event.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" required /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5"><div><label className="block text-sm font-medium text-gray-700 mb-1">Level</label><select value={profile.level} onChange={(event) => updateField('level', Number(event.target.value))} className="w-full px-4 py-3 border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">{[1, 2, 3, 4, 5].map((level) => <option key={level} value={level}>Level {level}</option>)}</select></div><div><label className="block text-sm font-medium text-gray-700 mb-1">Phone number</label><input value={profile.phone} onChange={(event) => updateField('phone', event.target.value)} className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500" required /></div></div>
            <div className="flex flex-wrap gap-3 pt-2"><button type="submit" disabled={saving} className="px-5 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"><Save className="w-4 h-4" /> {saving ? 'Saving…' : 'Save changes'}</button><button type="button" onClick={() => onNavigate('dashboard')} className="px-5 py-3 rounded-xl bg-gray-100 text-gray-700 font-semibold hover:bg-gray-200">Back to dashboard</button></div>
          </form>
        </div>}
      </main>
    </div>
  );
}
