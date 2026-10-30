'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
import {Button} from '@/components/ui/button';
import {Card} from '@/components/ui/card';
export function AuthForm(){
 const router=useRouter(); const [mode,setMode]=useState<'login'|'signup'>('login');
 const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState('');
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setMessage('');try{
  const db=createClient();
  const result= mode==='login' ? await db.auth.signInWithPassword({email,password}) : await db.auth.signUp({email,password});
  if(result.error) throw result.error;
  if(result.data.session) {router.replace('/dashboard');router.refresh();}
  else setMessage('Check your email to confirm your account, then return here to sign in.');
 }catch(e){setMessage(e instanceof Error?e.message:'Could not sign in. Please try again.');}finally{setBusy(false);}}
 return <Card className="mx-auto max-w-md"><h1 className="text-2xl font-semibold">{mode==='login'?'Sign in to JobOS':'Create your JobOS account'}</h1><p className="my-4 text-sm text-muted-foreground">Save jobs and track applications in your private workspace.</p><form onSubmit={submit} className="space-y-4"><label className="block text-sm">Email<input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 block w-full rounded border border-border p-3"/></label><label className="block text-sm">Password<input required type="password" minLength={mode==='signup'?8:1} autoComplete={mode==='signup'?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} className="mt-2 block w-full rounded border border-border p-3"/></label><Button disabled={busy} type="submit">{busy?'Please wait…':mode==='login'?'Sign in':'Create account'}</Button></form><p role="status" className="my-4 text-sm">{message}</p><Button variant="ghost" disabled={busy} onClick={()=>{setMode(mode==='login'?'signup':'login');setMessage('');}}>{mode==='login'?'New here? Create account':'Already registered? Sign in'}</Button></Card>;
}
