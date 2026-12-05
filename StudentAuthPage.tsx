import { useEffect, useState } from 'react';
import {
  LogIn, Eye, EyeOff, Lock, Mail, UserPlus, ArrowLeft,
  AlertCircle, ShieldCheck, RefreshCw, User, Phone, BookOpen, ChevronDown,
  KeyRound, CheckCircle2,
} from 'lucide-react';
import { useStudentAuth } from '../lib/student-auth';

interface StudentAuthPageProps {
  onNavigate: (page: string) => void;
}

type View = 'login' | 'signup' | 'verify' | 'success' | 'forgot' | 'reset';

const LEVELS = [1, 2, 3, 4, 5];

export default function StudentAuthPage({ onNavigate }: StudentAuthPageProps) {
  const { signIn, signUp, resendOtp, signOut, requestPasswordReset, updatePassword, isPasswordRecovery } = useStudentAuth();
  const [view, setView] = useState<View>('login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);

  // Profile fields
  const [fullName, setFullName] = useState('');
  const [program, setProgram] = useState('');
  const [level, setLevel] = useState<number | ''>('');
  const [phone, setPhone] = useState('');

  // Email confirmation
  const [verifyResendLoading, setVerifyResendLoading] = useState(false);

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotPw, setForgotPw] = useState('');
  const [forgotConfirm, setForgotConfirm] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);

  useEffect(() => {
    if (isPasswordRecovery) {
      setError('');
      setView('reset');
    }
  }, [isPasswordRecovery]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }

    setLoading(true);
    try {
      const result = await signIn(email.trim(), password);
      if (result.error) {
        setError(result.error);
      } else {
        onNavigate('home');
      }
    } catch {
      setError('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) { setError('Please enter your full name.'); return; }
    if (!program.trim()) { setError('Please enter your program of study.'); return; }
    if (!level) { setError('Please select your level of study.'); return; }
    if (!phone.trim()) { setError('Please enter your phone number.'); return; }
    if (!email.trim()) { setError('Please enter your email.'); return; }
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }

    setLoading(true);
    try {
      const result = await signUp(email.trim(), password, {
        full_name: fullName.trim(),
        program_of_study: program.trim(),
        level: level as number,
        phone: phone.trim(),
      });
      if (result.error) {
        setError(result.error);
      } else {
        setPassword('');
        setConfirmPassword('');
        setView('login');
        setNotice('Account created. You can now sign in.');
      }
    } catch {
      setError('An unexpected error occurred.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setError('');
    setVerifyResendLoading(true);
    try {
      const result = await resendOtp(email.trim());
      if (result.error) {
        setError(result.error || 'Failed to resend code.');
      }
    } catch {
      setError('An unexpected error occurred.');
    } finally {
      setVerifyResendLoading(false);
    }
  };

  const handleBackToLogin = async () => {
    await signOut();
    setEmail('');
    setPassword('');
    setError('');
    setView('login');
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!forgotEmail.trim()) { setError('Please enter your email.'); return; }

    setForgotLoading(true);
    try {
      const result = await requestPasswordReset(forgotEmail.trim());
      if (result.error) {
        setError(result.error);
      } else {
        setForgotSuccess(true);
      }
    } catch {
      setError('An unexpected error occurred.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (forgotPw.length < 6) { setError('Password must be at least 6 characters.'); return; }
    if (forgotPw !== forgotConfirm) { setError('Passwords do not match.'); return; }

    setForgotLoading(true);
    try {
      const result = await updatePassword(forgotPw);
      if (result.error) setError(result.error);
      else {
        setForgotSuccess(true);
        setView('forgot');
      }
    } catch {
      setError('We could not update your password. Please request a new reset email.');
    } finally {
      setForgotLoading(false);
    }
  };

  const headerTitle = () => {
    switch (view) {
      case 'login': return 'Welcome Back!';
      case 'signup': return 'Create Account';
      case 'verify': return 'Check Your Email';
      case 'success': return 'Email Verified!';
      case 'forgot': return 'Reset Password';
      case 'reset': return 'Choose a New Password';
    }
  };

  const headerSubtitle = () => {
    switch (view) {
      case 'login': return 'Sign in to your account';
      case 'signup': return 'Fill in your details to get started';
      case 'verify': return 'Click the confirmation link we sent you';
      case 'success': return 'You can now sign in to your account';
      case 'forgot': return 'We will email you a secure reset link';
      case 'reset': return 'Enter and confirm your new password';
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#070f24] via-[#0b1d3f] to-[#0a3347] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-[#0c1834]/95 rounded-3xl shadow-2xl shadow-black/40 border border-white/10 overflow-hidden backdrop-blur">
          <div className="px-8 pt-8">
            <div className="w-12 h-12 rounded-xl overflow-hidden shadow-md mb-6 mx-auto">
              <img src="/logo.png" alt="Mzuzu University" className="w-full h-full object-contain bg-white" />
            </div>
            <p className="text-xs text-slate-300 tracking-wide mb-6 text-center">SANGAWIDE</p>
            <h1 className="text-3xl font-bold text-white leading-tight">{headerTitle()}</h1>
            <p className="text-sm text-slate-300 mt-2">{headerSubtitle()}</p>
          </div>

          <div className="px-8 py-7">
            {/* ── SUCCESS VIEW ── */}
            {view === 'success' && (
              <div className="text-center py-6">
                <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <ShieldCheck className="w-7 h-7 text-green-600" />
                </div>
                <h3 className="font-semibold text-white mb-2">Email Verified Successfully!</h3>
                <p className="text-sm text-slate-300 mb-5">
                  Your account has been verified. You can now sign in and register your courses.
                </p>
                <button
                  onClick={() => {
                    setView('login');
                    setPassword('');
                    setConfirmPassword('');
                  }}
                  className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 text-sm flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" /> Go to Sign In
                </button>
              </div>
            )}

            {/* ── VERIFY VIEW ── */}
            {view === 'verify' && (
              <div className="text-center py-5">
                <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Mail className="w-7 h-7 text-blue-600" />
                </div>
                <h3 className="font-semibold text-white mb-2">Check your inbox</h3>
                <p className="text-sm text-slate-300 mb-2">
                  We sent a confirmation link to
                </p>
                <p className="font-medium text-slate-200 mb-5">{email}</p>
                <p className="text-sm text-slate-300 mb-5">
                  Click the link in that email to verify your account, then return here to sign in.
                </p>
                {error && <p className="mb-4 text-sm text-red-700">{error}</p>}
                <button
                  onClick={handleResendCode}
                  disabled={verifyResendLoading}
                  className="w-full py-2.5 border border-teal-400/50 text-teal-200 rounded-xl font-semibold hover:bg-white/5 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                >
                  {verifyResendLoading
                    ? <span className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
                    : <><RefreshCw className="w-4 h-4" /> Resend confirmation email</>}
                </button>
                <button onClick={handleBackToLogin} className="mt-4 text-sm text-slate-300 hover:text-slate-200">
                  Back to sign in
                </button>
              </div>
            )}

            {/* ── FORGOT PASSWORD VIEW ── */}
            {view === 'forgot' && (
              <>
                <button onClick={() => { setView('login'); setError(''); setForgotSuccess(false); }} className="flex items-center gap-1 text-sm text-slate-300 hover:text-slate-200 mb-4">
                  <ArrowLeft className="w-4 h-4" /> Back to login
                </button>
                {forgotSuccess ? (
                  <div className="text-center py-6">
                    <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-7 h-7 text-green-600" />
                    </div>
                    <h3 className="font-semibold text-white mb-2">Check your email</h3>
                    <p className="text-sm text-slate-300 mb-5">If an account exists for that address, we sent a secure password reset link.</p>
                    <button onClick={() => { setView('login'); setForgotSuccess(false); setForgotEmail(''); }} className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 text-sm flex items-center justify-center gap-2">
                      <LogIn className="w-4 h-4" /> Go to Sign In
                    </button>
                  </div>
                ) : (
                  <>
                    {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2"><AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /><span>{error}</span></div>}
                    <form onSubmit={handleForgot} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-200 mb-1">Email</label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required placeholder="Email ID" className="w-full pl-10 pr-4 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                        </div>
                      </div>
                      <button type="submit" disabled={forgotLoading} className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
                        {forgotLoading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><KeyRound className="w-4 h-4" /> Email Reset Link</>}
                      </button>
                    </form>
                  </>
                )}
              </>
            )}

            {/* ── NEW PASSWORD VIEW ── */}
            {view === 'reset' && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2"><AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /><span>{error}</span></div>}
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1">New Password</label>
                  <input type="password" value={forgotPw} onChange={(e) => setForgotPw(e.target.value)} required placeholder="Create a new password" className="w-full px-4 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-200 mb-1">Confirm New Password</label>
                  <input type="password" value={forgotConfirm} onChange={(e) => setForgotConfirm(e.target.value)} required placeholder="Repeat your new password" className="w-full px-4 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                </div>
                <button type="submit" disabled={forgotLoading} className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
                  {forgotLoading ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <><KeyRound className="w-4 h-4" /> Update Password</>}
                </button>
              </form>
            )}

            {/* ── LOGIN / SIGNUP VIEWS ── */}
            {(view === 'login' || view === 'signup') && (
              <>
                {notice && (
                  <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{notice}</span>
                  </div>
                )}
                {error && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                {view === 'login' ? (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-1">Email</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          placeholder="Your email"
                          className="w-full pl-10 pr-4 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-200 mb-1">Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type={showPw ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          placeholder="Enter your password"
                          className="w-full pl-10 pr-10 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw(!showPw)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="text-right">
                      <button
                        type="button"
                        onClick={() => { setView('forgot'); setError(''); setForgotSuccess(false); }}
                        className="text-sm text-teal-300 hover:text-teal-200 font-medium"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm"
                    >
                      {loading
                        ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        : <><LogIn className="w-4 h-4" /> Sign In</>}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSignup} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1">Full Name</label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                          placeholder="e.g.,  Yusuf Mzee"
                          className="w-full pl-9 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1">Program</label>
                      <div className="relative">
                        <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={program}
                          onChange={(e) => setProgram(e.target.value)}
                          required
                          placeholder="e.g., Physics and Electronics"
                          className="w-full pl-9 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Level</label>
                        <div className="relative">
                          <select
                            value={level}
                            onChange={(e) => setLevel(e.target.value ? parseInt(e.target.value) : '')}
                            required
                            className="w-full appearance-none pl-3 pr-7 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm bg-white"
                          >
                            <option value="">Select…</option>
                            {LEVELS.map((l) => (
                              <option key={l} value={l}>Level {l}</option>
                            ))}
                          </select>
                          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Phone</label>
                        <div className="relative">
                          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input
                            type="tel"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            required
                            placeholder="e.g.,  +265 994 ..."
                            className="w-full pl-9 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1">Email ID</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          placeholder="reg#@my.mzuni.ac.mw"
                          className="w-full pl-10 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type={showPw ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          placeholder="Create a password"
                          className="w-full pl-10 pr-10 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPw(!showPw)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                        >
                          {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1">Confirm Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          placeholder="Repeat your password"
                          className="w-full pl-10 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm mt-1"
                    >
                      {loading
                        ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        : <><UserPlus className="w-4 h-4" /> Create Account</>}
                    </button>
                  </form>
                )}

                <div className="mt-5 pt-5 border-t border-white/10 text-center">
                  {view === 'login' ? (
                    <p className="text-sm text-slate-300 mb-3">Don't have an account?</p>
                  ) : (
                    <p className="text-sm text-slate-300 mb-3">Already have an account?</p>
                  )}
                  <button
                    onClick={() => {
                      setView(view === 'login' ? 'signup' : 'login');
                      setError('');
                      setNotice('');
                      setPassword('');
                      setConfirmPassword('');
                    }}
                    className="w-full py-2.5 border border-teal-400/50 text-teal-200 rounded-xl font-semibold hover:bg-white/5 transition-colors flex items-center justify-center gap-2 text-sm"
                  >
                    {view === 'login'
                      ? <><UserPlus className="w-4 h-4" /> Create Account</>
                      : <><LogIn className="w-4 h-4" /> Sign In</>}
                  </button>
                </div>

                {view === 'login' && (
                  <div className="mt-3 text-center">
                    <button
                      onClick={() => onNavigate('login')}
                      className="text-sm text-slate-300 hover:text-slate-200 font-medium"
                    >
                      Admin
                    </button>
                  </div>
                )}
              </>
            )}
<div className="mt-5 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <ShieldCheck className="w-5 h-5 text-teal-300 flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-white">Secure Access</p>
              <p className="text-xs text-slate-300">Your information is protected and confidential.</p>
            </div>
          </div>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-5">
          &copy; {new Date().getFullYear()} Yusuf Mzee
        </p>
      </div>
    </div>
  );
}
