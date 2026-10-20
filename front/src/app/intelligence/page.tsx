"use client";

import { useEffect, useState } from "react";

// Preserve the existing visual markup and CSS. Only how the 3D engine starts changes.
const appMarkup = "\n<div id=\"globeStage\">\n<div class=\"vignette\"></div><div class=\"grain\"></div>\n<div class=\"hud\"><strong>Global Cyber Activity</strong>severity-colored threat visualization</div>\n<div class=\"status\"><i></i>geo boundaries · local</div>\n<div class=\"version-tag\">version14</div>\n<div class=\"controls\">\n<div class=\"segmented\"><button class=\"btn active\" id=\"btnCountries\">Countries</button><button class=\"btn\" id=\"btnContinents\">Continents</button></div>\n<div class=\"segmented theme-seg\"><span class=\"theme-label\">Theme</span><button class=\"btn theme-btn active\" data-theme=\"default\">Default</button><button class=\"btn theme-btn\" data-theme=\"alert\">Alert</button><button class=\"btn theme-btn\" data-theme=\"violet\">Violet</button></div>\n<div class=\"filter-shell\" id=\"filterShell\">\n<button class=\"btn filter-trigger\" id=\"filterToggle\" type=\"button\">Filters <span class=\"filter-badge\" id=\"filterBadge\">0</span><span class=\"chev\">⌄</span></button>\n<div class=\"filter-panel\" id=\"filterPanel\">\n<div class=\"filter-panel-head\"><span>Globe filters</span><span>click outside to close</span></div>\n<div class=\"select-wrap\"><label>Continent</label><select id=\"continentFilter\"><option value=\"all\">All continents</option></select></div>\n<div class=\"select-wrap country\"><label>Country</label><select id=\"countryFilter\"><option value=\"all\">All countries</option></select></div>\n<div class=\"select-wrap\"><label>Signals</label><select id=\"signalLimit\"><option value=\"20\">20 signals</option><option selected=\"\" value=\"32\">32 signals</option><option value=\"48\">48 signals</option><option value=\"70\">70 signals</option></select></div>\n<label class=\"toggle-row\" for=\"countryNamesToggle\">\n<span class=\"toggle-copy\"><strong>Country names</strong><small>World = all names · continent filter = only that continent</small></span>\n<input id=\"countryNamesToggle\" type=\"checkbox\"/>\n<span class=\"switch\"></span>\n</label>\n<label class=\"toggle-row\" for=\"autoRotateToggle\">\n<span class=\"toggle-copy\"><strong>Auto rotation</strong><small>On by default · pauses while a country or continent feed is open</small></span>\n<input checked=\"\" id=\"autoRotateToggle\" type=\"checkbox\"/>\n<span class=\"switch\"></span>\n</label>\n</div>\n</div>\n</div>\n<div class=\"labels\" id=\"labels\"></div>\n<div class=\"mode-badge\" id=\"modeBadge\">Mode: <b>Countries</b> · <b>32</b> signals</div>\n<div class=\"legend\"><div class=\"legend-title\">Attack severity</div><div class=\"legend-row\"><span class=\"legend-dot\" style=\"color:#4fe3ff;background:#4fe3ff\"></span>Low</div><div class=\"legend-row\"><span class=\"legend-dot\" style=\"color:#ffd166;background:#ffd166\"></span>Medium</div><div class=\"legend-row\"><span class=\"legend-dot\" style=\"color:#ff8b3d;background:#ff8b3d\"></span>High</div><div class=\"legend-row\"><span class=\"legend-dot\" style=\"color:#ff334e;background:#ff334e\"></span>Critical</div></div>\n<div class=\"tooltip\" id=\"tooltip\"></div>\n</div>\n<aside aria-hidden=\"true\" class=\"news-panel\" id=\"newsPanel\">\n<div class=\"news-head\">\n<div class=\"news-topline\"><div class=\"news-kicker\" id=\"newsKicker\">Country threat drill-down</div><button aria-label=\"Close\" class=\"close-news\" id=\"closeNews\">×</button></div>\n<div class=\"country-row\"><div class=\"flag-chip\" id=\"flagChip\">🌐</div><div><h2 class=\"country-title\" id=\"countryTitle\">Country</h2><div class=\"country-sub\" id=\"countrySub\">Selected cyber activity</div></div></div>\n<div class=\"threat-summary\"><div class=\"summary-card\"><span>Activity</span><strong id=\"detailActivity\">0/100</strong></div><div class=\"summary-card\"><span>Severity</span><strong class=\"severity\" id=\"detailSeverity\">LOW</strong></div><div class=\"summary-card\"><span>Visible signals</span><strong id=\"detailSignals\">0</strong></div></div>\n</div>\n<div class=\"proximity\"><div class=\"proximity-title\"><span>Regional exposure</span><small>distance from selected country</small></div><div class=\"proximity-bar\"><span></span><span></span><span></span></div><div class=\"proximity-labels\"><span>near · 70%</span><span>mid · 30%</span><span>far · fades</span></div></div>\n<div class=\"news-toolbar\"><h3 id=\"feedTitle\">Recent cyber news</h3><div class=\"news-source\">GDELT · recent</div></div>\n<div class=\"news-list\" id=\"newsList\"><div class=\"news-loading\">Select a threat or country to load the news feed.</div></div>\n</aside>\n<div class=\"loading\" id=\"loading\"><div class=\"loader\">Loading local map data…</div></div>\n";
const threeImportMap = "{\"imports\":{\"three\":\"https://cdn.jsdelivr.net/npm/three@0.166.1/build/three.module.js\",\"three/addons/\":\"https://cdn.jsdelivr.net/npm/three@0.166.1/examples/jsm/\"}}";

type GlobeStarter = {
  mountGlobe: (root: HTMLElement, onError: (message: string) => void) => () => void;
};

declare global {
  interface Window {
    __ctiGlobeReady?: boolean;
    __ctiGlobeStarted?: boolean;
    __ctiMountGlobe?: GlobeStarter["mountGlobe"];
  }
}

// The same module promise may be reused between soft route navigations.
// Import maps must be installed before the first module load.
let cachedGlobeModule: Promise<GlobeStarter> | null = null;

function loadGlobeModule(): Promise<GlobeStarter> {
  if (window.__ctiMountGlobe) {
    return Promise.resolve({ mountGlobe: window.__ctiMountGlobe });
  }
  if (!cachedGlobeModule) {
    const importMapId = "cti-three-importmap";
    if (!document.getElementById(importMapId)) {
      const map = document.createElement("script");
      map.id = importMapId;
      map.type = "importmap";
      map.textContent = threeImportMap;
      document.head.appendChild(map);
    }
    // Browser loads the module from /public after React mounts this route.
    // A DOM-created module executes on client navigation. The runtime itself
    // is initialized for each visit, and disposed on unmount.
    cachedGlobeModule = new Promise<GlobeStarter>((resolve, reject) => {
      const loader = document.createElement("script");
      loader.type = "module";
      loader.src = "/globe/globe-runtime.mjs";
      loader.onload = () => {
        if (window.__ctiMountGlobe) resolve({ mountGlobe: window.__ctiMountGlobe });
        else reject(new Error("Globe module loaded without its initializer"));
      };
      loader.onerror = () => reject(new Error("Cannot download or import the globe module or its Three.js dependencies"));
      document.head.appendChild(loader);
    });
  }
  return cachedGlobeModule.catch((error) => {
    cachedGlobeModule = null;
    throw error;
  });
}

export default function IntelligencePage() {
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const root = document.getElementById("app");
    if (!root) return;
    const retryMap = () => setRetry((n) => n + 1);
    window.addEventListener("cti:retry", retryMap);
    let cancelled = false;
    let teardown: (() => void) | undefined;
    let finished = false;
    window.__ctiGlobeReady = false;
    window.__ctiGlobeStarted = false;
    const watchdog = window.setTimeout(() => {
      if (cancelled || finished) return;
      // Only show an actionable error; never rely on a hard refresh.
      const message = "3D-модуль не ответил. Проверь соединение с CDN Three.js и нажми Retry.";
      setError(message);
    }, 18000);

    loadGlobeModule()
      .then(({ mountGlobe }) => {
        if (cancelled || !root.isConnected) return;
        finished = true;
        window.clearTimeout(watchdog);
        setError(null);
        teardown = mountGlobe(root, (message) => { if (!cancelled) setError(message); });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        finished = true;
        window.clearTimeout(watchdog);
        console.error("CTI Three.js loading error:", err);
        setError("Three.js не загрузился: " + (err instanceof Error ? err.message : String(err)));
      });

    return () => {
      cancelled = true;
      window.removeEventListener("cti:retry", retryMap);
      window.clearTimeout(watchdog);
      teardown?.();
      window.__ctiGlobeReady = false;
      window.__ctiGlobeStarted = false;
    };
  }, [retry]);

  return (
    <>
      <div id="app" dangerouslySetInnerHTML={{ __html: appMarkup }} />
      {error && (
        <div role="alert" style={{ position: "fixed", zIndex: 3000, bottom: 20, left: 20, right: 20, maxWidth: 580, margin: "0 auto", border: "1px solid #e05d66", borderRadius: 12, background: "#101726", color: "#fff", padding: 16, boxShadow: "0 8px 30px #0007" }}>
          <div style={{ marginBottom: 8 }}>Не удалось запустить карту: {error}</div>
          <button type="button" onClick={() => { setError(null); setRetry((n) => n + 1); }} style={{ cursor: "pointer", padding: "8px 16px", borderRadius: 6, background: "#13bdd1", color: "#041018", border: 0 }}>Retry map</button>
        </div>
      )}
    </>
  );
}
