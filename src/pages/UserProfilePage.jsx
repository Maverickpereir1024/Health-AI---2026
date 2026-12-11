import React, { useEffect, useState } from 'react';
import {
  Camera,
  Mail,
  Calendar,
  User,
  Save,
  LogOut,
  CheckCircle2,
  Sun,
  Moon,
  Globe,
  Info,
  FileText,
  ShieldCheck,
  Trash2,
  AlertTriangle,
  ChevronRight,
  X,
} from 'lucide-react';
import { auth, db } from '../config/firebase';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { signOut, updateProfile, deleteUser } from 'firebase/auth';
import Button from '../components/ui/Button';
import { formatFullName } from '../utils/formatName';

/** Redimensiona y comprime la imagen seleccionada a Data URL ligero para Firestore. */
const compressImageToDataUrl = (file, maxSize = 256) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

const COPY = {
  es: {
    title: 'Mi Perfil',
    subtitle: 'Administra tu foto, preferencias y datos de cuenta.',
    photoHint: 'Toca el ícono de cámara para subir o cambiar tu foto',
    photoUpdated: 'Foto de perfil actualizada.',
    photoError: 'No se pudo guardar la imagen. Intenta con otra.',
    fullNameLabel: 'Nombre completo',
    namePlaceholder: 'Tu nombre',
    save: 'Guardar',
    saving: 'Guardando...',
    nameUpdated: 'Nombre actualizado correctamente.',
    nameError: 'Ocurrió un error al guardar el nombre.',
    emailLabel: 'Correo electrónico',
    createdLabel: 'Cuenta creada el',
    notAvailable: 'No disponible',
    preferencesTitle: 'Preferencias',
    themeLabel: 'Apariencia',
    themeDesc: 'Elige entre modo claro u oscuro',
    light: 'Claro',
    dark: 'Oscuro',
    languageLabel: 'Idioma',
    languageDesc: 'Selecciona el idioma de la aplicación',
    spanish: 'Español',
    english: 'Inglés',
    prefSaved: 'Preferencia guardada en tu cuenta.',
    prefError: 'No se pudo guardar la preferencia.',
    infoSectionTitle: 'Información y Seguridad',
    aboutTitle: 'Acerca de la app',
    aboutSub: 'Versión 1.0 • Creada en 2026',
    termsTitle: 'Términos y Condiciones',
    termsSub: 'Condiciones de uso y alcance del servicio',
    securityTitle: 'Seguridad y Cifrado de Datos',
    securitySub: 'Cómo protegemos tu privacidad',
    logout: 'Cerrar sesión',
    deleteAccount: 'Eliminar cuenta',
    deleteConfirmTitle: '¿Eliminar tu cuenta permanentemente?',
    deleteConfirmBody:
      'Si continúas, se eliminará todo de forma irreversible: tu perfil, historial de chat, evaluaciones y red de apoyo.',
    deleteCancel: 'Cancelar',
    deleteConfirmBtn: 'Sí, eliminar todo',
    deleting: 'Eliminando...',
    reauthError:
      'Por seguridad, Firebase requiere que cierres sesión e inicies sesión nuevamente antes de eliminar tu cuenta.',
    deleteError: 'No se pudo eliminar la cuenta. Intenta de nuevo.',
    close: 'Cerrar',
  },
  en: {
    title: 'My Profile',
    subtitle: 'Manage your photo, preferences, and account details.',
    photoHint: 'Tap the camera icon to upload or change your photo',
    photoUpdated: 'Profile photo updated.',
    photoError: 'Could not save the image. Try another one.',
    fullNameLabel: 'Full name',
    namePlaceholder: 'Your name',
    save: 'Save',
    saving: 'Saving...',
    nameUpdated: 'Name updated successfully.',
    nameError: 'An error occurred while saving your name.',
    emailLabel: 'Email address',
    createdLabel: 'Account created on',
    notAvailable: 'Not available',
    preferencesTitle: 'Preferences',
    themeLabel: 'Appearance',
    themeDesc: 'Choose between light or dark mode',
    light: 'Light',
    dark: 'Dark',
    languageLabel: 'Language',
    languageDesc: 'Select the application language',
    spanish: 'Spanish',
    english: 'English',
    prefSaved: 'Preference saved to your account.',
    prefError: 'Could not save preference.',
    infoSectionTitle: 'Information & Security',
    aboutTitle: 'About the app',
    aboutSub: 'Version 1.0 • Created in 2026',
    termsTitle: 'Terms & Conditions',
    termsSub: 'Terms of use and scope of service',
    securityTitle: 'Data Security & Encryption',
    securitySub: 'How we protect your privacy',
    logout: 'Sign out',
    deleteAccount: 'Delete account',
    deleteConfirmTitle: 'Permanently delete your account?',
    deleteConfirmBody:
      'If you continue, everything will be permanently deleted: your profile, chat history, assessments, and support network.',
    deleteCancel: 'Cancel',
    deleteConfirmBtn: 'Yes, delete everything',
    deleting: 'Deleting...',
    reauthError:
      'For security, Firebase requires you to sign out and sign back in before deleting your account.',
    deleteError: 'Could not delete account. Please try again.',
    close: 'Close',
  },
};

/** Vista de perfil del usuario: foto, nombre, preferencias, seguridad/legal y gestión de cuenta. */
const UserProfilePage = ({
  onProfileUpdated,
  theme = 'light',
  onThemeChange,
  language = 'es',
  onLanguageChange,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [createdAtText, setCreatedAtText] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [activeInfoModal, setActiveInfoModal] = useState(null); // 'about' | 'terms' | 'security' | null
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const t = COPY[language] || COPY.es;
  const dateLocale = language === 'en' ? 'en-US' : 'es-ES';

  useEffect(() => {
    const loadProfile = async () => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;

      setEmail(currentUser.email || '');
      setFullName(formatFullName(currentUser.displayName || ''));

      if (currentUser.metadata?.creationTime) {
        const date = new Date(currentUser.metadata.creationTime);
        setCreatedAtText(
          date.toLocaleDateString(dateLocale, {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        );
      }

      try {
        const docRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.full_name) setFullName(formatFullName(data.full_name));
          if (data.photo_url) setPhotoUrl(data.photo_url);
          if (data.created_at?.toDate) {
            setCreatedAtText(
              data.created_at.toDate().toLocaleDateString(dateLocale, {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })
            );
          }
        }
      } catch (error) {
        console.error('Error cargando perfil:', error);
      }
    };

    loadProfile();
  }, [dateLocale]);

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;

    try {
      setSaving(true);
      setFeedback('');
      const compressed = await compressImageToDataUrl(file);
      const docRef = doc(db, 'users', auth.currentUser.uid);
      const snap = await getDoc(docRef);

      if (snap.exists()) {
        await updateDoc(docRef, { photo_url: compressed });
      } else {
        await setDoc(docRef, {
          full_name: fullName || auth.currentUser.displayName || 'Usuario',
          email: auth.currentUser.email || '',
          photo_url: compressed,
          bio: '',
          created_at: serverTimestamp(),
          role: 'user',
        });
      }

      setPhotoUrl(compressed);
      onProfileUpdated?.({ photoUrl: compressed, fullName });
      setFeedback(t.photoUpdated);
    } catch (error) {
      console.error('Error subiendo foto:', error);
      setFeedback(t.photoError);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!auth.currentUser || !fullName.trim()) return;

    try {
      setSaving(true);
      setFeedback('');
      const trimmedName = formatFullName(fullName.trim().replace(/\s+/g, ' '));
      const docRef = doc(db, 'users', auth.currentUser.uid);
      const snap = await getDoc(docRef);

      if (snap.exists()) {
        await updateDoc(docRef, { full_name: trimmedName });
      } else {
        await setDoc(docRef, {
          full_name: trimmedName,
          email: auth.currentUser.email || '',
          photo_url: photoUrl || '',
          bio: '',
          created_at: serverTimestamp(),
          role: 'user',
        });
      }

      await updateProfile(auth.currentUser, { displayName: trimmedName });
      setFullName(trimmedName);
      onProfileUpdated?.({ photoUrl, fullName: trimmedName });
      setFeedback(t.nameUpdated);
    } catch (error) {
      console.error('Error actualizando nombre:', error);
      setFeedback(t.nameError);
    } finally {
      setSaving(false);
    }
  };

  const handlePreferenceChange = async (field, value) => {
    if (field === 'theme') onThemeChange?.(value);
    if (field === 'language') onLanguageChange?.(value);

    if (!auth.currentUser) return;
    try {
      const docRef = doc(db, 'users', auth.currentUser.uid);
      await setDoc(docRef, { [field]: value }, { merge: true });
      setFeedback(t.prefSaved);
    } catch (error) {
      console.error(`Error guardando ${field}:`, error);
      setFeedback(t.prefError);
    }
  };

  const handleDeleteAccount = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setDeletingAccount(true);
    setDeleteError('');

    try {
      const uid = currentUser.uid;
      const subcollections = ['chat_history', 'assessments'];

      await Promise.all(
        subcollections.map(async (sub) => {
          const snap = await getDocs(collection(db, 'users', uid, sub));
          await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
        })
      );

      await deleteDoc(doc(db, 'users', uid));
      localStorage.removeItem('healthai_theme');
      localStorage.removeItem('healthai_language');
      await deleteUser(currentUser);
    } catch (error) {
      console.error('Error eliminando cuenta:', error);
      if (error?.code === 'auth/requires-recent-login') {
        setDeleteError(t.reauthError);
      } else {
        setDeleteError(t.deleteError);
      }
      setDeletingAccount(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8 pb-28">
      <div className="max-w-2xl mx-auto animate-fade-in space-y-6">
        <header>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{t.title}</h1>
          <p className="text-gray-500 text-sm">{t.subtitle}</p>
        </header>

        {/* Tarjeta principal de foto + datos */}
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-gray-100 space-y-6">
          <div className="flex flex-col items-center text-center gap-3">
            <div className="relative">
              <div className="w-28 h-28 rounded-full overflow-hidden bg-indigo-50 border-4 border-indigo-100 shadow-md flex items-center justify-center">
                {photoUrl ? (
                  <img src={photoUrl} alt={fullName || 'Foto de perfil'} className="w-full h-full object-cover" />
                ) : (
                  <User size={44} className="text-indigo-400" />
                )}
              </div>

              <label
                htmlFor="profile-photo-input"
                className="absolute bottom-0 right-0 p-2.5 rounded-full bg-indigo-600 text-white shadow-lg hover:bg-indigo-700 cursor-pointer transition-colors"
                title={t.photoHint}
              >
                <Camera size={16} />
              </label>
              <input
                id="profile-photo-input"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </div>

            <div>
              <h2 className="text-xl font-bold text-gray-900">{fullName || 'Usuario'}</h2>
              <p className="text-xs text-gray-400">{t.photoHint}</p>
            </div>
          </div>

          {feedback && (
            <div className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-indigo-50 text-indigo-700 text-sm font-medium border border-indigo-100">
              <CheckCircle2 size={18} className="shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Formulario para cambiar nombre */}
          <form onSubmit={handleSaveName} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1.5">{t.fullNameLabel}</label>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(formatFullName(e.target.value))}
                  placeholder={t.namePlaceholder}
                  className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-gray-800 focus:ring-2 focus:ring-indigo-500 focus:bg-white outline-none transition-all"
                />
                <Button type="submit" icon={Save} disabled={saving}>
                  {saving ? t.saving : t.save}
                </Button>
              </div>
            </div>
          </form>

          {/* Información de la cuenta */}
          <div className="pt-4 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase mb-1">
                <Mail size={14} className="text-indigo-500" />
                {t.emailLabel}
              </div>
              <p className="text-sm font-medium text-gray-800 break-all">{email || t.notAvailable}</p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100">
              <div className="flex items-center gap-2 text-xs font-semibold text-gray-400 uppercase mb-1">
                <Calendar size={14} className="text-indigo-500" />
                {t.createdLabel}
              </div>
              <p className="text-sm font-medium text-gray-800">{createdAtText || t.notAvailable}</p>
            </div>
          </div>
        </div>

        {/* Preferencias (Tema e Idioma) */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-gray-400">{t.preferencesTitle}</h3>

          {/* Tema Claro / Oscuro */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
                {theme === 'dark' ? <Moon size={20} /> : <Sun size={20} />}
              </div>
              <div>
                <p className="font-bold text-gray-800 text-sm">{t.themeLabel}</p>
                <p className="text-xs text-gray-500">{t.themeDesc}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handlePreferenceChange('theme', 'light')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  theme === 'light'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                }`}
              >
                <Sun size={14} /> {t.light}
              </button>
              <button
                type="button"
                onClick={() => handlePreferenceChange('theme', 'dark')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  theme === 'dark'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                }`}
              >
                <Moon size={14} /> {t.dark}
              </button>
            </div>
          </div>

          {/* Idioma Español / Inglés */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-gray-50 border border-gray-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                <Globe size={20} />
              </div>
              <div>
                <p className="font-bold text-gray-800 text-sm">{t.languageLabel}</p>
                <p className="text-xs text-gray-500">{t.languageDesc}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handlePreferenceChange('language', 'es')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  language === 'es'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                }`}
              >
                🇪🇸 {t.spanish}
              </button>
              <button
                type="button"
                onClick={() => handlePreferenceChange('language', 'en')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  language === 'en'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                }`}
              >
                🇺🇸 {t.english}
              </button>
            </div>
          </div>
        </div>

        {/* Información, Términos y Seguridad */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-2.5">
          <h3 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-2">
            {t.infoSectionTitle}
          </h3>

          <button
            type="button"
            onClick={() => setActiveInfoModal('about')}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 hover:border-indigo-200 transition-all text-left"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
                <Info size={20} />
              </div>
              <div>
                <p className="font-bold text-gray-800 text-sm">{t.aboutTitle}</p>
                <p className="text-xs text-gray-500">{t.aboutSub}</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>

          <button
            type="button"
            onClick={() => setActiveInfoModal('terms')}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 hover:border-indigo-200 transition-all text-left"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-purple-50 text-purple-600">
                <FileText size={20} />
              </div>
              <div>
                <p className="font-bold text-gray-800 text-sm">{t.termsTitle}</p>
                <p className="text-xs text-gray-500">{t.termsSub}</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>

          <button
            type="button"
            onClick={() => setActiveInfoModal('security')}
            className="w-full flex items-center justify-between p-4 rounded-2xl bg-gray-50 border border-gray-100 hover:border-indigo-200 transition-all text-left"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
                <ShieldCheck size={20} />
              </div>
              <div>
                <p className="font-bold text-gray-800 text-sm">{t.securityTitle}</p>
                <p className="text-xs text-gray-500">{t.securitySub}</p>
              </div>
            </div>
            <ChevronRight size={18} className="text-gray-400" />
          </button>
        </div>

        {/* Acciones finales: Cerrar sesión y abajo Eliminar cuenta */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100 space-y-3">
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-gray-100 text-gray-700 hover:bg-gray-200 font-bold text-sm transition-colors"
          >
            <LogOut size={18} />
            {t.logout}
          </button>

          <button
            type="button"
            onClick={() => {
              setDeleteError('');
              setShowDeleteConfirm(true);
            }}
            className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 font-bold text-sm transition-colors"
          >
            <Trash2 size={18} />
            {t.deleteAccount}
          </button>
        </div>
      </div>

      {/* Modal informativo (Acerca de / Términos / Seguridad) */}
      {activeInfoModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden relative">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-800">
                {activeInfoModal === 'about' && t.aboutTitle}
                {activeInfoModal === 'terms' && t.termsTitle}
                {activeInfoModal === 'security' && t.securityTitle}
              </h3>
              <button
                type="button"
                onClick={() => setActiveInfoModal(null)}
                className="p-2 rounded-full hover:bg-gray-100 text-gray-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto text-sm text-gray-600 space-y-4 leading-relaxed">
              {activeInfoModal === 'about' && (
                <>
                  <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-900">
                    <p className="font-bold text-base">Health-AI</p>
                    <p className="text-xs mt-1">
                      {language === 'en' ? 'Version 1.0 • Created in 2026' : 'Versión 1.0 • Creada en 2026'}
                    </p>
                  </div>
                  <p>
                    {language === 'en'
                      ? 'Health-AI is a personal emotional wellness companion created in 2026 to help you track your mood, practice guided breathing, and access immediate support resources.'
                      : 'Health-AI es un espacio de acompañamiento emocional creado en 2026 para ayudarte a monitorear tu bienestar, practicar respiración guiada y acceder a recursos de apoyo inmediato.'}
                  </p>
                </>
              )}

              {activeInfoModal === 'terms' && (
                <>
                  <p>
                    <strong>1. {language === 'en' ? 'Scope of Service' : 'Alcance del servicio'}:</strong>{' '}
                    {language === 'en'
                      ? 'Health-AI provides informational and emotional support tools powered by AI. It does not replace professional medical, psychological, or psychiatric diagnosis or treatment.'
                      : 'Health-AI ofrece herramientas informativas y de acompañamiento emocional con IA. No sustituye el diagnóstico ni el tratamiento médico, psicológico o psiquiátrico profesional.'}
                  </p>
                  <p>
                    <strong>2. {language === 'en' ? 'Emergencies' : 'Emergencias'}:</strong>{' '}
                    {language === 'en'
                      ? 'If you are in immediate danger or experiencing a severe crisis, use the SOS button to contact local emergency services (911/112) or trusted contacts immediately.'
                      : 'Si te encuentras en peligro inmediato o atraviesas una crisis grave, utiliza el botón SOS para contactar de inmediato a servicios de emergencia (911/112) o a tus contactos de confianza.'}
                  </p>
                  <p>
                    <strong>3. {language === 'en' ? 'Responsible Use' : 'Uso responsable'}:</strong>{' '}
                    {language === 'en'
                      ? 'You are responsible for keeping your account credentials secure and for the accuracy of the emergency contacts you configure.'
                      : 'Eres responsable de mantener seguras tus credenciales de acceso y de la veracidad de los contactos de emergencia que configures.'}
                  </p>
                </>
              )}

              {activeInfoModal === 'security' && (
                <>
                  <p>
                    <strong>1. {language === 'en' ? 'Encryption in Transit' : 'Cifrado en tránsito'}:</strong>{' '}
                    {language === 'en'
                      ? 'All communication between your device, Firebase, and the AI service is encrypted using HTTPS/TLS.'
                      : 'Toda la comunicación entre tu dispositivo, Firebase y el servicio de IA viaja cifrada mediante protocolos HTTPS/TLS.'}
                  </p>
                  <p>
                    <strong>2. {language === 'en' ? 'Data Isolation & Storage' : 'Almacenamiento y aislamiento'}:</strong>{' '}
                    {language === 'en'
                      ? 'Your clinical assessments, chat history, and support network are stored in Google Cloud Firestore isolated under your unique user ID (uid) and protected by Firebase Authentication.'
                      : 'Tus evaluaciones clínicas, historial de chat y red de apoyo se almacenan en Google Cloud Firestore aislados bajo tu identificador único (uid) y protegidos por Firebase Authentication.'}
                  </p>
                  <p>
                    <strong>3. {language === 'en' ? 'Privacy & Full Control' : 'Privacidad y control total'}:</strong>{' '}
                    {language === 'en'
                      ? 'We do not sell your personal data to third parties. You can clear your chat history or permanently delete your entire account and all associated records at any time from this screen.'
                      : 'No vendemos ni compartimos tus datos personales con terceros. Puedes borrar tu historial de chat o eliminar permanentemente toda tu cuenta y registros asociados en cualquier momento desde esta pantalla.'}
                  </p>
                </>
              )}
            </div>

            <div className="p-4 border-t border-gray-100 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveInfoModal(null)}
                className="px-5 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 transition-colors"
              >
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notificación / Modal de confirmación para Eliminar Cuenta */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden p-6 space-y-5">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-100 text-red-600 rounded-full shrink-0">
                <AlertTriangle size={28} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">{t.deleteConfirmTitle}</h3>
                <p className="text-sm text-gray-600 mt-1 leading-relaxed">{t.deleteConfirmBody}</p>
              </div>
            </div>

            {deleteError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {deleteError}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 transition-colors"
              >
                {t.deleteCancel}
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleDeleteAccount}
                className="px-5 py-2.5 rounded-xl bg-red-600 text-white text-sm font-bold hover:bg-red-700 transition-colors disabled:opacity-60"
              >
                {deletingAccount ? t.deleting : t.deleteConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserProfilePage;
