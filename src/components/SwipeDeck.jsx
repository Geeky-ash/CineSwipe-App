import { memo, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform } from 'framer-motion';
import { Heart, Play, RotateCcw, X } from 'lucide-react';
import { getGenreLabel } from '../services/tmdb';
import { filmInfo } from '../services/catalogue';
import { swipeDirection } from '../lib/swipe';
import { Trailer } from './MovieTools';
import { feedback } from '../lib/discovery';
import './SwipeDeck.css';

const spring = { type: 'spring', stiffness: 510, damping: 39 };
const positions = {
  front: { scale: 1, y: 0 },
  next: { scale: 0.94, y: -9 },
  third: { scale: 0.87, y: -17 },
  leave: target => ({ x: target, opacity: 0, transition: { duration: 0.23, ease: [0.24, 0.62, 0.42, 1] } }),
};

function Poster({movie,depth,choose,matching,drag}) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const active = depth === 0 && present;
  const startX = useRef(0);
  const moved = useRef(false);
  const x = useMotionValue(0);
  const rotation = useTransform(x, [-300,300], [-7,7]);

  function move(_, {offset}) {
    moved.current = true;
    x.set(startX.current + offset.x);
    drag.set(x.get());
  }

  function release(event,info) {
    drag.set(0);
    const direction = event.type === 'pointercancel' ? 0 : swipeDirection(info,width.current);
    if (direction) choose(direction,x.get());
    else if (reduced) x.jump(0);
    else animate(x,0,spring);
  }
  const width = useRef(360);
  const art = <img src={'https://image.tmdb.org/t/p/w780'+(movie.poster_path || movie.backdrop_path)}
    alt="" draggable={false} decoding="async" fetchPriority={depth===0?'high':'low'}/>;
  return <motion.div inert={!active} className={depth>0?'swipe-art behind':'swipe-art'}
    style={{x,rotate:reduced?0:rotation,zIndex:present?3-depth:4,pointerEvents:active?'auto':'none'}}
    variants={positions} initial={false} animate={['front','next','third'][depth]}
    exit={reduced?{opacity:0,transition:{duration:0}}:'leave'} transition={reduced?{duration:0}:spring}
    onPointerDown={event=>{moved.current=false; width.current=event.currentTarget.clientWidth;}}
    onPanStart={active?()=>{x.stop();startX.current=x.get();}:undefined}
    onPan={active?move:undefined} onPanEnd={active?release:undefined}>
    {matching ? art : <Link to={'/movie/'+movie.id} aria-label={'View details for '+movie.title}
      draggable={false} onClick={event=>{if(event.detail && moved.current) event.preventDefault();}}>{art}</Link>}
  </motion.div>;
}

function Caption({movie,matching,preview}) {
  const [minutes,setMinutes] = useState(movie.runtime);
  useEffect(()=>{
    if(movie.runtime) return;
    const controller = new AbortController();
    // Skip detail requests for posters that only flash by during rapid swiping.
    const timer = setTimeout(()=>{
      filmInfo(movie.id,controller.signal).then(data=>{
        if(!controller.signal.aborted) setMinutes(data.runtime);
      }).catch(()=>{ /* Keep the available metadata when offline. */ });
    },350);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[movie.id,movie.runtime]);
  const duration = minutes>0 ? [Math.floor(minutes/60)+'h',minutes%60+'m'].filter(v=>v[0]!=='0').join(' ') : '';
  const score = movie.vote_count>0 && movie.vote_average>0 && Number.isFinite(movie.vote_average);
  return <div className="swipe-caption">
    <div aria-live="polite" aria-atomic="true" className="min-w-0">
      <h2 title={movie.title}>{matching?movie.title:<Link to={'/movie/'+movie.id}>{movie.title}</Link>}</h2>
      <div className="swipe-meta">
        {[movie.release_date?.slice(0,4),getGenreLabel(movie.genre_ids),duration].filter(Boolean).map(label=><span key={label}>{label}</span>)}
        {score && <span className="swipe-rating" title="TMDB audience rating">{movie.vote_average.toFixed(1)}/10 TMDB</span>}
      </div>
    </div>
    <button className="swipe-play" type="button" aria-label="Watch trailer" title="Watch trailer" onClick={preview}><Play size={18} fill="currentColor"/></button>
  </div>;
}

const SwipeDeck = memo(function SwipeDeck({movies,onSwipe,matching=false,onUndo}) {
  const [exitX,setExitX] = useState(0);
  const [preview,setPreview] = useState(false);
  const stack = useRef(null);
  const drag = useMotionValue(0);
  const reduced = useReducedMotion();
  const pass = useTransform(drag,[-85,0],[1.13,1]);
  const like = useTransform(drag,[0,85],[1,1.13]);
  const movie = movies[0];
  if(!movie) return null;

  function choose(direction,offset=0) {
    feedback();
    setExitX(direction*Math.max(stack.current.clientWidth+60,Math.abs(offset)+80));
    onSwipe(movie,direction);
  }
  return <div className="swipe-deck">
    <div ref={stack} className="swipe-stack">
      <AnimatePresence initial={false} custom={exitX}>
        {movies.slice(0,3).map((item,depth)=><Poster key={item.id} movie={item} {...{depth,matching,drag,choose}}/>)}
      </AnimatePresence>
    </div>
    <Caption key={movie.id} movie={movie} matching={matching} preview={()=>setPreview(true)}/>
    <div className="swipe-actions">
      <motion.button type="button" aria-label="Skip movie" title="Pass" style={{scale:reduced?1:pass}} onClick={()=>choose(-1)}><X/></motion.button>
      {!matching&&<button type="button" className="swipe-undo" aria-label="Undo last swipe" title="Undo last swipe" disabled={!onUndo} onClick={onUndo}><RotateCcw/></button>}
      <motion.button className="swipe-like" type="button" aria-label={matching?'Like for match':'Like and save to watchlist'} title={matching?'Like':'Like and save'} style={{scale:reduced?1:like}} onClick={()=>choose(1)}><Heart/></motion.button>
    </div>
    {preview&&<Trailer movie={movie} close={()=>setPreview(false)}/>}
  </div>;
});

export default SwipeDeck;
