'use client';
import {useEffect,useState} from 'react';
import {FiAlertTriangle,FiMapPin} from 'react-icons/fi';
import {API,api,fmt,type Analysis,type Incident} from '../../lib/cti';
import {names} from '../ThreatMap';
import styles from './Alerts.module.css';

const levels = ['Critical','High','Medium','Low','Unknown'];
const colors = ['#efa0ab','#e8b18d','#e1cf8b','#91d5b4','#a7b6c9'];
const regions = ['Africa','Asia','Europe','North America','South America','Oceania'];
type Matches = {exact:number;shared:number;similar?:{id:string;title:string;description:string;score:number}[]};
type Report = Incident & {matches?:Matches;measurements?:{kind:string;value:string;sentence:string}[];estimated?:boolean;level:string;reason:string;evidence:string;summary:string};
type Feed = {available:boolean;weightedAvailable?:boolean;categoryAvailable?:boolean;fourAvailable?:boolean;expandedAvailable?:boolean;estimated:number;items:Report[];total:number;counts:Record<string,number>};
type Props = {filter:string; revision:number; initialModel?:string; onMap:(code:string)=>void};

export default function Alerts({filter,revision,onMap,initialModel='expanded'}:Props){
 const [model,setModel]=useState(initialModel);
 const ml=model!=='rules';
 const [unique,setUnique]=useState(true);
 const [region,setRegion]=useState('');
 const [level,setLevel]=useState('');
 const [page,setPage]=useState({filter,start:0});
 const offset=page.filter===filter?page.start:0;
 const setOffset=(start:number)=>setPage({filter,start});
 const [result,setResult]=useState<{key:string;feed?:Feed}>();
 const query=new URLSearchParams(filter);
 query.delete('from');query.delete('to');
 const path='/api/alerts?'+new URLSearchParams({ ...Object.fromEntries(query),region,level,uniqueSources:unique?'1':'0',uniqueDescriptions:unique?'1':'0',ml:ml?'1':'0',model,offset:String(offset)});
 const key=path+'#'+revision;
 useEffect(()=>{
  const controller=new AbortController();
  api<Feed>(path,controller.signal).then(feed=>setResult({key,feed}))
   .catch(()=>{if(!controller.signal.aborted)setResult({key})});
  return ()=>controller.abort();
 },[key,path]);
 const feed=result?.key===key?result.feed:undefined;
 function select(value:string){setLevel(value);setOffset(0)}
 return <>
 <div className={styles.actions}>
 <button aria-pressed={unique} onClick={()=>{setUnique(!unique);setOffset(0)}}>
 {unique?'Show all incidents':'Hide repeated URLs and descriptions'}
 </button>
 <span>{unique?'Repeated URLs and identical descriptions are grouped by highest severity.':'Counting every incident, including repeated URLs and descriptions.'}</span>
 </div>
 <section className={styles.tiles} aria-label="Severity filters">
 {levels.map((name,i)=><button className="ct-panel" key={name} aria-pressed={level===name} onClick={()=>select(name===level?'':name)}>
 <span style={{color:colors[i]}}><FiAlertTriangle/> {name}</span>
 <strong>{feed?fmt(feed.counts[name]||0):'—'}</strong></button>)}
 </section>
 <section className="ct-panel">
 <header className="ct-panel-head"><div><h2>Incident alerts</h2>
 <p aria-live="polite">{feed?fmt(feed.total)+' matching records · newest first':'Historical records'}</p></div>
 <div className={styles.actions}>
 <button onClick={()=>{setRegion('');setLevel('');setUnique(true);setModel(initialModel);setOffset(0)}}>Reset alert filters</button>
 <select aria-label="Region" value={region} onChange={e=>{setRegion(e.target.value);setOffset(0)}}>
 <option value="">All regions</option>{regions.map(r=><option key={r}>{r}</option>)}</select>
 <select aria-label="Severity" value={level} onChange={e=>select(e.target.value)}>
 <option value="">All severities</option>{levels.map(l=><option key={l}>{l}</option>)}</select>
 </div></header>
 {feed&&(feed.available||feed.weightedAvailable)&&<div className={styles.actions}>
 <select aria-label="Severity model" value={(model==='expanded'&&!feed.expandedAvailable)?'baseline':model} onChange={e=>{setModel(e.target.value);setOffset(0)}}>
 <option value="baseline">Baseline ML</option>
 {feed.weightedAvailable&&<option value="weighted">Weighted ensemble ML</option>}
 {feed.categoryAvailable&&<option value="category">Weighted + category models</option>}
 {feed.fourAvailable&&<option value="four">Category + four-class fallback</option>}
 {feed.expandedAvailable&&<option value="expanded">Expanded Ensemble</option>}
 <option value="rules">Rules only</option>
 </select>
 <span>{ml?fmt(feed.estimated)+' experimental ML estimates across all severity levels.':'Showing original rule ratings.'}</span>
 {model==='expanded'&&feed.expandedAvailable&&<span>When earlier models return Unknown, the SVM and logistic regression must agree on High or Medium. Training used draft and rule labels. Review estimates before use.</span>}
 {model==='category'&&feed.categoryAvailable&&<span>Category estimates have limited validation and need manual review.</span>}
 {model==='four'&&feed.fourAvailable&&<span>The four-class model adds High and Medium estimates only. Critical and Low have too few training examples.</span>}
 </div>}
 {result?.key!==key?<p className="ct-empty">Assessing reported impact…</p>:!feed?<p role="alert">Could not load alerts. Check the API and refresh.</p>:!feed.items.length?<p className="ct-empty">No matching incidents. Try changing the filters.</p>:feed.items.map(a=>
 <article className={styles.report} key={a.id}>
 <div className={styles.actions}><b style={{color:colors[levels.indexOf(a.level)]}}>{a.level}</b>{a.estimated&&<span>ML estimate</span>}
 <span>{a.date||'Undated'} · {a.source.toUpperCase()}</span>
 <span>{a.countries?.map(c=>names[c]||c).join(', ')||'Location unknown'}</span></div>
 <h3>{a.title||a.organization||a.category}</h3>
 {a.matches&&<div className={styles.actions}>
 {a.matches.exact>0&&<span>Same description in {fmt(a.matches.exact)} other records</span>}
 {a.matches.shared>0&&<span>Same source in {fmt(a.matches.shared)} other records</span>}
 </div>}
 {a.matches?.similar?.length&&<details><summary>Compare similar descriptions ({a.matches.similar.length})</summary>
 <p><strong>Current record · {a.id}</strong></p><p>{a.description}</p>
 {a.matches.similar.map(other=><blockquote key={other.id}>
 <strong>{(other.score*100).toFixed(1)}% similarity · {other.title} · {other.id}</strong>
 <p>{other.description}</p></blockquote>)}
 </details>}
 {a.summary!==a.title&&<p>{a.summary}</p>}
 {a.measurements?.map(m=><p key={m.kind+m.value}><strong>{m.kind}</strong> {m.value}</p>)}
 <p><strong>Why {a.level.toLowerCase()}?</strong> {a.reason}</p>
 <details><summary>Full incident report</summary>
 {Array.from(new Set(a.measurements?.map(m=>m.sentence))).filter(s=>s!==a.evidence).map(s=><blockquote key={s}>{s}</blockquote>)}
 {a.evidence&&<blockquote>“{a.evidence}”</blockquote>}
 <p>{[a.category,a.industry,a.organization,a.actor&&'Reported actor: '+a.actor].filter(Boolean).join(' · ')}</p>
 <AlertAnalysis key={a.description} text={a.description||a.title}/>
 <p>{a.description}</p>
 <div className={styles.actions}>{a.countries?.map(c=><button key={c} onClick={()=>onMap(c)}><FiMapPin/> {names[c]||c}</button>)}
 {/^https?:\/\//i.test(a.url)&&<a className="ct-button" target="_blank" rel="noopener noreferrer" href={a.url}>Original source ↗</a>}</div>
 </details></article>)}
 {feed&&(offset>0||feed.total>12)&&<div className={styles.actions}>
 <button disabled={!offset} onClick={()=>setOffset(offset-12)}>Previous</button>
 Page {1+offset/12} of {Math.ceil(feed.total/12)}
 <button disabled={offset+12>=feed.total} onClick={()=>setOffset(offset+12)}>Next</button>
 </div>}
 </section></>
}

function AlertAnalysis({text}:{text:string}){
 const [analysis,setAnalysis]=useState<Analysis>();
 const [pending,setPending]=useState(false);
 const [error,setError]=useState('');
 if(!text.trim())return null;
 const tooLong=new TextEncoder().encode(text).length>16000;

 async function analyze(){
  setPending(true);
  setError('');
  try{
   const response=await fetch(API+'/api/analyze',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})
   });
   if(response.status===429)throw new Error('Analysis is busy. Try again shortly.');
   if(!response.ok)throw new Error('Analysis unavailable. Check the Python environment and trained models.');
   setAnalysis(await response.json());
  }catch(e){
   setError(e instanceof Error?e.message:'Analysis unavailable.');
  }finally{setPending(false)}
 }

 const relevant=analysis?.relevance?.filter(s=>s.relevant).slice(0,2);
 const entities=[...new Set(analysis?.entities.map(e=>e.text+' ('+e.label+')'))];
 return <section aria-label="Incident text analysis" aria-live="polite">
 <div className={styles.actions}>
 <button disabled={pending||tooLong} onClick={analyze}>{pending?'Analyzing...':analysis?'Run NLP again':'Analyze with project NLP'}</button>
 {tooLong?'Report exceeds the 16,000-byte analysis limit.':'Model results supplement the rule-based severity rating.'}
 </div>
 {error&&<p role="alert">{error}</p>}
 {analysis&&<>
 {relevant&&<p><strong>Relevant excerpts</strong> {relevant.map(s=>s.text).join(' ')||'No sentences flagged.'}</p>}
 {entities.length>0&&<p><strong>Candidate entities</strong> {entities.join(', ')}</p>}
 {analysis.techniques.length>0&&<p><strong>Explicit ATT&CK mentions</strong> {analysis.techniques.map(t=>t.id+' '+t.name).join(', ')}</p>}
 {analysis.notes.map(note=><p key={note}>{note}</p>)}
 </>}
 </section>
}
