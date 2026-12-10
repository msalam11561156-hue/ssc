import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Trash2 } from 'lucide-react';
import { FAST_BACKDROP_FADE, FAST_MODAL_FLIP } from '../utils/flipAnimation';
import {
  SystemAdminPromptRequest,
  getSavedSystemAdminPasswordHash,
  hashSystemAdminPassword,
  saveSystemAdminPassword,
  settleActiveSystemAdminPrompt,
  subscribeSystemAdminPrompt,
} from '../utils/systemAdminPassword';

export const SystemAdminPasswordPrompt: React.FC = () => {
  const [request, setRequest] = useState<SystemAdminPromptRequest | null>(null);
  const [mode, setMode] = useState<'setup' | 'confirm' | 'change'>('confirm');
  const [passwordInput, setPasswordInput] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    return subscribeSystemAdminPrompt((nextReq) => {
      setRequest(nextReq);
      if (nextReq) {
        const hasPassword = Boolean(getSavedSystemAdminPasswordHash());
        setMode(hasPassword ? 'confirm' : 'setup');
        setPasswordInput('');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowPassword(false);
        setErrorMsg('');
        setSuccessMsg('');
      }
    });
  }, []);

  useEffect(() => {
    if (!request) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        settleActiveSystemAdminPrompt(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [request]);

  const handleCancel = () => {
    settleActiveSystemAdminPrompt(false);
  };

  const handleSaveInitialPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) {
      setErrorMsg('يرجى إدخال كلمة مرور مدير النظام');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين');
      return;
    }
    saveSystemAdminPassword(newPassword);
    setNewPassword('');
    setConfirmPassword('');
    setPasswordInput('');
    setShowPassword(false);
    setErrorMsg('');
    setSuccessMsg('تم حفظ كلمة مرور مدير النظام بنجاح، أدخلها الآن لتأكيد الحذف.');
    setMode('confirm');
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    const savedHash = getSavedSystemAdminPasswordHash();
    if (!currentPassword.trim()) {
      setErrorMsg('يرجى إدخال كلمة المرور الحالية');
      return;
    }
    if (hashSystemAdminPassword(currentPassword) !== savedHash) {
      setErrorMsg('كلمة المرور الحالية غير صحيحة');
      return;
    }
    if (!newPassword.trim()) {
      setErrorMsg('يرجى إدخال كلمة المرور الجديدة');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمتا المرور غير متطابقتين');
      return;
    }
    saveSystemAdminPassword(newPassword);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordInput('');
    setShowPassword(false);
    setErrorMsg('');
    setSuccessMsg('تم تغيير كلمة مرور مدير النظام بنجاح.');
    setMode('confirm');
  };

  const handleConfirmDeleteAuth = (e: React.FormEvent) => {
    e.preventDefault();
    const savedHash = getSavedSystemAdminPasswordHash();
    if (!savedHash) {
      setMode('setup');
      setErrorMsg('يرجى إنشاء كلمة مرور مدير النظام أولاً');
      return;
    }
    if (!passwordInput.trim()) {
      setErrorMsg('يرجى إدخال كلمة مرور مدير النظام لتنفيذ الأمر');
      return;
    }
    if (hashSystemAdminPassword(passwordInput) !== savedHash) {
      setErrorMsg('كلمة مرور مدير النظام غير صحيحة!');
      return;
    }
    settleActiveSystemAdminPrompt(true);
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {request && (
        <div
          data-system-admin-modal="true"
          className="fixed inset-0 z-[999999] flex items-center justify-center p-4"
        >
          <motion.div
            {...FAST_BACKDROP_FADE}
            className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm"
            onClick={handleCancel}
          />
          <motion.div
            {...FAST_MODAL_FLIP}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md bg-white rounded-[28px] p-6 z-10 border-4 border-red-600 ring-4 ring-white shadow-[0_0_0_2px_#dc2626,0_25px_50px_-12px_rgba(0,0,0,0.6)]"
            dir="rtl"
          >
            {mode === 'setup' ? (
              <form onSubmit={handleSaveInitialPassword} className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-teal-50 border-2 border-slate-900 flex items-center justify-center mb-4 text-teal-700 shadow-inner">
                  <KeyRound className="w-8 h-8" />
                </div>

                <h3 className="text-xl font-black text-slate-900 mb-2">
                  كلمة مرور مدير النظام
                </h3>

                <p className="text-sm text-slate-600 mb-5 leading-relaxed">
                  قم بإنشاء كلمة مرور خاصة بمدير النظام لحماية عمليات الحذف وإعادة الضبط.
                </p>

                <div className="w-full flex flex-col gap-3 mb-4 text-right">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      كلمة مرور مدير النظام :
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="أدخل كلمة المرور..."
                        autoFocus
                        className="w-full bg-slate-50 border-2 border-slate-800 rounded-xl px-4 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      تأكيد كلمة المرور :
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="أعد إدخال كلمة المرور..."
                      className="w-full bg-slate-50 border-2 border-slate-800 rounded-xl px-4 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="w-full flex items-center gap-2 p-2.5 bg-red-50 border border-red-400 rounded-xl text-red-700 text-xs font-bold mb-4 text-right">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 w-full">
                  <div className="relative p-[3px] rounded-2xl overflow-hidden group flex-1 shadow-sm">
                    <div className="absolute inset-[-100%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,#000000_0%,#ffffff_25%,#000000_50%,#ffffff_75%,#000000_100%)] pointer-events-none" />
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="relative w-full py-3 px-4 rounded-[13px] bg-white hover:bg-slate-50 text-slate-700 font-bold transition-colors flex items-center justify-center cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className="relative p-[3px] rounded-2xl overflow-hidden group flex-1 shadow-md">
                    <div className="absolute inset-[-100%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,#000000_0%,#ffffff_25%,#000000_50%,#ffffff_75%,#000000_100%)] pointer-events-none" />
                    <button
                      type="submit"
                      className="relative w-full py-3 px-4 rounded-[13px] bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-bold transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center cursor-pointer"
                    >
                      <span>حفظ ومتابعة</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : mode === 'change' ? (
              <form onSubmit={handleChangePassword} className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-indigo-50 border-2 border-slate-900 flex items-center justify-center mb-4 text-indigo-700 shadow-inner">
                  <KeyRound className="w-8 h-8" />
                </div>

                <h3 className="text-xl font-black text-slate-900 mb-3">
                  تغيير كلمة مرور مدير النظام
                </h3>

                <div className="w-full flex flex-col gap-3 mb-4 text-right">
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      كلمة المرور الحالية :
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => {
                          setCurrentPassword(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="أدخل كلمة المرور الحالية..."
                        autoFocus
                        className="w-full bg-slate-50 border-2 border-slate-800 rounded-xl px-4 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      كلمة المرور الجديدة :
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="أدخل كلمة المرور الجديدة..."
                      className="w-full bg-slate-50 border-2 border-slate-800 rounded-xl px-4 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      تأكيد كلمة المرور الجديدة :
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="أعد إدخال كلمة المرور الجديدة..."
                      className="w-full bg-slate-50 border-2 border-slate-800 rounded-xl px-4 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="w-full flex items-center gap-2 p-2.5 bg-red-50 border border-red-400 rounded-xl text-red-700 text-xs font-bold mb-4 text-right">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 w-full">
                  <div className="relative p-[3px] rounded-2xl overflow-hidden group flex-1 shadow-sm">
                    <div className="absolute inset-[-100%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,#000000_0%,#ffffff_25%,#000000_50%,#ffffff_75%,#000000_100%)] pointer-events-none" />
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg('');
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setMode('confirm');
                      }}
                      className="relative w-full py-3 px-4 rounded-[13px] bg-white hover:bg-slate-50 text-slate-700 font-bold transition-colors flex items-center justify-center cursor-pointer"
                    >
                      رجوع
                    </button>
                  </div>

                  <div className="relative p-[3px] rounded-2xl overflow-hidden group flex-1 shadow-md">
                    <div className="absolute inset-[-100%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,#000000_0%,#ffffff_25%,#000000_50%,#ffffff_75%,#000000_100%)] pointer-events-none" />
                    <button
                      type="submit"
                      className="relative w-full py-3 px-4 rounded-[13px] bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-bold transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center cursor-pointer"
                    >
                      <span>حفظ التغيير</span>
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleConfirmDeleteAuth} className="flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-rose-50 border-2 border-slate-900 flex items-center justify-center mb-4 text-rose-600 shadow-inner">
                  <Trash2 className="w-8 h-8" />
                </div>

                <h3 className="text-xl font-black text-slate-900 mb-2">
                  {request.title || 'صلاحية مدير النظام للحذف'}
                </h3>

                <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                  {request.description || 'يرجى إدخال كلمة مرور مدير النظام لتنفيذ عملية الحذف.'}
                </p>

                {successMsg && (
                  <div className="w-full flex items-center gap-2 p-2.5 bg-emerald-50 border border-emerald-400 rounded-xl text-emerald-800 text-xs font-bold mb-3 text-right">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <div className="w-full text-right mb-3">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1.5">
                    <Lock className="w-3.5 h-3.5 text-red-600" />
                    <span>أدخل كلمة مرور مدير النظام لتنفيذ الأمر :</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="كلمة مرور مدير النظام..."
                      autoFocus
                      className="w-full bg-slate-50 border-2 border-slate-800 rounded-xl px-4 py-2.5 text-slate-900 font-bold focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="flex justify-start mt-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg('');
                        setSuccessMsg('');
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setMode('change');
                      }}
                      className="text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer"
                    >
                      تغيير كلمة مرور مدير النظام
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <div className="w-full flex items-center gap-2 p-2.5 bg-red-50 border border-red-400 rounded-xl text-red-700 text-xs font-bold mb-4 text-right">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 w-full mt-1">
                  <div className="relative p-[3px] rounded-2xl overflow-hidden group flex-1 shadow-sm">
                    <div className="absolute inset-[-100%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,#000000_0%,#ffffff_25%,#000000_50%,#ffffff_75%,#000000_100%)] pointer-events-none" />
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="relative w-full py-3 px-4 rounded-[13px] bg-white hover:bg-slate-50 text-slate-700 font-bold transition-colors flex items-center justify-center cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className="relative p-[3px] rounded-2xl overflow-hidden group flex-1 shadow-md">
                    <div className="absolute inset-[-100%] animate-[spin_4s_linear_infinite] bg-[conic-gradient(from_0deg,#000000_0%,#ffffff_25%,#000000_50%,#ffffff_75%,#000000_100%)] pointer-events-none" />
                    <button
                      type="submit"
                      className="relative w-full py-3 px-4 rounded-[13px] bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold transition-all hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center cursor-pointer"
                    >
                      <span>{request.confirmLabel || 'تأكيد'}</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
