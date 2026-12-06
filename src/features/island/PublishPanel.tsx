import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Check, Copy, LogOut, Send } from 'lucide-react';
import type { Island } from '../../game/island';
import { addressFor } from '../../game/ocean';
import { getSupabase } from '../../services/supabaseClient';
import { islandShareUrl, type CloudReceipt } from '../../services/cloudProtocol';
import './publish.css';

interface Props {
  document?:Island;
  onPublish?:()=>Promise<CloudReceipt>;
  onVisit?:(id:string)=>void;
  onBusyChange:(busy:boolean)=>void;
  accountOnly?:boolean;
}

export default function PublishPanel({document:doc,onPublish,onVisit,onBusyChange,accountOnly=false}:Props) {
  const [session,setSession]=useState<Session|null>(null),[loading,setLoading]=useState(true);
  const [mode,setMode]=useState<'signup'|'signin'>('signup');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [receipt,setReceipt]=useState<CloudReceipt|null>(null),[copied,setCopied]=useState('');
  const alive=useRef(true);
  useEffect(()=>{
    alive.current=true;
    try {
      const client=getSupabase();
      void client.auth.getSession().then(({data,error})=>{if(!alive.current)return;if(error)setError('Please sign in again. Your draft is safe.');setSession(data.session);setLoading(false);}).catch(()=>{if(alive.current){setLoading(false);setError('Sign-in could not be loaded. Your draft is safe.');}});
      const {data:{subscription}}=client.auth.onAuthStateChange((event,next)=>{if(alive.current){setSession(next);setLoading(false);if(event==='SIGNED_OUT')setReceipt(null);}});
      return()=>{alive.current=false;subscription.unsubscribe();};
    } catch(e) {setLoading(false);setError(e instanceof Error?e.message:'Online publishing is unavailable.');}
    return()=>{alive.current=false;};
  },[]);
  useEffect(()=>{onBusyChange(busy);return()=>onBusyChange(false);},[busy,onBusyChange]);
  const authenticate=async()=>{
    if(busy)return;setBusy(true);setError('');setNotice('');
    try {
      const client=getSupabase();
      if(mode==='signup') {
        const {data,error}=await client.auth.signUp({email:email.trim(),password,options:{emailRedirectTo:`${location.origin}${location.pathname}`}});
        if(error)throw error;
        setPassword('');
        if(data.session)setSession(data.session);
        else {setNotice('Check your email to confirm your account. The link brings you back here. Then sign in and choose Publish. Your island is saved on this device.');setMode('signin');}
      } else {
        const {data,error}=await client.auth.signInWithPassword({email:email.trim(),password});
        if(error)throw error;
        setSession(data.session);setPassword('');
      }
    } catch(e) {if(alive.current)setError(e instanceof Error?e.message:'Sign-in did not finish. Please try again.');}
    finally {if(alive.current)setBusy(false);}
  };
  const publish=async()=>{
    if(busy||!onPublish)return;setBusy(true);setError('');setNotice('');
    try {const next=await onPublish();if(alive.current)setReceipt(next);}
    catch(e){if(alive.current)setError(e instanceof Error?e.message:'Publishing did not finish. Your local draft is safe.');}
    finally{if(alive.current)setBusy(false);}
  };
  const signOut=async()=>{
    setBusy(true);setError('');
    try {const {error}=await getSupabase().auth.signOut({scope:'local'});if(error)throw error;setSession(null);setReceipt(null);}
    catch {if(alive.current)setError('Sign-out did not finish. Please try again.');}
    finally{if(alive.current)setBusy(false);}
  };
  const copy=async(value:string,label:string)=>{
    try{await navigator.clipboard.writeText(value);setCopied(label);}catch{setNotice('Select and copy the text below.');}
  };
  const share=receipt?islandShareUrl(receipt.id,location.href):'';
  return <div className="publish-panel">
    {loading?<p role="status">Checking sign-in…</p>:receipt?<>
      <p className="publish-success" role="status"><Check size={18}/> Your island is published.</p>
      <p className="modal-intro">A little story, ready for visitors. Your editable copy is still saved on this device.</p>
      <p className="publish-address">{addressFor(receipt.siteId!)}</p>
      <label className="field-label">YOUR ISLAND LINK<input aria-label="Published island link" readOnly value={share} onFocus={e=>e.target.select()}/></label>
      <div className="form-actions"><button className="secondary-button" onClick={()=>void copy(share,'link')}><Copy size={15}/>{copied==='link'?'Copied':'Copy link'}</button><button className="primary-button" onClick={()=>onVisit?.(receipt.id)}>Visit published island</button></div>
      <p className="notice">Your island can now be discovered in the shared sea. Its link also opens directly on another device.</p>
    </>:session?<>
      <div className="publish-account"><span>Signed in as <strong>{session.user.email}</strong></span><button className="text-button" disabled={busy} onClick={()=>void signOut()}><LogOut size={13}/> Sign out</button></div>
      {accountOnly?<p className="modal-intro">Your account islands are in My islands. Opening one makes a local editable copy; publishing shares your next snapshot.</p>:<><p className="modal-intro">Publish <strong>{doc?.name}</strong> by {doc?.author}. Anyone with its link can visit and read your creator note and story points.</p>
      <p className="notice">Your address is assigned automatically and stays with this island. Later edits stay local until you publish again.</p>
      <button className="primary-button full-width" disabled={busy} onClick={()=>void publish()}><Send size={16}/>{busy?'Publishing…':'Publish island'}</button>
      </>}
      {error.includes('beta invitation')&&<div className="publish-invite"><p>Ask the beta host to approve this account, then retry.</p><label className="field-label">BETA ACCOUNT ID<input aria-label="Beta account ID" readOnly value={session.user.id}/></label><button className="text-button" onClick={()=>void copy(session.user.id,'account')}>{copied==='account'?'Copied':'Copy account ID'}</button></div>}
    </>:<>
      <p className="modal-intro">{accountOnly?'Sign in to find your account islands on this device. Exploring and building never require an account.':'Your island is ready when you are. Create an account or sign in to publish it. Your work is already saved on this device.'}</p>
      <div className="publish-tabs"><button type="button" disabled={busy} aria-pressed={mode==='signup'} onClick={()=>{setMode('signup');setError('');}}>Create account</button><button type="button" disabled={busy} aria-pressed={mode==='signin'} onClick={()=>{setMode('signin');setError('');}}>Sign in</button></div>
      <form onSubmit={e=>{e.preventDefault();void authenticate();}}>
        <label className="field-label">EMAIL<input aria-label="Account email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)} disabled={busy}/></label>
        <label className="field-label">PASSWORD<input aria-label="Account password" type="password" autoComplete={mode==='signup'?'new-password':'current-password'} minLength={mode==='signup'?8:undefined} required value={password} onChange={e=>setPassword(e.target.value)} disabled={busy}/></label>
        <button className="primary-button full-width" type="submit" disabled={busy}>{busy?'One moment…':mode==='signup'?'Create account':'Sign in'}</button>
      </form>
      <p className="notice">Online publishing is limited to invited beta accounts for now. Building locally stays open to everyone.</p>
    </>}
    {notice&&<p className="notice" role="status">{notice}</p>}
    {error&&<p className="publish-error" role="alert">{error}</p>}
  </div>;
}
