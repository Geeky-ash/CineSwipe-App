import { supabase } from './supabase';
import { readSetting } from './discovery';

let errors = 0;
export function track(kind) {
  if (!supabase || !readSetting('cine.metrics',false) || navigator.doNotTrack === '1') return;
  if (kind.endsWith('_error') && ++errors > 8) return;
  Promise.resolve(supabase.rpc('cine_count',{kind})).catch(()=>{});
}

export function monitor() {
  const report = () => track('runtime_error');
  window.addEventListener('error', report);
  window.addEventListener('unhandledrejection', report);
  track('visit');
  window.addEventListener('load',()=>{
    const nav=performance.getEntriesByType('navigation')[0];
    if(nav) track(performance.now()-nav.startTime>3000?'slow_start':'fast_start');
  },{once:true});
}
