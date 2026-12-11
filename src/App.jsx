import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './config/firebase';

// Páginas
import AuthPage from './pages/AuthPage';
import ProfilePage from './pages/ProfilePage';
import ChatPage from './pages/ChatPage';
import AssessmentPage from './pages/AssessmentPage';
import StatsPage from './pages/StatsPage';
import AboutPage from './pages/AboutPage';
import BreathingPage from './pages/BreathingPage';
import MapPage from './pages/MapPage';
import UserProfilePage from './pages/UserProfilePage';
import MaintenancePage from './pages/MaintenancePage';
import SplashScreen from './components/SplashScreen';
import BottomNav from './components/BottomNav';
import { formatFullName } from './utils/formatName';

// --- INTERRUPTOR ---
const IS_MAINTENANCE_MODE = false ; // Cambia a 'false' para desactivar el modo mantenimiento
0
function App() {
  const [user, setUser] = useState(null);
  const [userPhoto, setUserPhoto] = useState('');
  const [userDisplayName, setUserDisplayName] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('healthai_theme') || 'light');
  const [language, setLanguage] = useState(() => localStorage.getItem('healthai_language') || 'es');
  const [loading, setLoading] = useState(true); // Estado de carga de Firebase
  const [showSplash, setShowSplash] = useState(true); // Estado para el SplashScreen
  const [currentView, setCurrentView] = useState('profile');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('healthai_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('healthai_language', language);
  }, [language]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        setUserDisplayName(formatFullName(currentUser.displayName || ''));
        try {
          const snap = await getDoc(doc(db, 'users', currentUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            if (data.photo_url) setUserPhoto(data.photo_url);
            if (data.full_name) setUserDisplayName(formatFullName(data.full_name));
            if (data.theme === 'dark' || data.theme === 'light') setTheme(data.theme);
            if (data.language === 'es' || data.language === 'en') setLanguage(data.language);
          }
        } catch (err) {
          console.error('Error cargando avatar:', err);
        }
      } else {
        setUserPhoto('');
        setUserDisplayName('');
      }
      setLoading(false); // Firebase ha terminado de cargar
    });
    return () => unsubscribe();
  }, []);

  // 1. MODO MANTENIMIENTO (Prioridad Alta)
  if (IS_MAINTENANCE_MODE) {
    return <MaintenancePage />;
  }

  // 2. SPLASH SCREEN (Se muestra mientras carga Firebase o si showSplash es true)
  // Esto evita el parpadeo blanco mientras Firebase verifica la sesión
  if (showSplash || loading) {
    return (
      <SplashScreen 
        onFinish={() => setShowSplash(false)} 
      />
    );
  }

  // 3. SI NO HAY USUARIO -> LOGIN
  if (!user) {
    return <AuthPage />;
  }

  // 4. SI HAY USUARIO -> APP PRINCIPAL
  return (
    <div className="antialiased relative min-h-screen bg-[#F8FAFC]">
      
      {currentView === 'profile' && (
        <ProfilePage onNavigate={setCurrentView} language={language} />
      )}

      {currentView === 'chat' && (
        <ChatPage
          onBack={() => setCurrentView('profile')}
          userPhoto={userPhoto}
          onOpenMap={() => setCurrentView('map')}
          language={language}
        />
      )}

      {currentView === 'assessment' && (
        <AssessmentPage onBack={() => setCurrentView('profile')} />
      )}

      {currentView === 'stats' && (
        <StatsPage onBack={() => setCurrentView('profile')} />
      )}

      {currentView === 'about' && (
        <AboutPage onBack={() => setCurrentView('profile')} />
      )}

      {currentView === 'breathing' && (
        <BreathingPage onBack={() => setCurrentView('profile')} />
      )}

      {currentView === 'map' && <MapPage />}

      {currentView === 'account' && (
        <UserProfilePage
          theme={theme}
          onThemeChange={setTheme}
          language={language}
          onLanguageChange={setLanguage}
          onProfileUpdated={({ photoUrl, fullName }) => {
            if (photoUrl !== undefined) setUserPhoto(photoUrl);
            if (fullName !== undefined) setUserDisplayName(fullName);
          }}
        />
      )}

      {['profile', 'map', 'account'].includes(currentView) && (
        <BottomNav
          activeView={currentView}
          onNavigate={setCurrentView}
          userPhoto={userPhoto}
          userName={userDisplayName}
          language={language}
        />
      )}
      
    </div>
  );
}

export default App;