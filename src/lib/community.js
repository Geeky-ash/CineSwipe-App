import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { track } from './metrics';

export async function result(query) {
  const {data,error} = await query;
  if (error) throw error;
  return data;
}

export function explain(error) {
  if(error.message==='expired')return 'This room is closed or unavailable.';
  if(error.message==='limit')return 'Limit reached. Try again later.';
  if(error.message==='mutual')return 'Chat requires an active mutual match.';
  if (error.message === 'post_limit') return 'You posted eight times this minute. Try again in a minute.';
  if (error.message === 'club_limit') return 'You can create up to ten clubs.';
  if (error.code === '23514') return 'Check the length and remove blank fields.';
  if (error.code === '23505') return 'That name or entry is already taken.';
  if (error.code === '23503') return 'Set up your public handle in Profile first.';
  if (error.code === '42501') return 'You do not have access to this item.';
  if (error.code === 'PGRST116') return 'This link is unavailable or has expired.';
  if (['42P01','PGRST205','PGRST202'].includes(error.code) || !supabase) return 'Community services are not configured yet.';
  return 'Could not connect. Please try again.';
}

// Keep the last successful result visible during refresh. Ignore stale responses.
export function useCommunity(load, interval = 0) {
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const writing = useRef(false);
  const seq = useRef(0);
  const refresh = useCallback(async () => {
    const token = ++seq.current;
    try {
      if (!supabase) throw Error();
      const next = await load();
      if (token === seq.current) { setData(next); setError(''); }
    } catch (e) {
      if (token === seq.current) { setError(explain(e)); track('community_error'); }
    }
  },[load]);

  const invalidate = useCallback(() => { seq.current++; }, []);
  useEffect(()=>{
    refresh();
    const timer = interval && setInterval(()=>{if(!document.hidden && !writing.current) refresh();},interval);
    return ()=>{invalidate(); clearInterval(timer);};
  },[refresh,interval,invalidate]);

  async function run(action) {
    if (writing.current) return false;
    writing.current = true;
    invalidate();
    setBusy(true);
    try {
      await action();
      await refresh();
      return true;
    } catch (e) {
      setError(explain(e));
      track('community_error');
      return false;
    } finally { writing.current = false; setBusy(false); }
  }
  return {data,error,refresh,busy,run};
}
