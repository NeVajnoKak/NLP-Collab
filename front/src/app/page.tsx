import Link from "next/link";
import Brand from "../components/Brand";

const pipeline = [
  { step: "01", title: "Ingest", text: "Import incident datasets; news monitoring is in beta preview." },
  { step: "02", title: "Extract", text: "Explore classification and named entity recognition in the beta lab." },
  { step: "03", title: "Map", text: "Resolve explicit MITRE ATT&CK technique references." },
  { step: "04", title: "Connect", text: "Visualize relationships from documented incident records." },
];

const objectives = [
  ["Automated ingestion", "Incident datasets, cybersecurity news and source provenance."],
  ["NLP extraction", "Text classification and named entity recognition for CTI reports."],
  ["Framework mapping", "MITRE ATT&CK reference catalog; semantic mapping and STIX export are research objectives."],
  ["Knowledge graph", "Incident-derived entity relationships; learned relation extraction and Neo4j are research objectives."],
];


export default function Home() {
  return (
    <main className="landing-shell">
      <nav className="landing-nav">
        <Link href="/" className="brand-link"><Brand /></Link>
        <div className="landing-links">
          <a href="#overview">Overview</a>
          <a href="#pipeline">Pipeline</a>
          <a href="#architecture">Architecture</a>
          <Link href="/intelligence">Threat Map</Link><Link href="/alerts">Alerts</Link>
        </div>
        <Link className="nav-console" href="/admin"><span className="live-dot" /> Admin console</Link>
      </nav>

      <section className="hero" id="overview">
        <div className="hero-grid" />
        <div className="hero-glow hero-glow-a" /><div className="hero-glow hero-glow-b" />
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-pulse" /> AUTOMATED CTI EXTRACTION &amp; KNOWLEDGE GRAPH</div>
          <h1>Cyber threat intelligence.<em> Connected.</em></h1>
          <p className="hero-lede">A research platform for incident analysis, knowledge graph visualization and geographic intelligence, with beta previews for news monitoring and text analysis.</p>
          <div className="hero-actions">
            <Link href="/intelligence" className="primary-action">Explore intelligence <span>↗</span></Link>
            <a href="#pipeline" className="secondary-action">View pipeline <span>↓</span></a>
          </div>
          <div className="hero-proof">
            <span><b>NER</b> entity extraction</span><i />
            <span><b>MITRE</b> ATT&amp;CK mapping</span><i />
            <span><b>CTI</b> incident analytics</span><i />
            <span><b>KG</b> evidence graph</span>
          </div>
        </div>

        <div className="hero-visual" aria-label="CTI knowledge graph preview">
          <div className="visual-topbar"><span><i /> KNOWLEDGE GRAPH</span><b>SCHEMA</b></div>
          <div className="graph-canvas">
            <svg viewBox="0 0 600 440" role="img" aria-label="Knowledge graph schema connecting incidents to actors, affected countries, organizations and categories">
              <defs><filter id="nodeGlow"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
              <g className="graph-lines">
                <path d="M300 195 C220 160 180 116 112 95"/><path d="M300 195 C390 145 440 112 503 91"/><path d="M300 195 C238 250 190 296 132 334"/><path d="M300 195 C374 244 416 291 480 333"/>
              </g>
              <g className="graph-labels"><text x="184" y="122">REPORTED_ACTOR</text><text x="390" y="126">AFFECTS</text><text x="187" y="265">TARGETS</text><text x="395" y="264">CLASSIFIED_AS</text></g>
              <g className="graph-node actor" filter="url(#nodeGlow)"><circle cx="300" cy="195" r="48"/><text x="300" y="188">RECORD</text><text className="node-name" x="300" y="209">Incident</text></g>
              <g className="graph-node malware"><circle cx="112" cy="95" r="39"/><text x="112" y="91">ENTITY</text><text className="node-name" x="112" y="109">Actor</text></g>
              <g className="graph-node attack"><circle cx="503" cy="91" r="42"/><text x="503" y="85">LOCATION</text><text className="node-name" x="503" y="103">Country</text></g>
              <g className="graph-node sector"><circle cx="132" cy="334" r="47"/><text x="132" y="328">TARGET</text><text className="node-name" x="132" y="346">Organization</text></g>
              <g className="graph-node infra"><circle cx="480" cy="333" r="39"/><text x="480" y="327">TYPE</text><text className="node-name" x="480" y="345">Category</text></g>
            </svg>
            <div className="graph-status"><span>Incident relationship schema</span></div>
          </div>
        </div>
      </section>

      <section className="pipeline-section" id="pipeline">
        <div className="section-heading"><div><span className="section-kicker">INTELLIGENCE PIPELINE</span><h2>Intelligence processing pipeline.</h2></div><p>Data collection, NLP, reference mapping and graph analysis.</p></div>
        <div className="pipeline-grid">
          {pipeline.map((item, idx) => <article className="pipeline-card" key={item.step}><span className="step">{item.step}</span><div className="pipeline-icon">{["↧","⌁","◎","◇"][idx]}</div><h3>{item.title}</h3><p>{item.text}</p><div className="pipeline-tech">{[["CEDB","EUREPOC","GDELT"],["NLP","NER","CLASSIFICATION"],["MITRE","ATT&CK","REFERENCE"],["ENTITIES","EDGES","GRAPH"]][idx].map(t=><b key={t}>{t}</b>)}</div>{idx < 3 && <span className="pipeline-arrow">→</span>}</article>)}
        </div>
      </section>

      <section className="objectives-section" id="architecture">
        <div className="objectives-copy"><span className="section-kicker">PROJECT OBJECTIVES</span><h2>System architecture.</h2><p>Project scope: automated collection, information extraction, standardization and visual investigation.</p><Link href="/admin" className="text-link">Open workspace <span>→</span></Link></div>
        <div className="objective-list">
          {objectives.map((o,i)=><article key={o[0]}><span>0{i+1}</span><div><h3>{o[0]}</h3><p>{o[1]}</p></div></article>)}
        </div>
      </section>

      <section className="admin-preview">
        <div className="admin-preview-copy"><span className="section-kicker">INTELLIGENCE WORKSPACE</span><h2>Global threat analysis.</h2><p>Incident records, geographic distribution, source management and model evaluation.</p><Link href="/admin" className="primary-action">Open console <span>→</span></Link></div>
        <div className="cti-workspace-links">{[["01","Threat atlas","Geographic distribution of reported incidents","/intelligence"],["02","Research console","Incident analysis, evidence graphs and NLP metrics","/admin"]].map(([number,title,description,href])=><Link key={number} href={href}><span>{number}</span><div><h3>{title}</h3><p>{description}</p></div><b aria-hidden="true">↗</b></Link>)}</div>
      </section>

      <footer className="landing-footer"><Brand/><p>Automated Cyber Threat Intelligence Extraction &amp; Knowledge Graph</p><div><Link href="/intelligence">Threat Map</Link><Link href="/alerts">Alerts</Link><Link href="/admin">Admin</Link></div></footer>
    </main>
  );
}