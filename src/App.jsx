import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Suspense, lazy, Component } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import { useAuth } from './contexts/useAuth';
import { AuthProvider } from './contexts/AuthContext';
import { VibeProvider } from './contexts/VibeContext';
import Feed from './pages/Feed';
import { track } from './lib/metrics';
import { matchId } from './lib/match';
import Login from './pages/Login';

import TopNav from './components/TopNav';
import BottomNav from './components/BottomNav';
import StitchLoader from './components/StitchLoader';

const Clubs = lazy(()=>import('./pages/Clubs'));
const Match = lazy(()=>import('./pages/Match'));
const MovieDetails = lazy(()=>import('./pages/MovieDetails'));
const CineSnaps = lazy(() => import('./pages/CineSnaps'));
const Discover = lazy(() => import('./pages/Discover'));
const Profile = lazy(() => import('./pages/Profile'));

/* ── Spring-Bounce Page Transition ── */
const pageVariants = {
  initial: { opacity: 0, y: 16, scale: 0.99 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit:    { opacity: 0, y: -16, scale: 0.99 },
};
const pageTransition = { duration: 0.16, ease: 'easeOut' };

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

  const invite = new URLSearchParams(location.search).get('match');
  if (session === undefined) {
    return <StitchLoader vibeLabel="Initializing…" />;
  }

  return (
    <Suspense fallback={<div className="cine-skeleton h-[70dvh] mx-auto max-w-4xl rounded-xl" role="status" aria-label="Loading page"/>}>
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/login" element={
          session ? <Navigate to={matchId(invite)?'/match/'+invite:'/'} replace /> : <PageWrapper><Login /></PageWrapper>
        } />
        <Route path="/" element={<PageWrapper><Feed /></PageWrapper>} />
        <Route path="/discover" element={
          <Suspense fallback={<StitchLoader vibeLabel="Loading Discover…" />}>
            <PageWrapper><Discover /></PageWrapper>
          </Suspense>
        } />
        <Route path="/clubs" element={<PageWrapper><Clubs /></PageWrapper>} />
        <Route path="/u/:handle" element={<PageWrapper><Clubs /></PageWrapper>} />
        <Route path="/match/:id?" element={<PageWrapper><Match /></PageWrapper>} />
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
    </Suspense>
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

class Recovery extends Component {
  state = {failed:false};
  static getDerivedStateFromError() {return {failed:true};}
  componentDidCatch() {track('render_error');}
  render() {
    return this.state.failed ? <main role="alert" className="cine-panel m-8">
      <h1 className="font-bold text-xl">This page could not open</h1>
      <a className="cine-pill mt-4" href="/">Return to movies</a>
    </main> : this.props.children;
  }
}

export default function App() {
  return (
    <Recovery><MotionConfig reducedMotion="user"><BrowserRouter>
      <AuthProvider>
        <VibeProvider>
          <MainLayout />
        </VibeProvider>
      </AuthProvider>
    </BrowserRouter></MotionConfig></Recovery>
  );
}
