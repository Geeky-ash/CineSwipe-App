import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Suspense, lazy } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from './contexts/useAuth';
import { AuthProvider } from './contexts/AuthContext';
import { VibeProvider } from './contexts/VibeContext';
import Feed from './pages/Feed';
import Clubs from './pages/Clubs';
import Login from './pages/Login';
import MovieDetails from './pages/MovieDetails';
import TopNav from './components/TopNav';
import BottomNav from './components/BottomNav';
import StitchLoader from './components/StitchLoader';

const CineSnaps = lazy(() => import('./pages/CineSnaps'));
const Discover = lazy(() => import('./pages/Discover'));
const Profile = lazy(() => import('./pages/Profile'));

/* ── Spring-Bounce Page Transition ── */
const pageVariants = {
  initial: { opacity: 0, y: 16, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit:    { opacity: 0, y: -16, scale: 0.99 },
};
const pageTransition = {
  type: 'spring',
  stiffness: 300,
  damping: 25,
};

function PageWrapper({ children }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
      className="w-full min-h-[100dvh]"
    >
      {children}
    </motion.div>
  );
}

function AnimatedRoutes() {
  const location = useLocation();
  const { session } = useAuth();

  if (session === undefined) {
    return <StitchLoader vibeLabel="Initializing…" />;
  }

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/login" element={
          session ? <Navigate to="/" replace /> : <PageWrapper><Login /></PageWrapper>
        } />
        <Route path="/" element={<PageWrapper><Feed /></PageWrapper>} />
        <Route path="/discover" element={
          <Suspense fallback={<StitchLoader vibeLabel="Loading Discover…" />}>
            <PageWrapper><Discover /></PageWrapper>
          </Suspense>
        } />
        <Route path="/clubs" element={<PageWrapper><Clubs /></PageWrapper>} />
        <Route path="/movie/:id" element={<PageWrapper><MovieDetails /></PageWrapper>} />
        <Route path="/profile" element={
          session ? (
            <Suspense fallback={<StitchLoader vibeLabel="Loading Profile…" />}>
              <PageWrapper><Profile /></PageWrapper>
            </Suspense>
          ) : <Navigate to="/login" replace />
        } />
        <Route path="/cinesnaps" element={
          <Suspense fallback={<StitchLoader />}><CineSnaps /></Suspense>
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

function MainLayout() {
  const location = useLocation();
  const isMovieDetails = location.pathname.startsWith('/movie/');

  return (
    <div className="w-full min-h-[100dvh] bg-surface-container-lowest text-on-surface transition-all duration-300">
      <TopNav />
      {/* On movie details, no top padding — backdrop extends behind transparent navbar.
          On all other routes, standard top padding for the fixed navbar. */}
      <div className={location.pathname === '/' ? '' : `${isMovieDetails ? 'pt-0' : 'pt-14 lg:pt-16'} pb-24 lg:pb-0`}>
        <AnimatedRoutes />
      </div>
      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <VibeProvider>
          <MainLayout />
        </VibeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
