import { supabase } from '../lib/supabase';
import { tasteQueue } from '../lib/taste';

export async function taste(account,action,args={}) {
  const {data,error} = await supabase.rpc('cine_taste',{...args,account,action});
  if (error) throw error;
  return data;
}

let current;
export function votesFor(account) {
  if (current?.account !== account) {
    current = {account,...tasteQueue((action,args)=>taste(account,action,args))};
  }
  return current;
}
