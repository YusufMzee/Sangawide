import { useEffect, useState } from 'react';
import { LogIn, Eye, EyeOff, Lock, Mail, UserPlus, KeyRound, ArrowLeft, User, ChevronDown, ShieldCheck, RefreshCw } from 'lucide-react';
import { adminLogin, adminSignup, adminResetPassword, sendVerificationCode, verifyEmail, isValidMzuniEmail } from '../lib/auth';
import { supabase } from '../lib/supabase';
import type { Faculty, Department } from '../types';

type View = 'login' | 'signup' | 'forgot' | 'verify';

interface LoginPageProps {
  onNavigate: (page: string) => void;
}

const TITLES = ['Mr.', 'Mrs.', 'Ms.', 'Eng.', 'Dr.', 'Prof.'];

export default function LoginPage({ onNavigate }: LoginPageProps) {
  const [view, setView] = useState<View>('login');

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Signup state
  const [signupName, setSignupName] = useState('');
  const [signupTitle, setSignupTitle] = useState('');
  const [signupFaculty, setSignupFaculty] = useState('');
  const [signupDept, setSignupDept] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupConfirm, setSignupConfirm] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [signupLoading, setSignupLoading] = useState(false);

  // Verification state
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyResendLoading, setVerifyResendLoading] = useState(false);
  const [devCode, setDevCode] = useState<string | undefined>(undefined);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotConfirm, setForgotConfirm] = useState('');
  const [showForgotPw, setShowForgotPw] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  // Faculty/department data for signup
  const [faculties, setFaculties] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  useEffect(() => {
    supabase.from('faculties').select('*').order('name').then(({ data, error }) => {
      if (error) { console.error('Failed to load faculties:', error.message); return; }
      if (data) setFaculties(data);
    });
    supabase.from('departments').select('*').order('name').then(({ data, error }) => {
      if (error) { console.error('Failed to load departments:', error.message); return; }
      if (data) setDepartments(data);
    });
  }, []);

  const filteredDepts = departments.filter((d) => d.faculty_id === signupFaculty);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!loginEmail.trim()) {
      setLoginError('Please enter your email address.');
      return;
    }
    setLoginLoading(true);
    try {
      const result = await adminLogin(loginEmail, loginPassword);
      if (result.success) {
        onNavigate('admin');
      } else {
        setLoginError(result.error || 'Login failed.');
      }
    } catch {
      setLoginError('An unexpected error occurred.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    if (!signupTitle) { setSignupError('Please select a title.'); return; }
    if (!signupName.trim()) { setSignupError('Please enter your full name.'); return; }
    if (!signupFaculty) { setSignupError('Please select a faculty.'); return; }
    if (!signupDept) { setSignupError('Please select a department.'); return; }
    if (!signupEmail.trim()) { setSignupError('Please enter your institutional email.'); return; }
    if (!isValidMzuniEmail(signupEmail)) {
      setSignupError('Email must be an institutional Mzuzu University address ending with @mzuni.ac.mw');
      return;
    }
    if (signupPassword.length < 8) { setSignupError('Password must be at least 8 characters.'); return; }
    if (signupPassword !== signupConfirm) { setSignupError('Passwords do not match.'); return; }

    setSignupLoading(true);
    try {
      const result = await adminSignup({
        name: signupName,
        title: signupTitle,
        faculty_id: signupFaculty,
        department_id: signupDept,
        email: signupEmail,
        password: signupPassword,
      });
      if (result.success) {
        // Send verification code
        const sent = await sendVerificationCode(signupEmail);
        if (sent.code) setDevCode(sent.code);
        setView('verify');
      } else {
        setSignupError(result.error || 'Signup failed.');
      }
    } catch {
      setSignupError('An unexpected error occurred.');
    } finally {
      setSignupLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError('');
    if (!verifyCode.trim()) { setVerifyError('Please enter the verification code.'); return; }

    setVerifyLoading(true);
    try {
      const result = await verifyEmail(signupEmail, verifyCode);
      if (result.success) {
        setSignupSuccess(true);
        setView('signup');
      } else {
        setVerifyError(result.error || 'Verification failed.');
      }
    } catch {
      setVerifyError('An unexpected error occurred.');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleResendCode = async () => {
    setVerifyError('');
    setVerifyResendLoading(true);
    try {
      const sent = await sendVerificationCode(signupEmail);
      if (sent.success) {
        if (sent.code) setDevCode(sent.code);
        setVerifyCode('');
      } else {
        setVerifyError(sent.error || 'Failed to resend code.');
      }
    } catch {
      setVerifyError('An unexpected error occurred.');
    } finally {
      setVerifyResendLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    if (!forgotEmail.trim()) { setForgotError('Please enter your registered email.'); return; }
    if (forgotNewPw.length < 8) { setForgotError('New password must be at least 8 characters.'); return; }
    if (forgotNewPw !== forgotConfirm) { setForgotError('Passwords do not match.'); return; }

    setForgotLoading(true);
    try {
      const result = await adminResetPassword(forgotEmail, forgotNewPw);
      if (result.success) {
        setForgotSuccess(true);
      } else {
        setForgotError(result.error || 'Reset failed.');
      }
    } catch {
      setForgotError('An unexpected error occurred.');
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#070f24] via-[#0b1d3f] to-[#0a3347] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-[#0c1834]/95 rounded-3xl shadow-2xl shadow-black/40 border border-white/10 overflow-hidden backdrop-blur">
          {/* Header */}
          <div className="px-8 pt-8">
            <div className="w-12 h-12 rounded-xl overflow-hidden shadow-md mb-6 mx-auto">
              <img src="/logo.png" alt="Mzuzu University" className="w-full h-full object-contain bg-white" />
            </div>
            <p className="text-xs text-slate-300 tracking-wide mb-6 text-center">Administrator</p>
            <h1 className="text-3xl font-bold text-white leading-tight">
              {view === 'login' ? 'Welcome Back!' : view === 'signup' ? 'Create Account' : view === 'verify' ? 'Verify Email' : 'Reset Password'}
            </h1>
           
          </div>

          <div className="px-8 py-7">
            {/* ── LOGIN VIEW ── */}
            {view === 'login' && (
              <>
                <p className="text-sm text-slate-300 mb-5">
                  Sign in to upload and manage exam papers.
                </p>
                {loginError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{loginError}</div>
                )}
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1">Email ID</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input type="email" value={loginEmail} onChange={(e) => setLoginEmail(e.target.value)} required
                        placeholder="Your email"
                        className="w-full pl-10 pr-4 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                    </div>
                    
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input type={showLoginPw ? 'text' : 'password'} value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} required
                        placeholder="Enter your password"
                        className="w-full pl-10 pr-10 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                      <button type="button" onClick={() => setShowLoginPw(!showLoginPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {showLoginPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="text-right">
                    <button type="button" onClick={() => { setView('forgot'); setForgotError(''); setForgotSuccess(false); }}
                      className="text-sm text-teal-300 hover:text-teal-200 font-medium">
                      Forgot password?
                    </button>
                  </div>

                  <button type="submit" disabled={loginLoading}
                    className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
                    {loginLoading
                      ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      : <><LogIn className="w-4 h-4" /> Sign In</>}
                  </button>
                </form>

                <div className="mt-5 pt-5 border-t border-white/10 text-center">
                  <p className="text-sm text-slate-300 mb-3">Don't have an account?</p>
                  <button onClick={() => { setView('signup'); setSignupError(''); setSignupSuccess(false); }}
                    className="w-full py-2.5 border border-teal-400/50 text-teal-200 rounded-xl font-semibold hover:bg-white/5 transition-colors flex items-center justify-center gap-2 text-sm">
                    <UserPlus className="w-4 h-4" /> Create Account
                  </button>
                </div>
              </>
            )}

            {/* ── SIGNUP VIEW ── */}
            {view === 'signup' && (
              <>
                <button onClick={() => setView('login')} className="flex items-center gap-1 text-sm text-slate-300 hover:text-slate-200 mb-4">
                  <ArrowLeft className="w-4 h-4" /> Back to login
                </button>

                {signupSuccess ? (
                  <div className="text-center py-6">
                    <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <ShieldCheck className="w-7 h-7 text-green-600" />
                    </div>
                    <h3 className="font-semibold text-white mb-2">Email Verified!</h3>
                    <p className="text-sm text-slate-300 mb-5">Your email has been verified successfully. You can now sign in with your email and password.</p>
                    <button onClick={() => { setView('login'); setSignupSuccess(false); setSignupEmail(''); setSignupPassword(''); setSignupConfirm(''); setVerifyCode(''); setDevCode(undefined); }}
                      className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 text-sm flex items-center justify-center gap-2">
                      <LogIn className="w-4 h-4" /> Go to Login
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm text-slate-300 mb-4">All fields are required.</p>
                    {signupError && (
                      <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{signupError}</div>
                    )}
                    <form onSubmit={handleSignup} className="space-y-3">
                      <div className="grid grid-cols-5 gap-2">
                        <div className="col-span-2">
                          <label className="block text-xs font-medium text-slate-200 mb-1">Title</label>
                          <div className="relative">
                            <select value={signupTitle} onChange={(e) => setSignupTitle(e.target.value)}
                              className="w-full appearance-none pl-3 pr-7 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm bg-white">
                              <option value="">Title…</option>
                              {TITLES.map((t) => <option key={t} value={t}>{t}</option>)}
                            </select>
                            <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                          </div>
                        </div>
                        <div className="col-span-3">
                          <label className="block text-xs font-medium text-slate-200 mb-1">Full Name</label>
                          <div className="relative">
                            <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input type="text" value={signupName} onChange={(e) => setSignupName(e.target.value)}
                              placeholder=" e.g., Yusuf Mzee"
                              className="w-full pl-9 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Faculty</label>
                        <div className="relative">
                          <select value={signupFaculty} onChange={(e) => { setSignupFaculty(e.target.value); setSignupDept(''); }}
                            className="w-full appearance-none pl-3 pr-7 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm bg-white">
                            <option value="">Select faculty…</option>
                            {faculties.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                          </select>
                          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Department</label>
                        <div className="relative">
                          <select value={signupDept} onChange={(e) => setSignupDept(e.target.value)}
                            disabled={!signupFaculty}
                            className="w-full appearance-none pl-3 pr-7 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm bg-white disabled:opacity-50 disabled:cursor-not-allowed">
                            <option value="">Select department…</option>
                            {filteredDepts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                          </select>
                          <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-400 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Email</label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type="email" value={signupEmail} onChange={(e) => setSignupEmail(e.target.value)}
                            placeholder="e.g., you@mzuni.ac.mw"
                            className="w-full pl-10 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                        </div>
                       
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Password <span className="text-gray-400 font-normal"></span></label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type={showSignupPw ? 'text' : 'password'} value={signupPassword} onChange={(e) => setSignupPassword(e.target.value)}
                            placeholder="Create a password"
                            className="w-full pl-10 pr-10 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                          <button type="button" onClick={() => setShowSignupPw(!showSignupPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            {showSignupPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-200 mb-1">Confirm Password</label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type="password" value={signupConfirm} onChange={(e) => setSignupConfirm(e.target.value)}
                            placeholder="Repeat your password"
                            className="w-full pl-10 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                        </div>
                      </div>

                      <button type="submit" disabled={signupLoading}
                        className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm mt-1">
                        {signupLoading
                          ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          : <><UserPlus className="w-4 h-4" /> Create Account</>}
                      </button>
                    </form>
                  </>
                )}
              </>
            )}

            {/* ── VERIFY EMAIL VIEW ── */}
            {view === 'verify' && (
              <>
                <button onClick={() => setView('login')} className="flex items-center gap-1 text-sm text-slate-300 hover:text-slate-200 mb-4">
                  <ArrowLeft className="w-4 h-4" /> Back to login
                </button>

                <div className="text-center mb-5">
                  <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <ShieldCheck className="w-7 h-7 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-white mb-1">Verify Your Email</h3>
                  <p className="text-sm text-slate-300">
                    We sent a 6-digit verification code to<br />
                    <span className="font-medium text-slate-200">{signupEmail}</span>
                  </p>
                </div>

                {devCode && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800 text-center">
                    <span className="font-semibold">Development mode:</span> Your code is <span className="font-bold tracking-wider">{devCode}</span>
                  </div>
                )}

                {verifyError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{verifyError}</div>
                )}

                <form onSubmit={handleVerify} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-200 mb-1">Verification Code</label>
                    <input
                      type="text"
                      value={verifyCode}
                      onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit code"
                      className="w-full px-4 py-3 border-0 bg-slate-100 text-slate-900 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-center text-2xl tracking-widest font-bold"
                      inputMode="numeric"
                      maxLength={6}
                    />
                  </div>

                  <button type="submit" disabled={verifyLoading}
                    className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
                    {verifyLoading
                      ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      : <><ShieldCheck className="w-4 h-4" /> Verify Email</>}
                  </button>
                </form>

                <div className="mt-4 text-center">
                  <button onClick={handleResendCode} disabled={verifyResendLoading}
                    className="text-sm text-teal-300 hover:text-teal-200 font-medium flex items-center justify-center gap-2 mx-auto disabled:opacity-50">
                    {verifyResendLoading
                      ? <span className="w-3 h-3 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin" />
                      : <><RefreshCw className="w-3 h-3" /> Resend Code</>}
                  </button>
                </div>
              </>
            )}

            {/* ── FORGOT PASSWORD VIEW ── */}
            {view === 'forgot' && (
              <>
                <button onClick={() => setView('login')} className="flex items-center gap-1 text-sm text-slate-300 hover:text-slate-200 mb-4">
                  <ArrowLeft className="w-4 h-4" /> Back to login
                </button>

                {forgotSuccess ? (
                  <div className="text-center py-6">
                    <div className="w-14 h-14 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                      <KeyRound className="w-7 h-7 text-green-600" />
                    </div>
                    <h3 className="font-semibold text-white mb-2">Password Reset!</h3>
                    <p className="text-sm text-slate-300 mb-5">Your password has been updated. You can now sign in with your new password.</p>
                    <button onClick={() => { setView('login'); setForgotSuccess(false); }}
                      className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 text-sm flex items-center justify-center gap-2">
                      <LogIn className="w-4 h-4" /> Go to Login
                    </button>
                  </div>
                ) : (
                  <>
                   
                    {forgotError && (
                      <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{forgotError}</div>
                    )}
                    <form onSubmit={handleForgot} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-slate-200 mb-1">Registered Email ID</label>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} required
                            placeholder="e.g., you@mzuni.ac.mw"
                            className="w-full pl-10 pr-4 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-200 mb-1">New Password</label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type={showForgotPw ? 'text' : 'password'} value={forgotNewPw} onChange={(e) => setForgotNewPw(e.target.value)} required
                            placeholder="Create a new password"
                            className="w-full pl-10 pr-10 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                          <button type="button" onClick={() => setShowForgotPw(!showForgotPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                            {showForgotPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-200 mb-1">Confirm New Password</label>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                          <input type="password" value={forgotConfirm} onChange={(e) => setForgotConfirm(e.target.value)} required
                            placeholder="Repeat your new password"
                            className="w-full pl-10 pr-3 py-2.5 border-0 bg-slate-100 text-slate-900 placeholder:text-slate-400 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-400 text-sm" />
                        </div>
                      </div>
                      <button type="submit" disabled={forgotLoading}
                        className="w-full py-2.5 bg-gradient-to-r from-blue-600 to-teal-400 text-white rounded-xl font-semibold shadow-lg shadow-blue-900/40 hover:brightness-110 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
                        {forgotLoading
                          ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          : <><KeyRound className="w-4 h-4" /> Reset Password</>}
                      </button>
                    </form>
                  </>
                )}
              </>
            )}

            <button type="button" onClick={() => onNavigate('home')}
              className="w-full mt-5 pt-4 border-t border-white/10 text-slate-300 text-sm font-medium hover:text-slate-200 transition-colors">
              Back to Home
            </button>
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
