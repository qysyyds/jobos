'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
import {Button} from '@/components/ui/button';
export function AccountMenu(){const [email,setEmail]=useState<string|null>(null);const [error,setError]=useState('');const router=useRouter();
 useEffect(()=>{const db=createClient();const {data:{subscription}}=db.auth.onAuthStateChange((_event,session)=>setEmail(session?.user.email??null));return ()=>subscription.unsubscribe();},[]);
 return <div className="flex items-center gap-3 text-xs">{email?<><span className="hidden sm:inline">{email}</span><Button size="sm" variant="outline" onClick={async()=>{const {error}=await createClient().auth.signOut();if(error){setError(error.message);return;}router.replace('/login');router.refresh();}}>Sign out</Button></>:<Link href="/login" className="font-medium text-primary">Sign in</Link>}{error&&<span role="alert">{error}</span>}</div>;
}
