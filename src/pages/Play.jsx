import {useCallback,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {Share,Notice} from '../components/CommunityUI';
import {catalogueList} from '../services/catalogue';
import {GENRE_MAP} from '../services/tmdb';
import {useCommunity} from '../lib/community';
import {comparison,dayIndex} from '../lib/tasteJournal';
import {feedback} from '../lib/discovery';

const modes=['Daily clues','Blind pick','Roulette','Taste quiz'];
const questions=[['Slow burn','Nonstop action'],['Sci-fi','Fantasy'],['Romance','Horror'],['Laugh','Cry'],['Happy ending','Open ending']];
function Quiz({friend}){
  const [answers,set]=useState('');
  const pair=questions[answers.length];
  const score=comparison(answers,friend);
  return <section className="cine-panel space-y-4">
    {pair?<><small>QUESTION {answers.length+1} OF 5</small><h2>Which would you choose?</h2>
      {pair.map((choice,i)=><button className="cine-pill mr-2" key={choice} onClick={()=>set(answers+i)}>{choice}</button>)}</>:
      <><h2>{score===null?'Compare with a friend':score+'% of answers in common'}</h2>
        <p>{questions.map((q,i)=>q[answers[i]]).join(' · ')}</p>
        <p>The link includes your five choices. Anyone with it can compare.</p>
        <Share path={'/play?quiz='+answers}/><button className="cine-pill" onClick={()=>set('')}>Start over</button></>}
  </section>;
}
function Game({mode}){
  const [genre,setGenre]=useState('');
  const [minutes,setMinutes]=useState('');
  const [index,setIndex]=useState(0);
  const [revealed,reveal]=useState(false);
  const [clue,setClue]=useState(1);
  const [guess,setGuess]=useState('');
  const [day]=useState(()=>new Date().toISOString().slice(0,10));
  const daily=mode===modes[0];
  const query=useCommunity(useCallback(async()=>{
    const list=await catalogueList(daily?'movie/top_rated':'discover/movie',{
      'vote_count.gte':200,include_adult:false,...(genre?{with_genres:genre}:{}),
      ...(minutes?{'with_runtime.lte':minutes,'with_runtime.gte':40}:{})
    });
    return list.filter(f=>!f.adult&&f.poster_path&&f.overview&&f.title&&f.release_date);
  },[genre,minutes,daily]));
  const pool=query.data||[];
  const movie=pool[daily?dayIndex(day,pool.length):index%pool.length];
  const shown=revealed||mode==='Roulette';
  function reset(){setIndex(0);reveal(false);}
  return <section className="cine-panel space-y-4">
    {!daily && <div className="flex flex-wrap gap-2">
      <select aria-label="Mood" className="cine-tool" value={genre} onChange={e=>{reset();setGenre(e.target.value);}}>
        <option value="">Any mood</option><option value="35">Lighthearted</option><option value="53">Tense</option><option value="10749">Romantic</option><option value="12">Adventurous</option>
      </select>
      <select className="cine-tool" aria-label="Time available" value={minutes} onChange={e=>{reset();setMinutes(e.target.value);}}>
        <option value="">Any length</option>{[90,120,150].map(n=><option key={n} value={n}>Under {n+1} min</option>)}
      </select>
    </div>}
    <Notice query={query}/>
    {query.data&&!movie&&<p>No titles found. Try a different mood or length.</p>}
    {movie&&<div key={movie.id} className="play-film space-y-4">
      {shown?<><Link to={'/movie/'+movie.id}><img className="rounded-2xl w-44 mx-auto" src={'https://image.tmdb.org/t/p/w342'+movie.poster_path} alt=""/><h2 className="mt-4">{movie.title} ↗</h2></Link>
        {daily&&<p>{guess.trim().toLowerCase()===movie.title.toLowerCase()?'Correct!':guess?'Your guess was '+guess:'Come back tomorrow for a new film.'}</p>}</>:daily?
        <><small>GUESS THE FILM · {day} UTC</small>
        {[movie.release_date.slice(0,4),movie.genre_ids.map(id=>GENRE_MAP[id]).join(' · '),movie.overview].slice(0,clue).map((text,i)=><p key={i}>{i+1}. {text}</p>)}
        <input className="cine-input" aria-label="Movie title" placeholder="Your guess" value={guess} onChange={e=>setGuess(e.target.value)}/>
        {clue<3&&<button className="cine-pill mr-2" onClick={()=>setClue(clue+1)}>Next clue</button>}</>:<small>LET THE STORY DECIDE</small>}
      {!daily&&<p>{movie.overview}</p>}
      {!shown&&<button className="cine-pill primary mr-2" onClick={()=>reveal(true)}>Reveal film</button>}
      {!daily&&pool.length>1&&<button className="cine-pill" onClick={()=>{feedback();reveal(false);setIndex((index+1+Math.floor(Math.random()*(pool.length-1)))%pool.length);}}>{shown?'Spin again':'Next story'}</button>}
    </div>}
  </section>;
}
export default function Play(){
  const [params]=useSearchParams();
  const friend=params.get('quiz');
  const [mode,setMode]=useState(friend?modes[3]:modes[0]);
  return <main className="cine-studio">
    <Link to="/discover">← Discover</Link><h1>After hours</h1>
    <div className="flex flex-wrap gap-2 mb-5">{modes.map(m=><button key={m} className={'cine-pill '+(m===mode?'primary':'')} onClick={()=>setMode(m)}>{m}</button>)}</div>
    {mode===modes[3]?<Quiz friend={friend}/>:<Game key={mode} mode={mode}/>}
  </main>;
}
