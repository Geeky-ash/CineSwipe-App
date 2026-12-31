import { memo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import './SwipeDeck.css';
import { GENRE_MAP, getGenreLabel } from '../services/tmdb';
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
    GENRE_MAP[movie.genre_ids?.[1]],
  ].filter(Boolean).join('  \u00b7  ');

  return (
    <motion.article
      ref={card}
      inert={!active}
      aria-label={movie.title}
      className="swipe-card absolute inset-0 select-none touch-pan-y"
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
      <div className="swipe-art">
        <picture className="pointer-events-none">
          <source media="(min-width: 1024px)" srcSet={`${imageBase}/w1280${movie.backdrop_path || movie.poster_path}`} />
          <img src={`${imageBase}/w780${movie.poster_path || movie.backdrop_path}`} alt="" draggable={false}
            decoding="async" fetchPriority={depth === 0 ? 'high' : 'low'} />
        </picture>
        {depth === 0 && <>
          <motion.div aria-hidden="true" className="absolute inset-0 active:cursor-grabbing"
            onPanStart={active ? start : undefined} onPan={active ? move : undefined} onPanEnd={active ? release : undefined} />
          <motion.span style={{ opacity: save }} aria-hidden="true" className="swipe-stamp swipe-stamp-like">{matching ? 'Like' : 'Save'}</motion.span>
          <motion.span style={{ opacity: skip }} aria-hidden="true" className="swipe-stamp swipe-stamp-pass">Pass</motion.span>
        </>}
      </div>
      <div className="swipe-caption">
        <div className="swipe-meta">
          <span>{metadata}</span>
          {movie.vote_count > 0 && Number.isFinite(movie.vote_average) && (
            <span className="swipe-rating"><b>{movie.vote_average.toFixed(1)}</b><span>/10 TMDB</span></span>
          )}
        </div>
        <h2>{movie.title}</h2>
        {movie.overview && <p className="swipe-synopsis">{movie.overview}</p>}
        <div className="swipe-links">
          <button type="button" aria-label="Watch trailer" onClick={()=>setPreview(true)}>Trailer <span aria-hidden="true">↗</span></button>
          {!matching && <button type="button" aria-label="View movie details" onClick={() => navigate(`/movie/${movie.id}`)}>Details <span aria-hidden="true">↗</span></button>}
        </div>
        <div className="swipe-actions">
          <button type="button" aria-label="Skip movie" onClick={() => choose(-1)}>Pass</button>
          <button type="button" aria-label={matching ? 'Like for match' : 'Save to watchlist'} onClick={() => choose(1)}>{matching ? 'Like' : 'Like & save'}</button>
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
