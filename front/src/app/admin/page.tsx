"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Source = {name:string; type:string; status:"Active"|"Paused"; docs:string; success:string; last:string};

const initialSources: Source[] = [
  {name:"CISA Advisories",type:"Government feed",status:"Active",docs:"428",success:"99.8%",last:"2 min ago"},
  {name:"MITRE ATT&CK",type:"Framework",status:"Active",docs:"164",success:"100%",last:"18 min ago"},
  {name:"Mandiant Research",type:"Vendor blog",status:"Active",docs:"286",success:"98.6%",last:"7 min ago"},
  {name:"Microsoft Threat Intelligence",type:"Vendor blog",status:"Active",docs:"241",success:"99.1%",last:"11 min ago"},
  {name:"Curated OSINT",type:"RSS / web",status:"Paused",docs:"165",success:"94.2%",last:"2 h ago"},
];

const jobs = [
  {id:"JOB-9F31",source:"CISA",stage:"ATT&CK mapping",status:"Processing",items:"128 / 184",time:"00:01:42"},
  {id:"JOB-9F30",source:"Mandiant",stage:"Neo4j write",status:"Processing",items:"742 / 910",time:"00:03:18"},
  {id:"JOB-9F2E",source:"OSINT",stage:"NER extraction",status:"Failed",items:"36 / 214",time:"00:00:51"},
  {id:"JOB-9F2D",source:"Microsoft",stage:"STIX export",status:"Queued",items:"—",time:"—"},
];

function SideIcon({children}:{children:string}){return <span className="side-icon">{children}</span>}

export default function AdminPage(){
  const [range,setRange]=useState("24h");
  const [pipeline,setPipeline]=useState<"running"|"paused">("running");
  const [sources,setSources]=useState(initialSources);
  const [notice,setNotice]=useState("Demo metrics · ready for API binding");
  const activeCount=useMemo(()=>sources.filter(s=>s.status==="Active").length,[sources]);
  const toggleSource=(name:string)=>{setSources(v=>v.map(s=>s.name===name?{...s,status:s.status==="Active"?"Paused":"Active"}:s));setNotice(`${name} source state updated`)};
  const reprocess=()=>setNotice("Failed extraction job JOB-9F2E added back to the processing queue");

  return <main className="admin-shell">
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand"><span className="cti-logo"><i/><i/><i/></span><span><b>CTI</b><small>ADMIN CONSOLE</small></span></Link>
      <nav className="admin-nav">
        <small>MONITOR</small>
        <a className="active"><SideIcon>⌁</SideIcon> Overview</a>
        <a><SideIcon>↧</SideIcon> Ingestion <b>{activeCount}</b></a>
        <a><SideIcon>◎</SideIcon> NLP pipeline</a>
        <a><SideIcon>◇</SideIcon> Knowledge graph</a>
        <small>INTELLIGENCE</small>
        <Link href="/intelligence"><SideIcon>◉</SideIcon> Threat map</Link>
        <a><SideIcon>⌗</SideIcon> ATT&amp;CK coverage</a>
        <a><SideIcon>↗</SideIcon> STIX exports</a>
        <small>MANAGE</small>
        <a><SideIcon>⚙</SideIcon> Sources</a>
        <a><SideIcon>◌</SideIcon> Models</a>
        <a><SideIcon>⊙</SideIcon> Audit log</a>
      </nav>
      <div className="sidebar-status"><div><span className="status-orb"/><p><b>System operational</b><small>6 / 6 services healthy</small></p></div><span>v0.8.4</span></div>
    </aside>

    <section className="admin-main">
      <header className="admin-topbar"><div><h1>Operations overview</h1><p>Monitor CTI ingestion, extraction quality, framework mapping, and graph growth.</p></div><div className="topbar-actions"><Link href="/" className="icon-button" title="Back to project">⌂</Link><button className="icon-button" title="Notifications">◌<i/></button><div className="admin-user"><span>AD</span><div><b>Administrator</b><small>admin · full access</small></div></div></div></header>

      <div className="dashboard-toolbar"><div className="range-tabs">{["1h","24h","7d","30d"].map(r=><button className={range===r?"active":""} onClick={()=>setRange(r)} key={r}>{r}</button>)}</div><div className="toolbar-right"><span className="refresh-note"><i/>{notice}</span><button className="outline-action" onClick={()=>setNotice("Metrics refreshed just now")}>↻ Refresh</button><button className={pipeline==="running"?"danger-action":"success-action"} onClick={()=>{setPipeline(pipeline==="running"?"paused":"running");setNotice(pipeline==="running"?"Pipeline paused by administrator":"Pipeline resumed")}}>{pipeline==="running"?"Ⅱ Pause pipeline":"▶ Resume pipeline"}</button></div></div>

      <div className="metric-grid">
        <article><div className="metric-head"><span>Reports ingested</span><i>↧</i></div><strong>1,284</strong><div className="metric-foot up"><b>↑ 12.4%</b><span>vs previous {range}</span></div></article>
        <article><div className="metric-head"><span>Entities extracted</span><i>⌁</i></div><strong>18,642</strong><div className="metric-foot up"><b>↑ 8.1%</b><span>14.5 avg / report</span></div></article>
        <article><div className="metric-head"><span>Extraction confidence</span><i>◎</i></div><strong>94.8%</strong><div className="metric-foot up"><b>↑ 1.2%</b><span>NER + relations</span></div></article>
        <article><div className="metric-head"><span>ATT&amp;CK coverage</span><i>⌗</i></div><strong>87.3%</strong><div className="metric-foot up"><b>↑ 3.8%</b><span>mapped TTP phrases</span></div></article>
        <article><div className="metric-head"><span>Graph relationships</span><i>◇</i></div><strong>31,908</strong><div className="metric-foot up"><b>↑ 9.7%</b><span>Neo4j edges</span></div></article>
        <article className="alert-metric"><div className="metric-head"><span>Failed jobs</span><i>!</i></div><strong>3</strong><div className="metric-foot down"><b>Needs review</b><button onClick={reprocess}>Reprocess</button></div></article>
      </div>

      <div className="dashboard-row charts-row">
        <article className="panel throughput-panel"><div className="panel-head"><div><h2>Pipeline throughput</h2><p>Documents processed across all pipeline stages</p></div><span className="panel-badge"><i/> PREVIEW</span></div><div className="throughput-chart"><div className="y-axis"><span>160</span><span>120</span><span>80</span><span>40</span><span>0</span></div><div className="chart-plot"><span/><span/><span/><span/><span/><svg viewBox="0 0 700 230" preserveAspectRatio="none"><defs><linearGradient id="dashArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#58deff" stopOpacity=".23"/><stop offset="1" stopColor="#58deff" stopOpacity="0"/></linearGradient></defs><path fill="url(#dashArea)" d="M0 218 L0 174 C45 166 52 178 95 144 S166 162 205 125 S275 142 315 103 S380 118 420 89 S491 105 530 69 S610 91 650 43 S686 52 700 31 L700 218Z"/><path className="dash-line" d="M0 174 C45 166 52 178 95 144 S166 162 205 125 S275 142 315 103 S380 118 420 89 S491 105 530 69 S610 91 650 43 S686 52 700 31"/></svg><div className="x-axis"><span>04:00</span><span>08:00</span><span>12:00</span><span>16:00</span><span>20:00</span><span>Now</span></div></div></div><div className="chart-legend"><span><i className="cyan"/> Processed</span><span><i className="violet"/> Extracted</span><span><i className="green"/> Graph writes</span></div></article>

        <article className="panel coverage-panel"><div className="panel-head"><div><h2>Entity distribution</h2><p>Extracted object types</p></div><button className="panel-menu">•••</button></div><div className="donut-wrap"><div className="donut"><div><strong>18.6K</strong><small>ENTITIES</small></div></div><div className="donut-legend">{[["Threat actors","3,208","17.2%"],["Malware","4,614","24.7%"],["IoCs","6,902","37.0%"],["TTPs","2,816","15.1%"],["Other","1,102","5.9%"]].map((x,i)=><div key={x[0]}><span className={`legend-color c${i}`}/><b>{x[0]}</b><strong>{x[1]}</strong><small>{x[2]}</small></div>)}</div></div></article>
      </div>

      <div className="dashboard-row lower-row">
        <article className="panel source-panel"><div className="panel-head"><div><h2>Ingestion sources</h2><p>Collection health and source controls</p></div><button className="outline-action">＋ Add source</button></div><div className="source-table"><div className="table-row table-head"><span>Source</span><span>Status</span><span>Docs / {range}</span><span>Success</span><span>Last ingest</span><span/></div>{sources.map(s=><div className="table-row" key={s.name}><span><b>{s.name}</b><small>{s.type}</small></span><span><i className={s.status==="Active"?"source-active":"source-paused"}/>{s.status}</span><span>{s.docs}</span><span>{s.success}</span><span>{s.last}</span><span><button onClick={()=>toggleSource(s.name)}>{s.status==="Active"?"Pause":"Resume"}</button></span></div>)}</div></article>

        <article className="panel health-panel"><div className="panel-head"><div><h2>Service health</h2><p>Core platform components</p></div><span className="healthy-text">All operational</span></div><div className="service-list">{[["Collector API","99.99%","42 ms"],["NLP workers","99.97%","318 ms"],["ATT&CK mapper","99.98%","106 ms"],["Neo4j cluster","100%","18 ms"],["STIX exporter","99.92%","88 ms"]].map(s=><div key={s[0]}><i/><span><b>{s[0]}</b><small>Operational</small></span><strong>{s[1]}<small>{s[2]}</small></strong></div>)}</div></article>
      </div>

      <article className="panel jobs-panel"><div className="panel-head"><div><h2>Active &amp; recent jobs</h2><p>Follow documents through the extraction and graph pipeline</p></div><button className="outline-action">View all jobs →</button></div><div className="jobs-table"><div className="jobs-row jobs-head"><span>Job ID</span><span>Source</span><span>Pipeline stage</span><span>Status</span><span>Progress</span><span>Elapsed</span><span/></div>{jobs.map(j=><div className="jobs-row" key={j.id}><span className="mono">{j.id}</span><span>{j.source}</span><span>{j.stage}</span><span><b className={`job-status ${j.status.toLowerCase()}`}>{j.status}</b></span><span>{j.items}</span><span className="mono">{j.time}</span><span>{j.status==="Failed"?<button onClick={reprocess}>↻ Retry</button>:<button>View</button>}</span></div>)}</div></article>
    </section>
  </main>
}
