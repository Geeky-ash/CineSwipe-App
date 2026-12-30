import { memo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { getGenreLabel } from '../services/tmdb';
import { swipeDirection } from '../lib/swipe';

import { Trailer } from './MovieTools';
import { feedback } from '../lib/discovery';

const imageBase = 'https://image.tmdb.org/t/p';
const spring = { type: 'spring', stiffness: 510, damping: 39 };
const positions = {
  front: { scale: 1, y: 0, opacity: 1 },
  next: { scale: 0.96, y: 12, opacity: 0.8 },
  preload: { scale: 0.94, y: 12, opacity: 0 },
  leave: (targetX) => ({
    x: targetX,
    opacity: 0,
    transition: { duration: 0.22, ease: [0.24, 0.62, 0.42, 1] },
  }),
};

function MovieCard({ movie, depth, onChoose, matching }) {
  const [preview,setPreview] = useState(false);
  const navigate = useNavigate();
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const card = useRef(null);
  const committed = useRef(false);
  const startX = useRef(0);
  const x = useMotionValue(0);
  const rotation = useTransform(x, [-300, 300], [-7, 7]);
  const save = useTransform(x, [12, 88], [0, 1]);
  const skip = useTransform(x, [-88, -12], [1, 0]);
  const active = depth === 0 && present;

  function choose(direction) {
    if (!active || committed.current) return;
    committed.current = true;
    feedback();
    const distance = Math.max(card.current.clientWidth + 60, Math.abs(x.get()) + 80);
    onChoose(movie, direction, direction * distance);
  }

  // Pan reports one update per frame. Only the release changes React state.
  function start() {
    x.stop();
    startX.current = x.get();
  }

  function move(_, { offset }) {
    if (!committed.current) x.set(startX.current + offset.x);
  }

  function release(event, info) {
    if (committed.current || !card.current) return;
    const direction = event.type === 'pointercancel' ? 0 : swipeDirection(info, card.current.clientWidth);
    if (direction) choose(direction);
    else if (reduced) x.jump(0);
    else animate(x, 0, spring);
  }

  const metadata = [
    movie.release_date?.slice(0, 4),
    getGenreLabel(movie.genre_ids),
    movie.vote_average > 0 && `★ ${movie.vote_average.toFixed(1)}`,
  ].filter(Boolean).join('  ·  ');

  return (
    <motion.article
      ref={card}
      inert={!active}
      aria-label={movie.title}
      className="absolute inset-0 select-none touch-pan-y overflow-hidden rounded-[28px] bg-surface-container-high"
      style={{
        x, rotate: reduced ? 0 : rotation,
        zIndex: present ? 3 - depth : 4,
        willChange: depth === 0 ? 'transform' : 'auto',
        pointerEvents: active ? 'auto' : 'none',
        cursor: active ? 'grab' : 'default',
      }}
      variants={positions}
      initial={false}
      animate={['front', 'next', 'preload'][depth]}
      exit={reduced ? { opacity: 0 } : 'leave'}
      transition={reduced ? { duration: 0 } : spring}
    >
      <picture className="pointer-events-none">
        <source media="(min-width: 1024px)" srcSet={`${imageBase}/w1280${movie.backdrop_path || movie.poster_path}`} />
        <img
          src={`${imageBase}/w780${movie.poster_path}`}
          alt=""
          draggable={false}
          decoding="async"
          fetchPriority={depth === 0 ? 'high' : 'low'}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </picture>
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black via-black/35 to-transparent" />

      {depth === 0 && (
        <>
          {/* Keep the gesture surface separate from the clickable controls. */}
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 active:cursor-grabbing"
            onPanStart={active ? start : undefined}
            onPan={active ? move : undefined}
            onPanEnd={active ? release : undefined}
          />
          <motion.span style={{ opacity: save }} aria-hidden="true"
            className="pointer-events-none absolute left-6 top-6 rounded-xl bg-emerald-300 px-4 py-2 font-bold text-black">{matching ? 'Like' : 'Save'}</motion.span>
          <motion.span style={{ opacity: skip }} aria-hidden="true"
            className="pointer-events-none absolute right-6 top-6 rounded-xl bg-white px-4 py-2 font-bold text-black">Skip</motion.span>
        </>
      )}

      <div className="absolute bottom-0 inset-x-0 p-5 sm:p-8 pointer-events-none bg-gradient-to-t from-black/90 to-transparent">
        <h2 className="font-headline text-3xl lg:text-5xl font-black leading-tight text-white mb-2 tracking-tighter uppercase break-words line-clamp-3">
          {movie.title}
        </h2>
        <p className="text-primary text-xs font-headline font-bold uppercase tracking-[0.16em] mb-3">{metadata}</p>
        <p className="text-white/80 text-sm line-clamp-2 max-w-[65ch] leading-relaxed mb-5">{movie.overview}</p>
        <div className="flex items-center gap-2 sm:gap-4 [&>button]:pointer-events-auto">
          <button
            aria-label="Skip movie"
            onClick={() => choose(-1)}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 active:bg-white/20 transition-colors"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
          <button
            aria-label={matching ? 'Like for match' : 'Save to watchlist'}
            onClick={() => choose(1)}
            className="w-16 h-16 rounded-full flex items-center justify-center bg-primary transition-transform active:scale-95 shadow-[0_0_24px_#ff8aa944]"
          >
            <span className="material-symbols-outlined text-on-primary-fixed text-3xl filled">favorite</span>
          </button>
          <button aria-label="Watch trailer" onClick={()=>setPreview(true)} className="w-12 h-12 rounded-full bg-white/10 grid place-items-center hover:bg-white/20">
            <span className="material-symbols-outlined">play_arrow</span>
          </button>
          {!matching && <button
            aria-label="View movie details"
            onClick={() => navigate(`/movie/${movie.id}`)}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 active:bg-white/20 transition-colors ml-auto"
          >
            <span className="material-symbols-outlined">info</span>
          </button>}
        </div>
      </div>
      {preview && active && <Trailer movie={movie} close={()=>setPreview(false)} />}
    </motion.article>
  );
}

const SwipeDeck = memo(function SwipeDeck({ movies, onSwipe, matching = false }) {
  const [exitX, setExitX] = useState(0);

  function choose(movie, direction, targetX) {
    setExitX(targetX);
    onSwipe(movie, direction);
  }

  return (
    <AnimatePresence initial={false} custom={exitX}>
      {movies.slice(0, 3).map((movie, depth) => (
        <MovieCard matching={matching} key={movie.id} movie={movie} depth={depth} onChoose={choose} />
      ))}
    </AnimatePresence>
  );
});

export default SwipeDeck;
