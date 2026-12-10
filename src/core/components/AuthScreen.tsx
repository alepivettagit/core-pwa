import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmail, registerWithEmail, resetPassword } from '../firebase/auth';
import { Button } from '../ui/Button';
import { PwaInstallButton } from './PwaInstallButton';
import { isStandaloneApp } from '../lib/pwaInstall';
import { useToast } from '../ui/Toast';
import { useTheme } from '../context/ThemeContext';
import { getBrandAssets } from '../lib/brandAssets';
import { Mail, Lock, User as UserIcon, Sparkles } from 'lucide-react';

/**
 * Schermata di Autenticazione (Accesso e Registrazione).
 * Conforme alle regole "make-ui-not-ai":
 * - Validazione al blur, correzione istantanea durante la digitazione
 * - Messaggi di errore chiari e posizionati sotto ciascun campo
 * - Blocco anti-doppio invio con feedback di caricamento
 * - Presenza in primo piano del pulsante per installare la PWA su Android, PC o iPhone
 */
export const AuthScreen: React.FC = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);

  // Errori specifici per ciascun campo
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [nicknameError, setNicknameError] = useState('');
  const [generalError, setGeneralError] = useState('');

  const { showToast } = useToast();
  const { resolvedTheme } = useTheme();
  const { logoSrc } = getBrandAssets(resolvedTheme);
  const navigate = useNavigate();

  // Validazione email
  const validateEmail = (val: string) => {
    if (!val.trim()) return 'Inserisci il tuo indirizzo email.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim())) {
      return 'Inserisci un indirizzo email valido (es. nome@dominio.it).';
    }
    return '';
  };

  // Validazione password
  const validatePassword = (val: string) => {
    if (!val) return 'Inserisci la tua password.';
    if (val.length < 6) return 'La password deve contenere almeno 6 caratteri.';
    return '';
  };

  // Validazione nickname (solo registrazione)
  const validateNickname = (val: string) => {
    if (isRegister && !val.trim()) return 'Scegli un nome o nickname da mostrare nelle liste.';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError('');

    const eErr = validateEmail(email);
    const pErr = validatePassword(password);
    const nErr = validateNickname(nickname);

    setEmailError(eErr);
    setPasswordError(pErr);
    setNicknameError(nErr);

    if (eErr || pErr || nErr) return;

    setLoading(true);

    try {
      if (isRegister) {
        await registerWithEmail(email, password, nickname);
      } else {
        await signInWithEmail(email, password);
      }
      navigate('/');
    } catch (err: unknown) {
      const error = err as { code?: string; message?: string };
      console.error('Errore auth:', error);

      if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password') {
        setGeneralError('Email o password non corretti. Ricontrolla i dati.');
      } else if (error.code === 'auth/email-already-in-use') {
        setEmailError('Esiste già un account con questo indirizzo email.');
      } else if (error.code === 'auth/weak-password') {
        setPasswordError('Password troppo debole. Usa almeno 6 caratteri.');
      } else {
        setGeneralError('Si è verificato un errore durante l\'autenticazione. Riprova tra poco.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const err = validateEmail(email);
    if (err) {
      setEmailError(err);
      return;
    }

    try {
      await resetPassword(email);
      showToast({
        message: 'Email di ripristino inviata. Controlla la tua casella di posta.',
        type: 'info',
      });
    } catch {
      showToast({
        message: 'Impossibile inviare l\'email di reset. Verifica che l\'indirizzo sia corretto.',
        type: 'danger',
      });
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-center items-center px-4 py-8 bg-bg text-text-main safe-top safe-bottom safe-x">
      {/* Box Principale Card */}
      <div className="w-full max-w-md bg-surface-1 border border-border-strong rounded-3xl p-6 sm:p-8 shadow-card flex flex-col gap-6">
        {/* Intestazione Brand */}
        <div className="text-center">
          <img
            src={logoSrc}
            alt="Core Logo"
            className="w-14 h-14 rounded-2xl object-cover mx-auto mb-3 shadow-md border border-border-strong"
          />
          <h1 className="text-2xl font-bold tracking-tight text-text-main">
            {isRegister ? 'Crea il tuo account Core' : 'Bentornato su Core'}
          </h1>
          <p className="text-xs text-text-muted mt-1.5 max-w-xs mx-auto">
            {isRegister
              ? 'Organizza le tue liste, la tua settimana, le tue finanze e i tuoi allenamenti.'
              : 'Accedi al tuo gestionale personale unificato.'}
          </p>
        </div>

        {/* Pulsante Installazione PWA visibile solo se l'app non è già installata */}
        {!isStandaloneApp() && (
          <div className="p-3.5 rounded-2xl bg-surface-2 border border-border-subtle flex flex-col items-center gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-text-main">
              <Sparkles className="w-4 h-4 text-mod-impegni" />
              <span>Installabile su PC, Android e iPhone</span>
            </div>
            <PwaInstallButton variant="secondary" size="sm" fullWidth />
          </div>
        )}

        {/* Messaggio di errore generale */}
        {generalError && (
          <div className="p-3 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs text-center font-medium">
            {generalError}
          </div>
        )}

        {/* Form di Accesso / Registrazione */}
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Campo Nickname (solo registrazione) */}
          {isRegister && (
            <div>
              <label className="block text-xs font-semibold text-text-muted mb-1.5">
                Il tuo Nome / Nickname
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 absolute left-3.5 top-3.5 text-text-muted" />
                <input
                  type="text"
                  placeholder="Es. Ale"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (nicknameError) setNicknameError('');
                  }}
                  onBlur={() => setNicknameError(validateNickname(nickname))}
                  className="w-full bg-surface-2 border border-border-subtle rounded-xl pl-10 pr-4 py-2.5 text-sm text-text-main placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
                />
              </div>
              {nicknameError && (
                <p role="alert" className="text-xs text-danger mt-1 font-medium">{nicknameError}</p>
              )}
            </div>
          )}

          {/* Campo Email */}
          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-text-muted mb-1.5">
              Indirizzo Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-text-muted" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="nome@esempio.it"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError('');
                }}
                onBlur={() => setEmailError(validateEmail(email))}
                className="w-full bg-surface-2 border border-border-subtle rounded-xl pl-10 pr-4 py-2.5 text-sm text-text-main placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
              />
            </div>
            {emailError && (
              <p role="alert" className="text-xs text-danger mt-1 font-medium">{emailError}</p>
            )}
          </div>

          {/* Campo Password */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="auth-password" className="text-xs font-semibold text-text-muted">Password</label>
              {!isRegister && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs text-primary-text hover:underline"
                >
                  Password dimenticata?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-text-muted" aria-hidden="true" />
              <input
                id="auth-password"
                type="password"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                placeholder="Minimo 6 caratteri"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (passwordError) setPasswordError('');
                }}
                onBlur={() => setPasswordError(validatePassword(password))}
                className="w-full bg-surface-2 border border-border-subtle rounded-xl pl-10 pr-4 py-2.5 text-sm text-text-main placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:border-transparent transition-colors"
              />
            </div>
            {passwordError && (
              <p role="alert" className="text-xs text-danger mt-1 font-medium">{passwordError}</p>
            )}
          </div>

          {/* Pulsante Submit */}
          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full mt-2">
            {isRegister ? 'Registrati e Inizia' : 'Accedi a Core'}
          </Button>
        </form>

        {/* Passaggio tra Login e Registrazione */}
        <div className="text-center pt-2 border-t border-border-subtle">
          <p className="text-xs text-text-muted">
            {isRegister ? 'Hai già un account?' : 'Non hai ancora un account?'}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister);
                setEmailError('');
                setPasswordError('');
                setNicknameError('');
                setGeneralError('');
              }}
              className="ml-1.5 font-bold text-primary-text hover:underline"
            >
              {isRegister ? 'Accedi qui' : 'Registrati ora'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
