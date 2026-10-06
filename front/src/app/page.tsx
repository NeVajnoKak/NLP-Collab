import Link from "next/link";

const pipeline = [
  { step: "01", title: "Ingest", text: "Continuously collect threat reports, vendor research, advisories, and OSINT feeds." },
  { step: "02", title: "Extract", text: "NER and relation extraction identify actors, malware, IoCs, campaigns, and TTPs." },
  { step: "03", title: "Map", text: "Normalize extracted intelligence into MITRE ATT&CK techniques and STIX 2.1 objects." },
  { step: "04", title: "Connect", text: "Persist entities and relationships in Neo4j for graph-native investigation and analytics." },
];

const objectives = [
  ["Automated ingestion", "Build a reliable collection layer for CISA, MITRE, vendor blogs, RSS, and curated OSINT sources."],
  ["NLP extraction", "Detect Threat Actors, Malware, Indicators of Compromise, vulnerabilities, targets, and TTP relationships."],
  ["Framework mapping", "Resolve natural-language behaviors to ATT&CK technique IDs and generate interoperable STIX 2.1 data."],
  ["Knowledge graph", "Create a queryable Neo4j intelligence layer with campaign-centric exploration and visual investigation."],
];

const examples = [
  { label: "Threat actor", value: "APT29", type: "ACTOR" },
  { label: "Uses", value: "Mimikatz", type: "MALWARE" },
  { label: "Technique", value: "T1003 · OS Credential Dumping", type: "ATT&CK" },
  { label: "Targets", value: "Government sector", type: "SECTOR" },
];

function Brand() {
  return (
    <div className="cti-brand">
      <span className="cti-logo" aria-hidden="true"><i /><i /><i /></span>
      <span><b>CTI</b><small>KNOWLEDGE SYSTEM</small></span>
    </div>
  );
}

export default function Home() {
  return (
    <main className="landing-shell">
      <nav className="landing-nav">
        <Link href="/" className="brand-link"><Brand /></Link>
        <div className="landing-links">
          <a href="#overview">Overview</a>
          <a href="#pipeline">Pipeline</a>
          <a href="#architecture">Architecture</a>
          <Link href="/intelligence">Threat Map</Link>
        </div>
        <Link className="nav-console" href="/admin"><span className="live-dot" /> Admin console</Link>
      </nav>

      <section className="hero" id="overview">
        <div className="hero-grid" />
        <div className="hero-glow hero-glow-a" /><div className="hero-glow hero-glow-b" />
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-pulse" /> End-to-end cyber threat intelligence</div>
          <h1>Turn threat reports into a <em>queryable knowledge graph.</em></h1>
          <p className="hero-lede">Automated CTI Extraction &amp; Knowledge Graph transforms unstructured security intelligence into normalized entities, MITRE ATT&amp;CK mappings, STIX 2.1 objects, and connected Neo4j relationships.</p>
          <div className="hero-actions">
            <Link href="/intelligence" className="primary-action">Explore live intelligence <span>↗</span></Link>
            <a href="#pipeline" className="secondary-action">How the pipeline works <span>↓</span></a>
          </div>
          <div className="hero-proof">
            <span><b>NER</b> entity extraction</span><i />
            <span><b>MITRE</b> ATT&amp;CK mapping</span><i />
            <span><b>STIX 2.1</b> normalization</span><i />
            <span><b>Neo4j</b> graph storage</span>
          </div>
        </div>

        <div className="hero-visual" aria-label="CTI knowledge graph preview">
          <div className="visual-topbar"><span><i /> LIVE EXTRACTION</span><b>REPORT #CTI-0428</b></div>
          <div className="graph-canvas">
            <svg viewBox="0 0 600 440" role="img" aria-label="Knowledge graph showing APT29 connected to Mimikatz, T1003, C2 infrastructure and government targets">
              <defs><filter id="nodeGlow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
              <g className="graph-lines">
                <path d="M300 195 C220 160 180 116 112 95"/><path d="M300 195 C390 145 440 112 503 91"/><path d="M300 195 C238 250 190 296 132 334"/><path d="M300 195 C374 244 416 291 480 333"/><path d="M112 95 C198 80 410 75 503 91"/>
              </g>
              <g className="graph-labels"><text x="184" y="122">USES</text><text x="390" y="126">EXECUTES</text><text x="187" y="265">TARGETS</text><text x="395" y="264">CONNECTS_TO</text></g>
              <g className="graph-node actor" filter="url(#nodeGlow)"><circle cx="300" cy="195" r="48"/><text x="300" y="188">THREAT ACTOR</text><text className="node-name" x="300" y="209">APT29</text></g>
              <g className="graph-node malware"><circle cx="112" cy="95" r="39"/><text x="112" y="91">MALWARE</text><text className="node-name" x="112" y="109">Mimikatz</text></g>
              <g className="graph-node attack"><circle cx="503" cy="91" r="42"/><text x="503" y="85">MITRE ATT&amp;CK</text><text className="node-name" x="503" y="103">T1003</text></g>
              <g className="graph-node sector"><circle cx="132" cy="334" r="38"/><text x="132" y="328">TARGET</text><text className="node-name" x="132" y="346">Government</text></g>
              <g className="graph-node infra"><circle cx="480" cy="333" r="39"/><text x="480" y="327">INFRASTRUCTURE</text><text className="node-name" x="480" y="345">C2 Server</text></g>
            </svg>
            <div className="extract-card"><span>Extraction confidence</span><strong>94.8%</strong><div><i style={{width:"94.8%"}} /></div></div>
            <div className="graph-status"><span>8 entities</span><span>11 relations</span><span>3 ATT&amp;CK mappings</span></div>
          </div>
        </div>
      </section>

      <section className="problem-band">
        <div><span>THE PROBLEM</span><h2>Security teams read thousands of pages.<br/>Threat actors only need one gap.</h2></div>
        <p>Threat intelligence arrives as prose scattered across advisories, research blogs, and reports. Manual triage is slow, inconsistent, and difficult to connect across time. This project turns that stream into structured, searchable intelligence automatically.</p>
      </section>

      <section className="pipeline-section" id="pipeline">
        <div className="section-heading"><div><span className="section-kicker">INTELLIGENCE PIPELINE</span><h2>From raw text to actionable context.</h2></div><p>Each stage is observable and designed to preserve provenance, confidence, and analyst control.</p></div>
        <div className="pipeline-grid">
          {pipeline.map((item, idx) => <article className="pipeline-card" key={item.step}><span className="step">{item.step}</span><div className="pipeline-icon">{["↧","⌁","◎","◇"][idx]}</div><h3>{item.title}</h3><p>{item.text}</p><div className="pipeline-tech">{[["CISA","RSS","OSINT"],["NER","RE","IOC"],["MITRE","STIX 2.1","TTP"],["NEO4J","CYPHER","GRAPH"]][idx].map(t=><b key={t}>{t}</b>)}</div>{idx < 3 && <span className="pipeline-arrow">→</span>}</article>)}
        </div>
      </section>

      <section className="objectives-section" id="architecture">
        <div className="objectives-copy"><span className="section-kicker">PROJECT OBJECTIVES</span><h2>A system built for both automation and investigation.</h2><p>Not just an NLP demo: the goal is a traceable CTI workflow that can ingest, understand, normalize, connect, and surface intelligence to analysts.</p><Link href="/admin" className="text-link">Open admin metrics &amp; operations <span>→</span></Link></div>
        <div className="objective-list">
          {objectives.map((o,i)=><article key={o[0]}><span>0{i+1}</span><div><h3>{o[0]}</h3><p>{o[1]}</p></div></article>)}
        </div>
      </section>

      <section className="sample-section">
        <div className="sample-copy"><span className="section-kicker">EXAMPLE EXTRACTION</span><h2>One sentence becomes connected intelligence.</h2><p className="report-text">“APT29 operators used <mark>Mimikatz</mark> to dump credentials from compromised government systems before communicating with external command-and-control infrastructure.”</p></div>
        <div className="entity-list">{examples.map((e,i)=><div className="entity-row" key={e.label}><span className="entity-index">0{i+1}</span><div><small>{e.label}</small><strong>{e.value}</strong></div><b>{e.type}</b></div>)}</div>
      </section>

      <section className="admin-preview">
        <div className="admin-preview-copy"><div className="eyebrow"><span className="eyebrow-pulse"/> OPERATIONS &amp; QUALITY</div><h2>Know what the pipeline is doing — and intervene when it matters.</h2><p>The admin dashboard is the operational control plane: ingestion health, extraction quality, ATT&amp;CK coverage, source management, queue status, failed jobs, and knowledge-graph growth.</p><Link href="/admin" className="primary-action">Open admin dashboard <span>→</span></Link></div>
        <div className="mini-dashboard">
          <div className="mini-head"><span>System health</span><b><i/> All services operational</b></div>
          <div className="mini-metrics"><div><small>Reports / 24h</small><strong>1,284</strong><span>↑ 12.4%</span></div><div><small>Entities extracted</small><strong>18.6K</strong><span>↑ 8.1%</span></div><div><small>Mapping coverage</small><strong>87.3%</strong><span>↑ 3.8%</span></div></div>
          <div className="mini-chart"><div className="chart-head"><span>Pipeline throughput</span><small>last 12 hours</small></div><svg viewBox="0 0 520 170" preserveAspectRatio="none"><path className="area" d="M0 150 L0 128 C35 122 50 126 82 108 S138 112 166 88 S224 102 252 74 S310 86 340 55 S395 72 424 38 S480 45 520 20 L520 150Z"/><path className="line" d="M0 128 C35 122 50 126 82 108 S138 112 166 88 S224 102 252 74 S310 86 340 55 S395 72 424 38 S480 45 520 20"/></svg></div>
          <div className="mini-jobs"><span><i className="ok"/> Ingestion worker <b>Running</b></span><span><i className="ok"/> NLP extraction <b>Running</b></span><span><i className="warn"/> STIX export <b>2 queued</b></span></div>
        </div>
      </section>

      <footer className="landing-footer"><Brand/><p>Automated Cyber Threat Intelligence Extraction &amp; Knowledge Graph</p><div><Link href="/intelligence">Threat Map</Link><Link href="/admin">Admin</Link></div></footer>
    </main>
  );
}
