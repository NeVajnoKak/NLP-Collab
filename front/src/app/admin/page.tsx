"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { IconType } from "react-icons";
import {
  FiActivity, FiAlertTriangle, FiBell, FiCheckCircle, FiChevronLeft, FiChevronRight, FiCpu, FiDatabase,
  FiBarChart2, FiClock, FiCompass, FiDownload, FiEdit3, FiEye, FiFileText, FiGlobe, FiGrid, FiHome, FiLayers, FiList,
  FiMapPin, FiMaximize2, FiMinimize2, FiMonitor, FiPause, FiPlay, FiPlus, FiRadio, FiRefreshCw, FiRotateCcw, FiSearch,
  FiShare2, FiShield, FiSliders, FiTarget, FiTrash2, FiUploadCloud, FiX
} from "react-icons/fi";

type RangeKey = "1h" | "24h" | "7d" | "30d";
type ScaleMode = "small" | "medium" | "large";
type SourceStatus = "Active" | "Paused" | "Error";
type JobStatus = "Processing" | "Failed" | "Queued" | "Completed" | "Cancelled";
type Source = {
  id: string;
  name: string;
  type: string;
  url: string;
  cadence: string;
  status: SourceStatus;
  docs: number;
  success: number;
  last: string;
};
type Job = {
  id: string;
  source: string;
  stage: string;
  status: JobStatus;
  current: number;
  total: number;
  elapsed: string;
  started: string;
  error?: string;
};
type AuditItem = { id: string; at: string; action: string; detail: string; level: "info" | "warn" | "success" };
type MetricKey = "reports" | "entities" | "confidence" | "attack" | "relationships" | "failed";

type RangeMetrics = {
  reports: number;
  reportDelta: number;
  entities: number;
  entityDelta: number;
  confidence: number;
  confidenceDelta: number;
  attack: number;
  attackDelta: number;
  relationships: number;
  relationshipDelta: number;
  failed: number;
  avgEntities: number;
  p95: string;
  throughput: number[];
  extracted: number[];
  graphWrites: number[];
  entityMix: { label: string; value: number; pct: number }[];
};

const rangeMetrics: Record<RangeKey, RangeMetrics> = {
  "1h": {
    reports: 86, reportDelta: 5.8, entities: 1264, entityDelta: 4.3, confidence: 95.1, confidenceDelta: 0.4,
    attack: 88.2, attackDelta: 1.1, relationships: 2218, relationshipDelta: 5.2, failed: 1, avgEntities: 14.7, p95: "1.8s",
    throughput: [54, 66, 61, 72, 84, 78, 91, 88, 102, 96, 110, 118], extracted: [48, 58, 55, 66, 76, 70, 83, 80, 91, 87, 100, 108], graphWrites: [42, 50, 49, 59, 67, 64, 75, 72, 82, 79, 91, 99],
    entityMix: [{label:"Threat actors",value:218,pct:17.2},{label:"Malware",value:306,pct:24.2},{label:"IoCs",value:472,pct:37.3},{label:"TTPs",value:194,pct:15.3},{label:"Other",value:74,pct:5.9}],
  },
  "24h": {
    reports: 1284, reportDelta: 12.4, entities: 18642, entityDelta: 8.1, confidence: 94.8, confidenceDelta: 1.2,
    attack: 87.3, attackDelta: 3.8, relationships: 31908, relationshipDelta: 9.7, failed: 3, avgEntities: 14.5, p95: "2.4s",
    throughput: [62, 74, 69, 91, 87, 108, 103, 124, 118, 136, 129, 151], extracted: [55, 66, 62, 82, 79, 98, 94, 113, 108, 124, 119, 139], graphWrites: [47, 58, 54, 73, 70, 88, 84, 102, 97, 112, 106, 126],
    entityMix: [{label:"Threat actors",value:3208,pct:17.2},{label:"Malware",value:4614,pct:24.7},{label:"IoCs",value:6902,pct:37.0},{label:"TTPs",value:2816,pct:15.1},{label:"Other",value:1102,pct:5.9}],
  },
  "7d": {
    reports: 7842, reportDelta: 9.6, entities: 112403, entityDelta: 10.7, confidence: 94.3, confidenceDelta: 0.8,
    attack: 86.9, attackDelta: 2.4, relationships: 192761, relationshipDelta: 11.2, failed: 17, avgEntities: 14.3, p95: "2.7s",
    throughput: [71, 82, 78, 95, 104, 111, 108, 124, 131, 128, 143, 149], extracted: [63, 74, 70, 86, 95, 100, 98, 113, 119, 117, 130, 136], graphWrites: [55, 65, 61, 77, 84, 89, 86, 101, 107, 104, 117, 122],
    entityMix: [{label:"Threat actors",value:19092,pct:17.0},{label:"Malware",value:27651,pct:24.6},{label:"IoCs",value:42039,pct:37.4},{label:"TTPs",value:17085,pct:15.2},{label:"Other",value:6536,pct:5.8}],
  },
  "30d": {
    reports: 31894, reportDelta: 18.2, entities: 461228, entityDelta: 15.5, confidence: 93.9, confidenceDelta: 0.6,
    attack: 85.8, attackDelta: 4.9, relationships: 798452, relationshipDelta: 16.1, failed: 61, avgEntities: 14.4, p95: "2.9s",
    throughput: [58, 69, 75, 82, 91, 100, 98, 111, 119, 127, 134, 147], extracted: [51, 61, 67, 73, 82, 90, 88, 100, 107, 115, 122, 134], graphWrites: [45, 54, 59, 65, 72, 79, 78, 89, 95, 102, 108, 120],
    entityMix: [{label:"Threat actors",value:77948,pct:16.9},{label:"Malware",value:114384,pct:24.8},{label:"IoCs",value:172961,pct:37.5},{label:"TTPs",value:70004,pct:15.2},{label:"Other",value:25931,pct:5.6}],
  },
};

const initialSources: Source[] = [
  {id:"src-cisa",name:"CISA Advisories",type:"Government feed",url:"https://www.cisa.gov/news-events/cybersecurity-advisories",cadence:"Every 15 min",status:"Active",docs:428,success:99.8,last:"2 min ago"},
  {id:"src-mitre",name:"MITRE ATT&CK",type:"Framework",url:"https://attack.mitre.org/",cadence:"Daily",status:"Active",docs:164,success:100,last:"18 min ago"},
  {id:"src-mandiant",name:"Mandiant Research",type:"Vendor blog",url:"https://cloud.google.com/blog/topics/threat-intelligence",cadence:"Every 30 min",status:"Active",docs:286,success:98.6,last:"7 min ago"},
  {id:"src-msft",name:"Microsoft Threat Intelligence",type:"Vendor blog",url:"https://www.microsoft.com/en-us/security/blog/topic/threat-intelligence/",cadence:"Every 30 min",status:"Active",docs:241,success:99.1,last:"11 min ago"},
  {id:"src-osint",name:"Curated OSINT",type:"RSS / web",url:"https://example.org/osint-feed.xml",cadence:"Hourly",status:"Paused",docs:165,success:94.2,last:"2 h ago"},
];

const initialJobs: Job[] = [
  {id:"JOB-9F31",source:"CISA",stage:"ATT&CK mapping",status:"Processing",current:128,total:184,elapsed:"00:01:42",started:"16:34:12"},
  {id:"JOB-9F30",source:"Mandiant",stage:"Neo4j write",status:"Processing",current:742,total:910,elapsed:"00:03:18",started:"16:31:08"},
  {id:"JOB-9F2E",source:"OSINT",stage:"NER extraction",status:"Failed",current:36,total:214,elapsed:"00:00:51",started:"16:28:41",error:"Parser timeout while normalizing malformed HTML document."},
  {id:"JOB-9F2D",source:"Microsoft",stage:"STIX export",status:"Queued",current:0,total:326,elapsed:"—",started:"—"},
  {id:"JOB-9F2C",source:"MITRE",stage:"Relation extraction",status:"Completed",current:188,total:188,elapsed:"00:02:06",started:"16:21:18"},
];

const tactics = [
  ["Initial Access", 92, "TA0001"], ["Execution", 88, "TA0002"], ["Persistence", 81, "TA0003"],
  ["Privilege Escalation", 79, "TA0004"], ["Defense Evasion", 91, "TA0005"], ["Credential Access", 96, "TA0006"],
  ["Discovery", 84, "TA0007"], ["Lateral Movement", 77, "TA0008"], ["Collection", 83, "TA0009"],
  ["C2", 89, "TA0011"], ["Exfiltration", 74, "TA0010"], ["Impact", 86, "TA0040"],
] as const;

const qualityStats = [
  ["NER precision", 96.2, "+0.8"], ["NER recall", 93.7, "+1.1"], ["NER F1", 94.9, "+0.9"],
  ["Relation F1", 91.6, "+0.5"], ["ATT&CK match confidence", 89.4, "+1.7"], ["Duplicate entity rate", 2.1, "-0.4"],
] as const;

type GlobalNewsMetrics = {
  articles: number;
  articleDelta: number;
  countries: number;
  activeSources: number;
  languages: number;
  medianFreshness: string;
  geoTagged: number;
  regions: {label:string; pct:number}[];
  languagesMix: {label:string; pct:number}[];
  sourceMix: {label:string; pct:number}[];
};

const globalNewsByRange: Record<RangeKey, GlobalNewsMetrics> = {
  "1h": {
    articles:64, articleDelta:6.2, countries:28, activeSources:34, languages:9, medianFreshness:"6 min", geoTagged:81.4,
    regions:[{label:"Europe",pct:31.2},{label:"North America",pct:27.4},{label:"Asia-Pacific",pct:22.6},{label:"MENA",pct:8.4},{label:"Latin America",pct:6.1},{label:"Africa",pct:4.3}],
    languagesMix:[{label:"English",pct:69},{label:"Russian",pct:8},{label:"Spanish",pct:7},{label:"Chinese",pct:6},{label:"German",pct:4},{label:"Other",pct:6}],
    sourceMix:[{label:"Security news",pct:43},{label:"Vendor research",pct:26},{label:"Gov / CERT",pct:18},{label:"OSINT",pct:9},{label:"Other",pct:4}],
  },
  "24h": {
    articles:946, articleDelta:14.8, countries:72, activeSources:118, languages:18, medianFreshness:"11 min", geoTagged:79.8,
    regions:[{label:"Europe",pct:29.4},{label:"North America",pct:23.8},{label:"Asia-Pacific",pct:24.1},{label:"MENA",pct:9.3},{label:"Latin America",pct:7.6},{label:"Africa",pct:5.8}],
    languagesMix:[{label:"English",pct:64},{label:"Russian",pct:9},{label:"Spanish",pct:7},{label:"Chinese",pct:6},{label:"German",pct:5},{label:"Other",pct:9}],
    sourceMix:[{label:"Security news",pct:42},{label:"Vendor research",pct:27},{label:"Gov / CERT",pct:16},{label:"OSINT",pct:10},{label:"Other",pct:5}],
  },
  "7d": {
    articles:5781, articleDelta:11.3, countries:108, activeSources:214, languages:24, medianFreshness:"14 min", geoTagged:78.9,
    regions:[{label:"Europe",pct:28.7},{label:"North America",pct:22.9},{label:"Asia-Pacific",pct:25.3},{label:"MENA",pct:9.8},{label:"Latin America",pct:7.1},{label:"Africa",pct:6.2}],
    languagesMix:[{label:"English",pct:61},{label:"Russian",pct:10},{label:"Spanish",pct:8},{label:"Chinese",pct:7},{label:"German",pct:5},{label:"Other",pct:9}],
    sourceMix:[{label:"Security news",pct:39},{label:"Vendor research",pct:28},{label:"Gov / CERT",pct:17},{label:"OSINT",pct:11},{label:"Other",pct:5}],
  },
  "30d": {
    articles:24502, articleDelta:19.6, countries:132, activeSources:286, languages:31, medianFreshness:"18 min", geoTagged:77.6,
    regions:[{label:"Europe",pct:27.6},{label:"North America",pct:22.1},{label:"Asia-Pacific",pct:26.7},{label:"MENA",pct:10.1},{label:"Latin America",pct:7.0},{label:"Africa",pct:6.5}],
    languagesMix:[{label:"English",pct:58},{label:"Russian",pct:11},{label:"Spanish",pct:9},{label:"Chinese",pct:7},{label:"German",pct:5},{label:"Other",pct:10}],
    sourceMix:[{label:"Security news",pct:37},{label:"Vendor research",pct:29},{label:"Gov / CERT",pct:17},{label:"OSINT",pct:12},{label:"Other",pct:5}],
  },
};

const topCountryShares = [
  {country:"United States",code:"US",share:18.6}, {country:"Germany",code:"DE",share:8.3},
  {country:"United Kingdom",code:"GB",share:7.9}, {country:"Ukraine",code:"UA",share:6.8},
  {country:"China",code:"CN",share:6.1}, {country:"India",code:"IN",share:5.2},
];

const serviceSeed = [
  {name:"Collector API",uptime:"99.99%",latency:42,state:"Operational"},
  {name:"NLP workers",uptime:"99.97%",latency:318,state:"Operational"},
  {name:"ATT&CK mapper",uptime:"99.98%",latency:106,state:"Operational"},
  {name:"Neo4j cluster",uptime:"100%",latency:18,state:"Operational"},
  {name:"STIX exporter",uptime:"99.92%",latency:88,state:"Operational"},
  {name:"Scheduler",uptime:"99.99%",latency:24,state:"Operational"},
];

const metricCopy: Record<MetricKey, {title:string; description:string; lines:string[]}> = {
  reports:{title:"Reports ingested",description:"Documents successfully collected and admitted into the CTI processing pipeline.",lines:["Includes scheduled and manual source runs","Deduplicated by URL + content fingerprint","Failed fetches are excluded from this KPI"]},
  entities:{title:"Entities extracted",description:"Normalized cyber entities produced by NER and post-processing.",lines:["Threat actors, malware, tools and vulnerabilities","IoCs: domains, IPs, URLs and file hashes","TTP mentions resolved to canonical objects"]},
  confidence:{title:"Extraction confidence",description:"Weighted mean confidence across NER and relation predictions.",lines:["NER contributes 60% of the score","Relation extraction contributes 40%","Items below threshold enter review queue"]},
  attack:{title:"ATT&CK coverage",description:"Share of eligible TTP phrases mapped to MITRE ATT&CK techniques.",lines:["Exact IDs and semantic matches are counted","Ambiguous candidates require confidence threshold","Coverage is calculated after normalization"]},
  relationships:{title:"Graph relationships",description:"Neo4j edges created or updated from extracted intelligence.",lines:["USES, TARGETS, INDICATES and ATTRIBUTED_TO","Idempotent upserts prevent duplicate edges","Relationships keep source provenance"]},
  failed:{title:"Failed jobs",description:"Pipeline executions that require operator attention.",lines:["Retryable failures can be requeued","Permanent failures remain in audit history","Open a job to inspect the last error"]},
};

function nowLabel() {
  return new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"});
}
function number(value:number){ return new Intl.NumberFormat("en-US").format(value); }
function SideIcon({icon:Icon}:{icon:IconType}){ return <span className="side-icon"><Icon aria-hidden="true"/></span>; }
function linePoints(values:number[]){
  const max = Math.max(...values, 160); const w=700; const h=210;
  return values.map((v,i)=>`${(i/(values.length-1))*w},${h-(v/max)*h}`).join(" ");
}
function stageProgress(job:Job){ return job.total ? Math.round((job.current/job.total)*100) : 0; }

export default function AdminPage(){
  const [range,setRange]=useState<RangeKey>("24h");
  const [uiScale,setUiScale]=useState<ScaleMode>("large");
  const [pipeline,setPipeline]=useState<"running"|"paused">("running");
  const [sources,setSources]=useState<Source[]>(initialSources);
  const [jobs,setJobs]=useState<Job[]>(initialJobs);
  const [notice,setNotice]=useState("Dashboard initialized");
  const [lastRefresh,setLastRefresh]=useState(nowLabel());
  const [metricModal,setMetricModal]=useState<MetricKey|null>(null);
  const [sourceModal,setSourceModal]=useState(false);
  const [editingSource,setEditingSource]=useState<Source|null>(null);
  const [selectedJob,setSelectedJob]=useState<Job|null>(null);
  const [notificationsOpen,setNotificationsOpen]=useState(false);
  const [jobQuery,setJobQuery]=useState("");
  const [jobStatus,setJobStatus]=useState<"All"|JobStatus>("All");
  const [jobPage,setJobPage]=useState(1);
  const [serviceHealth,setServiceHealth]=useState(serviceSeed);
  const [modelSettings,setModelSettings]=useState({ner:"SecBERT-NER v2.4",relation:"CTI-RE v1.8",threshold:0.78,attackThreshold:0.82,autoMerge:true});
  const [audit,setAudit]=useState<AuditItem[]>([
    {id:"a1",at:"16:31:44",action:"Source state changed",detail:"Curated OSINT paused by admin",level:"warn"},
    {id:"a2",at:"16:18:06",action:"Model configuration",detail:"ATT&CK threshold changed to 0.82",level:"info"},
    {id:"a3",at:"15:54:21",action:"STIX export",detail:"Bundle export-2026-10-06-1554.json generated",level:"success"},
    {id:"a4",at:"15:41:12",action:"Job recovered",detail:"JOB-9F27 completed after retry",level:"success"},
  ]);
  const [sourceForm,setSourceForm]=useState({name:"",type:"RSS / web",url:"",cadence:"Every 30 min",status:"Active" as SourceStatus});

  const m=rangeMetrics[range];
  const world=globalNewsByRange[range];
  const activeCount=useMemo(()=>sources.filter(s=>s.status==="Active").length,[sources]);
  const filteredJobs=useMemo(()=>jobs.filter(j=>{
    const q=jobQuery.trim().toLowerCase();
    const matchesText=!q || [j.id,j.source,j.stage,j.status].some(x=>x.toLowerCase().includes(q));
    return matchesText && (jobStatus==="All" || j.status===jobStatus);
  }),[jobs,jobQuery,jobStatus]);
  const pageSize=4;
  const pageCount=Math.max(1,Math.ceil(filteredJobs.length/pageSize));
  const visibleJobs=filteredJobs.slice((jobPage-1)*pageSize,jobPage*pageSize);

  useEffect(()=>{ setJobPage(1); },[jobQuery,jobStatus]);
  useEffect(()=>{
    try{
      const saved=localStorage.getItem("cti-admin-state-v2");
      if(saved){ const parsed=JSON.parse(saved); if(parsed.sources) setSources(parsed.sources); if(parsed.modelSettings) setModelSettings(parsed.modelSettings); if(parsed.pipeline) setPipeline(parsed.pipeline); if(["small","medium","large"].includes(parsed.uiScale)) setUiScale(parsed.uiScale); }
    }catch{}
  },[]);
  useEffect(()=>{
    try{ localStorage.setItem("cti-admin-state-v2",JSON.stringify({sources,modelSettings,pipeline,uiScale})); }catch{}
  },[sources,modelSettings,pipeline,uiScale]);

  const pushAudit=(action:string,detail:string,level:AuditItem["level"]="info")=>{
    setAudit(v=>[{id:`a-${Date.now()}`,at:nowLabel(),action,detail,level},...v].slice(0,20));
  };
  const refresh=()=>{ setLastRefresh(nowLabel()); setNotice(`Metrics refreshed at ${nowLabel()}`); pushAudit("Dashboard refresh","Operator requested a fresh metrics snapshot"); };
  const togglePipeline=()=>{
    const next=pipeline==="running"?"paused":"running"; setPipeline(next);
    setNotice(next==="paused"?"Pipeline paused. New jobs will remain queued.":"Pipeline resumed. Queued jobs can continue.");
    pushAudit("Pipeline control",`Pipeline ${next} by administrator`,next==="paused"?"warn":"success");
  };
  const toggleSource=(id:string)=>{
    const target=sources.find(s=>s.id===id); if(!target) return;
    const next=target.status==="Active"?"Paused":"Active";
    setSources(v=>v.map(s=>s.id===id?{...s,status:next}:s)); setNotice(`${target.name}: ${next}`);
    pushAudit("Source state changed",`${target.name} set to ${next}`,next==="Paused"?"warn":"success");
  };
  const runSource=(id:string)=>{
    const target=sources.find(s=>s.id===id); if(!target) return;
    const newJob:Job={id:`JOB-${Math.random().toString(16).slice(2,6).toUpperCase()}`,source:target.name.split(" ")[0],stage:"Ingestion",status:pipeline==="running"?"Processing":"Queued",current:0,total:Math.floor(35+Math.random()*160),elapsed:"00:00:00",started:nowLabel()};
    setJobs(v=>[newJob,...v]); setSources(v=>v.map(s=>s.id===id?{...s,last:"just now"}:s)); setNotice(`Manual ingestion scheduled for ${target.name}`); pushAudit("Manual ingestion",`${target.name} run requested`,"success");
  };
  const openNewSource=()=>{ setEditingSource(null); setSourceForm({name:"",type:"RSS / web",url:"",cadence:"Every 30 min",status:"Active"}); setSourceModal(true); };
  const openEditSource=(source:Source)=>{ setEditingSource(source); setSourceForm({name:source.name,type:source.type,url:source.url,cadence:source.cadence,status:source.status}); setSourceModal(true); };
  const saveSource=(e:FormEvent)=>{
    e.preventDefault();
    if(!sourceForm.name.trim() || !sourceForm.url.trim()){ setNotice("Source name and URL are required"); return; }
    if(editingSource){
      setSources(v=>v.map(s=>s.id===editingSource.id?{...s,...sourceForm}:s));
      pushAudit("Source updated",`${sourceForm.name} configuration saved`,"success"); setNotice(`${sourceForm.name} updated`);
    }else{
      const created:Source={id:`src-${Date.now()}`,...sourceForm,docs:0,success:100,last:"never"};
      setSources(v=>[...v,created]); pushAudit("Source added",`${created.name} added to ingestion`,"success"); setNotice(`${created.name} added`);
    }
    setSourceModal(false);
  };
  const retryJob=(id:string)=>{
    setJobs(v=>v.map(j=>j.id===id?{...j,status:pipeline==="running"?"Processing":"Queued",current:0,elapsed:"00:00:00",error:undefined,started:nowLabel()}:j));
    const j=jobs.find(x=>x.id===id); setNotice(`${id} requeued`); pushAudit("Job retry",`${id} (${j?.stage || "pipeline"}) requeued`,"success");
    setSelectedJob(prev=>prev?.id===id?{...prev,status:pipeline==="running"?"Processing":"Queued",current:0,error:undefined}:prev);
  };
  const cancelJob=(id:string)=>{
    setJobs(v=>v.map(j=>j.id===id?{...j,status:"Cancelled"}:j)); setNotice(`${id} cancelled`); pushAudit("Job cancelled",`${id} cancelled by administrator`,"warn");
    setSelectedJob(prev=>prev?.id===id?{...prev,status:"Cancelled"}:prev);
  };
  const probeServices=()=>{
    setServiceHealth(v=>v.map(s=>({...s,latency:Math.max(8,Math.round(s.latency*(.82+Math.random()*.3)))})));
    setNotice("Service probes completed"); pushAudit("Health probe","All core services probed successfully","success");
  };
  const saveModels=()=>{ setNotice("Model configuration saved"); pushAudit("Model configuration",`NER ${modelSettings.ner}, threshold ${modelSettings.threshold.toFixed(2)}`,"success"); };
  const exportStix=()=>{
    const payload={type:"bundle",id:`bundle--${crypto.randomUUID?.() || Date.now()}`,objects:[{type:"indicator",spec_version:"2.1",id:`indicator--${crypto.randomUUID?.() || Date.now()}`,created:new Date().toISOString(),modified:new Date().toISOString(),pattern_type:"stix",pattern:"[domain-name:value = 'example-c2.test']",valid_from:new Date().toISOString(),labels:["malicious-activity"],confidence:88}]};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}); const url=URL.createObjectURL(blob); const a=document.createElement("a"); a.href=url; a.download=`cti-stix-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
    setNotice("STIX 2.1 bundle exported"); pushAudit("STIX export","One sample bundle generated from current intelligence view","success");
  };
  const scrollTo=(id:string)=>document.getElementById(id)?.scrollIntoView({behavior:"smooth",block:"start"});
  const changeScale=(next:ScaleMode)=>{ setUiScale(next); setNotice(`Dashboard scale: ${next}`); };

  const metricCard=(key:MetricKey,label:string,value:string,delta:string,sub:string,Icon:IconType,alert=false)=><button className={`metric-card ${alert?"alert-metric":""}`} onClick={()=>setMetricModal(key)}>
    <div className="metric-head"><span>{label}</span><i className="metric-icon"><Icon aria-hidden="true"/></i></div><strong>{value}</strong><div className={`metric-foot ${alert?"down":"up"}`}><b>{delta}</b><span>{sub}</span></div>
  </button>;

  return <main className={`admin-shell admin-v2 scale-${uiScale}`}>
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><span className="cti-logo"><i/><i/><i/></span><span><b>CTI</b><small>ADMIN CONSOLE</small></span></Link>
      <nav className="admin-nav">
        <small>MONITOR</small>
        <button className="active" onClick={()=>scrollTo("overview")}><SideIcon icon={FiGrid}/> Overview</button>
        <button onClick={()=>scrollTo("ingestion")}><SideIcon icon={FiDownload}/> Ingestion <b>{activeCount}</b></button>
        <button onClick={()=>scrollTo("nlp-quality")}><SideIcon icon={FiCpu}/> NLP quality</button>
        <button onClick={()=>scrollTo("graph")}><SideIcon icon={FiShare2}/> Knowledge graph</button>
        <small>INTELLIGENCE</small>
        <Link href="/intelligence"><SideIcon icon={FiGlobe}/> Threat map</Link>
        <button onClick={()=>scrollTo("global-news")}><SideIcon icon={FiRadio}/> Global news</button>
        <button onClick={()=>scrollTo("attack-coverage")}><SideIcon icon={FiTarget}/> ATT&amp;CK coverage</button>
        <button onClick={exportStix}><SideIcon icon={FiUploadCloud}/> STIX export</button>
        <small>MANAGE</small>
        <button onClick={()=>scrollTo("ingestion")}><SideIcon icon={FiDatabase}/> Sources</button>
        <button onClick={()=>scrollTo("models")}><SideIcon icon={FiSliders}/> Models</button>
        <button onClick={()=>scrollTo("audit")}><SideIcon icon={FiList}/> Audit log</button>
      </nav>
      <div className="sidebar-status"><div><span className={pipeline==="running"?"status-orb":"status-orb paused"}/><p><b>{pipeline==="running"?"System operational":"Pipeline paused"}</b><small>{serviceHealth.length} / {serviceHealth.length} services healthy</small></p></div><span>v1.0.0</span></div>
    </aside>

    <section className="admin-main" id="overview">
      <header className="admin-topbar">
        <div><h1>Operations overview</h1><p>Monitor CTI ingestion, extraction quality, ATT&amp;CK mapping and knowledge graph growth.</p></div>
        <div className="topbar-actions">
          <div className="scale-control" aria-label="Dashboard scale">
            <span className="scale-control-label">Scale</span>
            <button className={uiScale==="small"?"active":""} onClick={()=>changeScale("small")} title="Small scale"><FiMinimize2/><b>Small</b></button>
            <button className={uiScale==="medium"?"active":""} onClick={()=>changeScale("medium")} title="Medium scale"><FiMonitor/><b>Medium</b></button>
            <button className={uiScale==="large"?"active":""} onClick={()=>changeScale("large")} title="Large scale"><FiMaximize2/><b>Large</b></button>
          </div>
          <Link href="/" className="icon-button" title="Back to project" aria-label="Back to project"><FiHome/></Link>
          <div className="notification-wrap"><button className="icon-button" title="Notifications" aria-label="Notifications" onClick={()=>setNotificationsOpen(v=>!v)}><FiBell/><i/></button>{notificationsOpen&&<div className="notification-popover"><strong>Operator notifications</strong><div><i className="warn-dot"/><span><b>1 failed extraction job</b><small>JOB-9F2E · OSINT parser timeout</small></span></div><div><i/><span><b>OSINT source paused</b><small>Paused manually at 16:31</small></span></div><button onClick={()=>{setNotificationsOpen(false);scrollTo("jobs")}}>Open job queue <FiChevronRight/></button></div>}</div>
          <div className="admin-user"><span>AD</span><div><b>Administrator</b><small>admin · full access</small></div></div>
        </div>
      </header>

      <div className="dashboard-toolbar"><div className="range-tabs">{(["1h","24h","7d","30d"] as RangeKey[]).map(r=><button className={range===r?"active":""} onClick={()=>{setRange(r);setNotice(`Metrics range changed to ${r}`)}} key={r}>{r}</button>)}</div><div className="toolbar-right"><span className="refresh-note"><i/>{notice} · {lastRefresh}</span><button className="outline-action action-with-icon" onClick={refresh}><FiRefreshCw/> Refresh</button><button className={`${pipeline==="running"?"danger-action":"success-action"} action-with-icon`} onClick={togglePipeline}>{pipeline==="running"?<><FiPause/> Pause pipeline</>:<><FiPlay/> Resume pipeline</>}</button></div></div>

      <div className="metric-grid v2">
        {metricCard("reports","Reports ingested",number(m.reports),`↑ ${m.reportDelta}%`,`vs previous ${range}`,FiFileText)}
        {metricCard("entities","Entities extracted",number(m.entities),`↑ ${m.entityDelta}%`,`${m.avgEntities} avg / report`,FiLayers)}
        {metricCard("confidence","Extraction confidence",`${m.confidence}%`,`↑ ${m.confidenceDelta}%`,`p95 ${m.p95}`,FiShield)}
        {metricCard("attack","ATT&CK coverage",`${m.attack}%`,`↑ ${m.attackDelta}%`,`mapped TTP phrases`,FiTarget)}
        {metricCard("relationships","Graph relationships",number(m.relationships),`↑ ${m.relationshipDelta}%`,`Neo4j edges`,FiShare2)}
        {metricCard("failed","Failed jobs",String(m.failed),"Needs review","click for details",FiAlertTriangle,true)}
      </div>

      <section className="global-news-section" id="global-news">
        <div className="global-news-heading">
          <div><span className="eyebrow"><FiRadio/> GLOBAL NEWS INTELLIGENCE</span><h2>Worldwide collection coverage</h2><p>How much threat reporting the platform is collecting across countries, languages and source classes.</p></div>
          <Link href="/intelligence" className="outline-action action-with-icon"><FiGlobe/> Open threat map</Link>
        </div>

        <div className="global-news-kpis">
          <button onClick={()=>setNotice(`${number(world.articles)} news articles indexed in the ${range} window`)}><i><FiFileText/></i><span><small>News articles indexed</small><strong>{number(world.articles)}</strong><b>↑ {world.articleDelta}% vs previous {range}</b></span></button>
          <button onClick={()=>setNotice(`${world.countries} countries represented in collected reporting`)}><i><FiMapPin/></i><span><small>Countries represented</small><strong>{world.countries}</strong><b>{world.geoTagged}% geo-tagged</b></span></button>
          <button onClick={()=>setNotice(`${world.activeSources} international sources active`)}><i><FiRadio/></i><span><small>Active global sources</small><strong>{world.activeSources}</strong><b>news · CERT · vendors · OSINT</b></span></button>
          <button onClick={()=>setNotice(`${world.languages} languages detected in the current window`)}><i><FiCompass/></i><span><small>Languages detected</small><strong>{world.languages}</strong><b>automatic language detection</b></span></button>
          <button onClick={()=>setNotice(`Median article freshness is ${world.medianFreshness}`)}><i><FiClock/></i><span><small>Median freshness</small><strong>{world.medianFreshness}</strong><b>publish → ingestion latency</b></span></button>
        </div>

        <div className="global-news-grid">
          <article className="panel geo-panel">
            <div className="panel-head"><div><h2>Regional article volume</h2><p>Share of collected reporting by detected geography · {range}</p></div><FiGlobe className="panel-head-icon"/></div>
            <div className="geo-bars">{world.regions.map(region=><button key={region.label} onClick={()=>setNotice(`${region.label}: ${region.pct}% of global news volume`)}><span><b>{region.label}</b><strong>{region.pct}%</strong></span><i><em style={{width:`${region.pct/Math.max(...world.regions.map(x=>x.pct))*100}%`}}/></i></button>)}</div>
          </article>

          <article className="panel country-panel">
            <div className="panel-head"><div><h2>Top publishing countries</h2><p>Highest article volume after country resolution</p></div><FiMapPin className="panel-head-icon"/></div>
            <div className="country-volume-list">{topCountryShares.map((item,index)=>{const count=Math.max(1,Math.round(world.articles*item.share/100));return <button key={item.code} onClick={()=>setNotice(`${item.country}: ${number(count)} collected articles · ${item.share}% share`)}><span className="country-rank">{String(index+1).padStart(2,"0")}</span><span><b>{item.country}</b><small>{item.code}</small></span><strong>{number(count)}<small>{item.share}%</small></strong></button>})}</div>
          </article>

          <article className="panel mix-panel">
            <div className="panel-head"><div><h2>Language &amp; source mix</h2><p>What the worldwide collector is reading</p></div><FiBarChart2 className="panel-head-icon"/></div>
            <div className="mix-section"><div className="mix-title"><span>Languages</span><b>{world.languages} detected</b></div>{world.languagesMix.map(item=><button key={item.label} onClick={()=>setNotice(`${item.label}: ${item.pct}% of collected news`)}><span>{item.label}</span><i><em style={{width:`${item.pct}%`}}/></i><strong>{item.pct}%</strong></button>)}</div>
            <div className="mix-section source-mix"><div className="mix-title"><span>Source classes</span><b>{world.activeSources} active</b></div>{world.sourceMix.map(item=><button key={item.label} onClick={()=>setNotice(`${item.label}: ${item.pct}% of active global collection`)}><span>{item.label}</span><i><em style={{width:`${item.pct}%`}}/></i><strong>{item.pct}%</strong></button>)}</div>
          </article>
        </div>
      </section>

      <div className="dashboard-row charts-row" id="graph">
        <article className="panel throughput-panel v2-panel"><div className="panel-head"><div><h2>Pipeline throughput</h2><p>Documents per interval across processing stages · {range}</p></div><span className="panel-badge"><i/> LIVE SNAPSHOT</span></div><div className="throughput-chart"><div className="y-axis"><span>160</span><span>120</span><span>80</span><span>40</span><span>0</span></div><div className="chart-plot"><span/><span/><span/><span/><span/><svg viewBox="0 0 700 230" preserveAspectRatio="none"><polyline className="dash-line graph-writes" points={linePoints(m.graphWrites)}/><polyline className="dash-line extracted-line" points={linePoints(m.extracted)}/><polyline className="dash-line" points={linePoints(m.throughput)}/></svg><div className="x-axis"><span>{range==="1h"?"-55m":range==="24h"?"04:00":"Start"}</span><span>{range==="1h"?"-45m":"08:00"}</span><span>{range==="1h"?"-30m":"12:00"}</span><span>{range==="1h"?"-20m":"16:00"}</span><span>{range==="1h"?"-10m":"20:00"}</span><span>Now</span></div></div></div><div className="chart-legend"><span><i className="cyan"/> Processed</span><span><i className="violet"/> Extracted</span><span><i className="green"/> Graph writes</span><strong>Peak {Math.max(...m.throughput)} docs/interval</strong></div></article>

        <article className="panel coverage-panel v2-panel"><div className="panel-head"><div><h2>Entity distribution</h2><p>Normalized object types · {range}</p></div><button className="panel-menu action-with-icon" onClick={()=>setMetricModal("entities")}><FiEye/> Details</button></div><div className="donut-wrap"><div className="donut"><div><strong>{m.entities>10000?`${(m.entities/1000).toFixed(1)}K`:number(m.entities)}</strong><small>ENTITIES</small></div></div><div className="donut-legend">{m.entityMix.map((x,i)=><div key={x.label}><span className={`legend-color c${i}`}/><b>{x.label}</b><strong>{number(x.value)}</strong><small>{x.pct}%</small></div>)}</div></div></article>
      </div>

      <div className="dashboard-row insight-row" id="nlp-quality">
        <article className="panel quality-panel"><div className="panel-head"><div><h2>NLP extraction quality</h2><p>Validation metrics from labeled evaluation samples</p></div><span className="quality-sample">2,500 eval docs</span></div><div className="quality-grid">{qualityStats.map(([label,value,delta])=><div key={label}><span>{label}</span><strong>{value}%</strong><div className="quality-bar"><i style={{width:`${Math.min(value,100)}%`}}/></div><small className={delta.startsWith("-")?"good-negative":""}>{delta.startsWith("-")?"↓":"↑"} {delta.replace("-","")}%</small></div>)}</div></article>

        <article className="panel attack-panel" id="attack-coverage"><div className="panel-head"><div><h2>MITRE ATT&amp;CK tactic coverage</h2><p>Technique mapping coverage by tactic</p></div><button className="outline-action mini action-with-icon" onClick={()=>setMetricModal("attack")}><FiEye/> Explain metric</button></div><div className="tactic-grid">{tactics.map(([name,value,id])=><button key={id} title={`${name} · ${id}`} onClick={()=>setNotice(`${id} ${name}: ${value}% technique coverage`)}><span><b>{name}</b><small>{id}</small></span><strong>{value}%</strong><i><em style={{width:`${value}%`}}/></i></button>)}</div></article>
      </div>

      <div className="dashboard-row lower-row" id="ingestion">
        <article className="panel source-panel v2-source"><div className="panel-head"><div><h2>Ingestion sources</h2><p>Collection health, schedule and source controls</p></div><button className="outline-action action-with-icon" onClick={openNewSource}><FiPlus/> Add source</button></div><div className="source-table v2-table"><div className="table-row table-head"><span>Source</span><span>Status</span><span>Docs / {range}</span><span>Success</span><span>Schedule</span><span>Last ingest</span><span>Actions</span></div>{sources.map(s=><div className="table-row" key={s.id}><span><b>{s.name}</b><small>{s.type}</small></span><span><i className={s.status==="Active"?"source-active":s.status==="Paused"?"source-paused":"source-error"}/>{s.status}</span><span>{number(s.docs)}</span><span>{s.success.toFixed(1)}%</span><span>{s.cadence}</span><span>{s.last}</span><span className="row-actions"><button title="Run source" onClick={()=>runSource(s.id)}><FiPlay/> <span>Run</span></button><button title={s.status==="Active"?"Pause source":"Resume source"} onClick={()=>toggleSource(s.id)}>{s.status==="Active"?<FiPause/>:<FiPlay/>} <span>{s.status==="Active"?"Pause":"Resume"}</span></button><button title="Edit source" onClick={()=>openEditSource(s)}><FiEdit3/> <span>Edit</span></button></span></div>)}</div></article>

        <article className="panel health-panel"><div className="panel-head"><div><h2>Service health</h2><p>Core platform components</p></div><button className="outline-action mini action-with-icon" onClick={probeServices}><FiActivity/> Probe</button></div><div className="service-list">{serviceHealth.map(s=><div key={s.name}><i/><span><b>{s.name}</b><small>{s.state}</small></span><strong>{s.uptime}<small>{s.latency} ms</small></strong></div>)}</div></article>
      </div>

      <div className="dashboard-row config-row" id="models">
        <article className="panel model-panel"><div className="panel-head"><div><h2>Model configuration</h2><p>Runtime extraction and mapping thresholds</p></div><span className="config-state">Saved locally for prototype</span></div><div className="model-form"><label><span>NER model</span><select value={modelSettings.ner} onChange={e=>setModelSettings({...modelSettings,ner:e.target.value})}><option>SecBERT-NER v2.4</option><option>CyberBERT-NER v2.1</option><option>RoBERTa-CTI v1.9</option></select></label><label><span>Relation model</span><select value={modelSettings.relation} onChange={e=>setModelSettings({...modelSettings,relation:e.target.value})}><option>CTI-RE v1.8</option><option>CTI-RE v1.7</option><option>Rule + Transformer Hybrid</option></select></label><label><span>NER confidence threshold <b>{modelSettings.threshold.toFixed(2)}</b></span><input type="range" min="0.5" max="0.99" step="0.01" value={modelSettings.threshold} onChange={e=>setModelSettings({...modelSettings,threshold:Number(e.target.value)})}/></label><label><span>ATT&amp;CK mapping threshold <b>{modelSettings.attackThreshold.toFixed(2)}</b></span><input type="range" min="0.5" max="0.99" step="0.01" value={modelSettings.attackThreshold} onChange={e=>setModelSettings({...modelSettings,attackThreshold:Number(e.target.value)})}/></label><label className="toggle-field"><span><b>Automatic entity merge</b><small>Merge aliases after confidence + graph checks</small></span><input type="checkbox" checked={modelSettings.autoMerge} onChange={e=>setModelSettings({...modelSettings,autoMerge:e.target.checked})}/></label><div className="model-actions"><button className="outline-action action-with-icon" onClick={()=>setModelSettings({ner:"SecBERT-NER v2.4",relation:"CTI-RE v1.8",threshold:0.78,attackThreshold:0.82,autoMerge:true})}><FiRotateCcw/> Reset</button><button className="success-action action-with-icon" onClick={saveModels}><FiCheckCircle/> Save configuration</button></div></div></article>

        <article className="panel queue-panel"><div className="panel-head"><div><h2>Queue &amp; storage</h2><p>Operational capacity snapshot</p></div></div><div className="capacity-list"><div><span>Processing queue</span><strong>7 / 100</strong><i><em style={{width:"7%"}}/></i></div><div><span>Review queue</span><strong>42 / 500</strong><i><em style={{width:"8.4%"}}/></i></div><div><span>Neo4j storage</span><strong>18.4 / 50 GB</strong><i><em style={{width:"36.8%"}}/></i></div><div><span>Raw report archive</span><strong>6.2 / 20 GB</strong><i><em style={{width:"31%"}}/></i></div></div><div className="queue-summary"><span><b>Worker concurrency</b><small>12 NLP workers · 4 graph writers</small></span><span><b>Dead-letter queue</b><small>3 items requiring review</small></span></div></article>
      </div>

      <article className="panel jobs-panel" id="jobs"><div className="panel-head jobs-headbar"><div><h2>Active &amp; recent jobs</h2><p>Inspect documents across ingestion, extraction, mapping and graph write stages</p></div><div className="job-filters"><label className="job-search"><FiSearch/><input value={jobQuery} onChange={e=>setJobQuery(e.target.value)} placeholder="Search job, source or stage…"/></label><select value={jobStatus} onChange={e=>setJobStatus(e.target.value as "All"|JobStatus)}><option>All</option><option>Processing</option><option>Queued</option><option>Failed</option><option>Completed</option><option>Cancelled</option></select></div></div><div className="jobs-table v2-jobs"><div className="jobs-row jobs-head"><span>Job ID</span><span>Source</span><span>Pipeline stage</span><span>Status</span><span>Progress</span><span>Elapsed</span><span>Actions</span></div>{visibleJobs.map(j=><div className="jobs-row" key={j.id}><span className="mono">{j.id}</span><span>{j.source}</span><span>{j.stage}</span><span><b className={`job-status ${j.status.toLowerCase()}`}>{j.status}</b></span><span><span className="job-progress-label">{j.current} / {j.total} · {stageProgress(j)}%</span><i className="job-progress"><em style={{width:`${stageProgress(j)}%`}}/></i></span><span className="mono">{j.elapsed}</span><span className="row-actions"><button title="View job" onClick={()=>setSelectedJob(j)}><FiEye/> <span>View</span></button>{j.status==="Failed"&&<button title="Retry job" onClick={()=>retryJob(j.id)}><FiRefreshCw/> <span>Retry</span></button>}{(j.status==="Processing"||j.status==="Queued")&&<button title="Cancel job" onClick={()=>cancelJob(j.id)}><FiX/> <span>Cancel</span></button>}</span></div>)}{visibleJobs.length===0&&<div className="empty-row">No jobs match the current filters.</div>}</div><div className="pagination"><span>{filteredJobs.length} jobs found</span><div><button aria-label="Previous page" disabled={jobPage===1} onClick={()=>setJobPage(p=>Math.max(1,p-1))}><FiChevronLeft/></button><b>{jobPage} / {pageCount}</b><button aria-label="Next page" disabled={jobPage===pageCount} onClick={()=>setJobPage(p=>Math.min(pageCount,p+1))}><FiChevronRight/></button></div></div></article>

      <article className="panel audit-panel" id="audit"><div className="panel-head"><div><h2>Audit log</h2><p>Recent administrative actions and security-relevant changes</p></div><button className="outline-action mini action-with-icon" onClick={()=>{setAudit([]);setNotice("Audit view cleared locally")}}><FiTrash2/> Clear view</button></div><div className="audit-list">{audit.length?audit.map(a=><div key={a.id}><i className={a.level}/><span className="mono">{a.at}</span><strong>{a.action}</strong><p>{a.detail}</p></div>):<div className="empty-row">No audit items in the current local view.</div>}</div></article>
    </section>

    {metricModal&&<div className="modal-backdrop" onMouseDown={()=>setMetricModal(null)}><section className="admin-modal metric-modal" onMouseDown={e=>e.stopPropagation()}><header><div><small>METRIC DEFINITION</small><h2>{metricCopy[metricModal].title}</h2></div><button aria-label="Close metric details" onClick={()=>setMetricModal(null)}><FiX/></button></header><p>{metricCopy[metricModal].description}</p><div className="metric-modal-value"><strong>{metricModal==="reports"?number(m.reports):metricModal==="entities"?number(m.entities):metricModal==="confidence"?`${m.confidence}%`:metricModal==="attack"?`${m.attack}%`:metricModal==="relationships"?number(m.relationships):String(m.failed)}</strong><span>Current {range} window</span></div><ul>{metricCopy[metricModal].lines.map(x=><li key={x}>{x}</li>)}</ul>{metricModal==="failed"&&<button className="danger-action wide" onClick={()=>{setMetricModal(null);setJobStatus("Failed");scrollTo("jobs")}}><FiAlertTriangle/> Open failed jobs</button>}</section></div>}

    {sourceModal&&<div className="modal-backdrop" onMouseDown={()=>setSourceModal(false)}><form className="admin-modal source-modal" onSubmit={saveSource} onMouseDown={e=>e.stopPropagation()}><header><div><small>INGESTION SOURCE</small><h2>{editingSource?"Edit source":"Add new source"}</h2></div><button type="button" aria-label="Close source form" onClick={()=>setSourceModal(false)}><FiX/></button></header><label><span>Source name *</span><input autoFocus value={sourceForm.name} onChange={e=>setSourceForm({...sourceForm,name:e.target.value})} placeholder="Example: Unit 42 Threat Research"/></label><label><span>Source type</span><select value={sourceForm.type} onChange={e=>setSourceForm({...sourceForm,type:e.target.value})}><option>RSS / web</option><option>Government feed</option><option>Vendor blog</option><option>Framework</option><option>JSON API</option><option>TAXII 2.1</option></select></label><label><span>Source URL *</span><input type="url" value={sourceForm.url} onChange={e=>setSourceForm({...sourceForm,url:e.target.value})} placeholder="https://…"/></label><div className="form-split"><label><span>Collection cadence</span><select value={sourceForm.cadence} onChange={e=>setSourceForm({...sourceForm,cadence:e.target.value})}><option>Every 15 min</option><option>Every 30 min</option><option>Hourly</option><option>Every 6 hours</option><option>Daily</option><option>Manual only</option></select></label><label><span>Initial status</span><select value={sourceForm.status} onChange={e=>setSourceForm({...sourceForm,status:e.target.value as SourceStatus})}><option>Active</option><option>Paused</option></select></label></div><footer><button type="button" className="outline-action action-with-icon" onClick={()=>setSourceModal(false)}><FiX/> Cancel</button><button type="submit" className="success-action action-with-icon"><FiCheckCircle/> {editingSource?"Save changes":"Add source"}</button></footer></form></div>}

    {selectedJob&&<div className="modal-backdrop" onMouseDown={()=>setSelectedJob(null)}><section className="admin-modal job-modal" onMouseDown={e=>e.stopPropagation()}><header><div><small>JOB INSPECTOR</small><h2>{selectedJob.id}</h2></div><button aria-label="Close job inspector" onClick={()=>setSelectedJob(null)}><FiX/></button></header><div className="job-detail-grid"><div><span>Status</span><b className={`job-status ${selectedJob.status.toLowerCase()}`}>{selectedJob.status}</b></div><div><span>Source</span><strong>{selectedJob.source}</strong></div><div><span>Stage</span><strong>{selectedJob.stage}</strong></div><div><span>Started</span><strong className="mono">{selectedJob.started}</strong></div><div><span>Elapsed</span><strong className="mono">{selectedJob.elapsed}</strong></div><div><span>Progress</span><strong>{stageProgress(selectedJob)}%</strong></div></div><div className="job-detail-progress"><i><em style={{width:`${stageProgress(selectedJob)}%`}}/></i><span>{selectedJob.current} / {selectedJob.total} items processed</span></div>{selectedJob.error&&<div className="error-box"><b>Last error</b><p>{selectedJob.error}</p></div>}<div className="job-events"><h3>Pipeline events</h3><div><i className="done"/><span><b>Document batch accepted</b><small>{selectedJob.started}</small></span></div><div><i className={selectedJob.status==="Failed"?"failed":"done"}/><span><b>{selectedJob.stage}</b><small>{selectedJob.status==="Failed"?"Execution stopped on error":"Current processing stage"}</small></span></div></div><footer><button className="outline-action action-with-icon" onClick={()=>setSelectedJob(null)}><FiX/> Close</button>{selectedJob.status==="Failed"&&<button className="success-action action-with-icon" onClick={()=>retryJob(selectedJob.id)}><FiRefreshCw/> Retry job</button>}{(selectedJob.status==="Processing"||selectedJob.status==="Queued")&&<button className="danger-action action-with-icon" onClick={()=>cancelJob(selectedJob.id)}><FiX/> Cancel job</button>}</footer></section></div>}
  </main>;
}
