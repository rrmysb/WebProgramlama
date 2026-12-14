import { useEffect, useState } from 'react';
import AuthModal from './Components/AuthModal';
import LandingPage from './Pages/LandingPage';
import WorkspacePage from './Pages/WorkspacePage';
import { getActiveSession, clearActiveSession, initializeStudyStore } from './services/studyDataService';

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  useEffect(() => {
    initializeStudyStore().then(() => {
      setCurrentUser(getActiveSession());
    });
  }, []);

  const handleOpenAuth = (mode = 'login') => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    setAuthModalOpen(false);
  };

  const handleLogout = () => {
    clearActiveSession();
    setCurrentUser(null);
  };

  return (
    <>
      {currentUser ? (
        <WorkspacePage currentUser={currentUser} onLogout={handleLogout} />
      ) : (
        <LandingPage
          currentUser={currentUser}
          onOpenAuth={handleOpenAuth}
          onLogout={handleLogout}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </>
  );
}