import { MovieTools } from '../components/MovieTools';
import { Reviews } from '../components/Reviews';
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { fetchMovieDetails } from '../services/tmdb';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/useAuth';

const IMAGE_BASE = 'https://image.tmdb.org/t/p/original';
const POSTER_BASE = 'https://image.tmdb.org/t/p/w500';
const AVATAR_BASE = 'https://image.tmdb.org/t/p/w185';

/* ═══════════════════════════════════════════════════════════════════════════
   REVIEW CARD — Stitch Design System
   ═══════════════════════════════════════════════════════════════════════════ */
function ReviewCard({ review, index }) {
  const avatarUrl = review.author_details?.avatar_path;

  // Clean TMDB avatar — some start with /http, fix that
  let finalAvatar = null;
  if (avatarUrl) {
    if (avatarUrl.startsWith('/https://') || avatarUrl.startsWith('/http://')) {
      finalAvatar = avatarUrl.substring(1);
    } else {
      finalAvatar = `${AVATAR_BASE}${avatarUrl}`;
    }
  }

  return (
    <div
      className={`review-card-animate rounded-xl p-5 ghost-border`}
      style={{
        animationDelay: `${index * 120}ms`,
        background: '#131313',
      }}
    >
      {/* Reviewer Header */}
      <div className="flex items-center gap-3 mb-3">
        {/* Avatar with glassmorphic ring */}
        <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0 avatar-glass-ring bg-surface-container-high">
          {finalAvatar ? (
            <img
              src={finalAvatar}
              alt={review.author}
              className="w-full h-full object-cover"
              onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
            />
          ) : null}
          <div
            className="w-full h-full items-center justify-center bg-primary/15"
            style={{ display: finalAvatar ? 'none' : 'flex' }}
          >
            <span className="font-headline text-sm font-bold text-primary">
              {review.author?.charAt(0)?.toUpperCase() || '?'}
            </span>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Critic name — Space Grotesk, label-md uppercase */}
            <p className="font-label text-xs font-semibold tracking-wider uppercase text-on-surface">
              {review.author}
            </p>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            {review.author_details?.rating && (
              <div className="flex items-center gap-0.5">
                <span className="material-symbols-outlined text-[11px] text-tertiary filled">star</span>
                <span className="text-[10px] text-on-surface-variant font-label font-medium">{review.author_details.rating}/10</span>
              </div>
            )}
            {/* Source glass chip */}
            <span className="glass-chip">
              <span className="material-symbols-outlined text-[9px]">newspaper</span>
              TMDB
            </span>
          </div>
        </div>
      </div>

      {/* Review text — Manrope for legibility */}
      <p className="text-sm text-on-surface-variant leading-relaxed font-body line-clamp-5">
        {review.content?.replace(/<[^>]*>/g, '').replace(/\*\*/g, '').replace(/_/g, '')}
      </p>

      {/* Review date */}
      {review.created_at && (
        <p className="text-[10px] text-on-surface-variant/50 mt-3 font-label uppercase tracking-wider">
          {new Date(review.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
        </p>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   REVIEWS SECTION — Wrapper with IntersectionObserver for staggered trigger
   ═══════════════════════════════════════════════════════════════════════════ */
function ReviewsSection({ reviews }) {
  const sectionRef = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setVisible(true); },
      { threshold: 0.1 }
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  const hasContent = reviews.length > 0;
  if (!hasContent) return null;

  return (
    <section ref={sectionRef} className="mb-10">
      <div className="flex items-center gap-3 mb-5">
        <h3 className="text-sm font-label text-on-surface font-bold uppercase tracking-wider">
          TMDB community reviews
        </h3>
        <div className="flex-1 h-px bg-outline-variant/20" />
        <span className="text-[10px] font-label text-on-surface-variant/60 uppercase tracking-widest">
          {reviews.length} Reviews
        </span>
      </div>

      {visible && (
        <div className="space-y-4">
          {reviews.map((review, i) => (
            <ReviewCard
              key={review.id}
              review={review}
              index={i}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════════════════ */
export default function MovieDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [movie, setMovie] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedActors, setSavedActors] = useState([]);

  const userId = session?.user?.id;
  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      setSaved(false);
      setSavedActors([]);
      try {
        const data = await fetchMovieDetails(id);
        if (!active) return;
        setMovie(data);
        if (!userId || !data) return;
        const [watch, actors] = await Promise.all([
          supabase.from('Watchlist').select('movie_id').eq('movie_id', data.id).eq('user_id', userId).maybeSingle(),
          supabase.from('SavedActors').select('actor_id').eq('user_id', userId),
        ]);
        if (!active) return;
        setSaved(Boolean(watch.data));
        setSavedActors((actors.data ?? []).map((actor) => actor.actor_id));
      } catch (error) {
        console.error(error);
        if (active) setMovie(null);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();
    return () => { active = false; };
  }, [id, userId]);

  const handleSave = async () => {
    if (!session?.user) {
      if (confirm('Sign in to save movies to your watchlist. Go to login?')) navigate('/login');
      return;
    }
    setSaving(true);
    try {
      const { error } = saved
        ? await supabase.from('Watchlist').delete().eq('movie_id', movie.id).eq('user_id', session.user.id)
        : await supabase.from('Watchlist').upsert({
        movie_id: movie.id, user_id: session.user.id, title: movie.title, poster_path: movie.poster_path,
        }, { onConflict: 'user_id,movie_id' });
      if (error) throw error;
      setSaved(!saved);
    } catch {
      alert('Could not update your watchlist. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveActor = async (person) => {
    if (!session?.user) {
      if (confirm('Sign in to save actors. Go to login?')) navigate('/login');
      return;
    }
    const isSaved = savedActors.includes(person.id);
    const { error } = isSaved
      ? await supabase.from('SavedActors').delete().eq('actor_id', person.id).eq('user_id', session.user.id)
      : await supabase.from('SavedActors').upsert({
          actor_id: person.id, user_id: session.user.id, name: person.name, profile_path: person.profile_path,
        }, { onConflict: 'user_id,actor_id' });
    if (error) return alert('Could not update saved actors. Please try again.');
    setSavedActors((prev) => isSaved
      ? prev.filter((aid) => aid !== person.id)
      : [...new Set([...prev, person.id])]);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-surface-container-lowest text-on-surface">
        <span className="material-symbols-outlined animate-spin text-4xl mb-4 text-primary">autorenew</span>
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center text-on-surface-variant px-6 text-center">
        <h2 className="font-headline text-2xl font-bold mb-2">Movie Not Found</h2>
        <button onClick={() => navigate(-1)} className="text-primary mt-4 font-body font-medium">Go Back</button>
      </div>
    );
  }

  const director = movie.credits?.crew?.find((c) => c.job === 'Director');
  const cast = movie.credits?.cast?.slice(0, 10) || [];
  const reviews = movie.reviews?.results?.slice(0, 5) || [];


  return (
    <div className="bg-surface-container-lowest text-on-surface min-h-[100dvh] pb-24 relative">

      {/* Hero Backdrop — absolute from top:0, extends behind the transparent TopNav */}
      <div className="absolute top-0 left-0 right-0 w-full h-[60vh] min-h-[450px]">
        {movie.backdrop_path ? (
          <img
            src={`${IMAGE_BASE}${movie.backdrop_path}`}
            alt={movie.title}
            loading="lazy"
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div className="w-full h-full bg-surface-container-highest" />
        )}
        {/* Multi-stop gradient mask: transparent → semi → pure #000000 for a smooth Neon Noir fade */}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.05) 30%, rgba(0,0,0,0.4) 55%, rgba(0,0,0,0.85) 80%, #000000 100%)',
          }}
        />
      </div>

      {/* Floating Action Bar — back + save, positioned below the TopNav */}
      <div className="fixed top-16 lg:top-[4.5rem] inset-x-0 z-50 px-4 pointer-events-none">
        <div className="max-w-3xl mx-auto flex items-center justify-between pointer-events-auto">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-full glass-panel flex items-center justify-center ghost-border hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-on-surface">arrow_back</span>
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className={`w-10 h-10 rounded-full glass-panel flex items-center justify-center transition-all ${
              saved ? 'bg-tertiary/20 ghost-border' : 'ghost-border hover:bg-surface-container-high'
            }`}
            style={saved ? { boxShadow: '0 0 15px rgba(171,159,255,0.4)' } : {}}
          >
            <span className={`material-symbols-outlined ${saved ? 'text-tertiary filled' : 'text-on-surface'}`}>
              {saved ? 'bookmark_added' : 'bookmark_add'}
            </span>
          </button>
        </div>
      </div>

      {/* Spacer to push content below the hero backdrop */}
      <div className="relative h-[60vh] min-h-[450px]" />

      {/* Main Content */}
      <main className="max-w-3xl mx-auto px-6 -mt-32 relative z-10">
        <div className="flex flex-col md:flex-row gap-6 items-start">
          {/* Poster */}
          <div className="w-32 md:w-48 shrink-0 rounded-xl overflow-hidden inner-glow hidden sm:block"
            style={{ boxShadow: '0 20px 50px rgba(0,0,0,0.6)' }}
          >
            <img src={`${POSTER_BASE}${movie.poster_path}`} alt={movie.title} loading="lazy" className="w-full h-auto" />
          </div>

          <div className="flex-1">
            <h1 className="font-headline text-4xl font-black leading-tight tracking-tight mb-1">
              {movie.title}{' '}
              <span className="font-normal text-on-surface-variant/80 text-2xl">({movie.release_date?.substring(0, 4)})</span>
            </h1>

            {director && (
              <p className="text-on-surface-variant text-sm mb-4 font-label font-medium uppercase tracking-widest">
                Directed by <span className="text-on-surface font-bold">{director.name}</span>
              </p>
            )}

            <div className="flex flex-wrap gap-2 mb-6">
              <span className="px-2 py-1 bg-surface-container-high rounded-md text-xs font-bold text-on-surface flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px] text-tertiary filled">star</span>
                {movie.vote_average?.toFixed(1)}
              </span>
              <span className="px-2 py-1 bg-surface-container-high rounded-md text-xs font-semibold text-on-surface-variant">
                {movie.runtime} min
              </span>
              {movie.genres?.map((g) => (
                <span key={g.id} className="stitch-chip text-xs !px-2 !py-1 !rounded-md">{g.name}</span>
              ))}
            </div>

            <h3 className="text-sm font-label text-on-surface font-bold uppercase tracking-wider mb-2">Overview</h3>
            <p className="text-on-surface-variant text-sm md:text-base leading-relaxed mb-8 font-body">{movie.overview}</p>
          </div>
        </div>

        {/* Section spacing — No-Line Rule: use vertical space instead of dividers */}
        <div className="h-8" />

        <MovieTools key={movie.id} movie={movie} />
        <Reviews key={'reviews-'+movie.id} movie={movie} />
        {/* Cast */}
        {cast.length > 0 && (
          <section className="mb-10">
            <h3 className="text-sm font-label text-on-surface font-bold uppercase tracking-wider mb-4">Cast</h3>
            <div className="flex overflow-x-auto gap-4 hide-scrollbar pb-2 -mx-6 px-6 sm:mx-0 sm:px-0">
              {cast.map((person) => {
                const isSavedActor = savedActors.includes(person.id);
                return (
                  <div key={person.id} className="flex-shrink-0 w-24 flex flex-col items-center relative">
                    <div className="w-20 h-20 rounded-full overflow-hidden mb-2 bg-surface-container-high ghost-border relative">
                      {person.profile_path ? (
                        <img src={`${POSTER_BASE}${person.profile_path}`} className="w-full h-full object-cover" alt={person.name} loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <span className="material-symbols-outlined text-outline">person</span>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleSaveActor(person)}
                      className={`absolute top-0 right-1 w-7 h-7 rounded-full flex items-center justify-center glass-panel z-10 transition-colors ${
                        isSavedActor ? 'bg-primary/90' : 'hover:bg-surface-container-high'
                      }`}
                      style={isSavedActor ? { boxShadow: '0 0 10px rgba(255,138,169,0.4)' } : {}}
                    >
                      <span className={`material-symbols-outlined text-[14px] ${isSavedActor ? 'text-on-surface filled' : 'text-on-surface'}`}>
                        favorite
                      </span>
                    </button>
                    <p className="text-xs font-body font-medium text-on-surface text-center line-clamp-1">{person.name}</p>
                    <p className="text-[10px] text-on-surface-variant text-center line-clamp-1 font-body">{person.character}</p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ═══ TMDB community reviews ═══ */}
        <ReviewsSection reviews={reviews} />
      </main>
    </div>
  );
}
