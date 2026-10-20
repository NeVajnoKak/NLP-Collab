import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Start the 3D map for this React mount. Returns a synchronous teardown function. */
export function mountGlobe(root, onError) {
  if (!root || !root.isConnected) return () => {};
  let destroyed = false;
  let frame = 0;
  let observer = null;
  let rendererForCleanup = null;
  let controlsForCleanup = null;
  let sceneForCleanup = null;
  const cleanupNews = new Set();
  const listeners = [];
  const controller = new AbortController();
  const isActive = () => !destroyed && root.isConnected;
  const onWindow = (type, listener, options) => {
    window.addEventListener(type, listener, options);
    listeners.push([type, listener, options]);
  };
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    controller.abort();
    cancelAnimationFrame(frame);
    if (observer) observer.disconnect();
    for (const [type, listener, options] of listeners) window.removeEventListener(type, listener, options);
    for (const callback of cleanupNews) callback();
    if (controlsForCleanup) controlsForCleanup.dispose();
    if (sceneForCleanup) {
      const disposed = new Set();
      sceneForCleanup.traverse((object) => {
        if (object.geometry && !disposed.has(object.geometry)) {
          disposed.add(object.geometry); object.geometry.dispose();
        }
        const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
        for (const material of materials) {
          if (disposed.has(material)) continue;
          disposed.add(material);
          for (const property of ['map', 'alphaMap', 'normalMap', 'roughnessMap', 'metalnessMap']) {
            const texture = material[property];
            if (texture && !disposed.has(texture)) { disposed.add(texture); texture.dispose(); }
          }
          material.dispose();
        }
      });
    }
    if (rendererForCleanup) {
      rendererForCleanup.dispose();
      rendererForCleanup.forceContextLoss();
      rendererForCleanup.domElement.remove();
    }
    // The news overlay toggles a global CSS class; release it on navigation.
    document.body.classList.remove('detail-open');
    document.body.dataset.theme = 'default';
  }
  async function boot() {
    if (!isActive()) return;
// These world boundaries are included in /public/geo — no external GeoJSON request.
const GEOJSON_URL='/geo/countries-110m.geojson';
const loadingText=loadingPhase=>{ const label=loading?.querySelector('.loader'); if(label) label.textContent=loadingPhase; };
window.__ctiGlobeStarted=true;
const FLAG_BASE='https://flagcdn.com/';
const ISO2_OVERRIDES={
  'United States of America':'us','United States':'us','Russia':'ru','Russian Federation':'ru','France':'fr','Norway':'no','Kosovo':'xk','South Korea':'kr','Korea, Republic of':'kr','North Korea':'kp','Taiwan':'tw','Palestine':'ps','Western Sahara':'eh','Somaliland':'so','Greenland':'gl','Democratic Republic of the Congo':'cd','Republic of the Congo':'cg','Czechia':'cz','Czech Republic':'cz','Tanzania':'tz','Vietnam':'vn','Laos':'la','Syria':'sy','Iran':'ir','Bolivia':'bo','Venezuela':'ve','United Arab Emirates':'ae'
};
const THEMES={
  default:{fog:0x02050d,land:[.13,.80,.90],shell:0x0e6074,ring:0x25bfd6,border:0xffffff,glow:0x7cefff,star:0x3dc6dd,atmo1:0x0ac1d8,atmo2:0x1ddff1,neighbor:0x32c8df,risk:{low:0x4fe3ff,medium:0xffd166,high:0xff8b3d,critical:0xff334e}},
  alert:{fog:0x080307,land:[.82,.18,.24],shell:0x5d1923,ring:0x9c2534,border:0xfff2f4,glow:0xff435f,star:0x8f2635,atmo1:0xff334e,atmo2:0xff6b4a,neighbor:0xff664f,risk:{low:0xf1f5f9,medium:0xffba08,high:0xff6b35,critical:0xff163d}},
  violet:{fog:0x05030d,land:[.49,.35,.90],shell:0x281b5b,ring:0x6048a8,border:0xf7f1ff,glow:0xb189ff,star:0x6450a8,atmo1:0x7c4dff,atmo2:0x4fa9ff,neighbor:0x8f67e8,risk:{low:0x8bdcff,medium:0xc99cff,high:0xff6bd6,critical:0xff3459}}
};
const app=root,stage=root.querySelector('#globeStage'),loading=root.querySelector('#loading');
const labelsEl=document.getElementById('labels'),tooltip=document.getElementById('tooltip'),newsPanel=document.getElementById('newsPanel'),newsList=document.getElementById('newsList');
const countryTitle=document.getElementById('countryTitle'),countrySub=document.getElementById('countrySub'),detailActivity=document.getElementById('detailActivity'),detailSeverity=document.getElementById('detailSeverity'),detailSignals=document.getElementById('detailSignals'),flagChip=document.getElementById('flagChip'),feedTitle=document.getElementById('feedTitle'),newsKicker=document.getElementById('newsKicker');
const continentFilter=document.getElementById('continentFilter'),countryFilter=document.getElementById('countryFilter'),signalLimit=document.getElementById('signalLimit'),countryNamesToggle=document.getElementById('countryNamesToggle'),autoRotateToggle=document.getElementById('autoRotateToggle'),filterToggle=document.getElementById('filterToggle'),filterPanel=document.getElementById('filterPanel'),filterShell=document.getElementById('filterShell'),filterBadge=document.getElementById('filterBadge');

const scene=new THREE.Scene();sceneForCleanup=scene;scene.fog=new THREE.FogExp2(THEMES.default.fog,.018);
const camera=new THREE.PerspectiveCamera(38,innerWidth/innerHeight,.1,100);camera.position.set(.15,.12,7.15);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});rendererForCleanup=renderer;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;stage.prepend(renderer.domElement);renderer.setSize(Math.max(1,stage.clientWidth||innerWidth),Math.max(1,stage.clientHeight||innerHeight),false);
const controls=new OrbitControls(camera,renderer.domElement);controlsForCleanup=controls;controls.enableDamping=true;controls.dampingFactor=.05;controls.enablePan=false;controls.minDistance=4.1;controls.maxDistance=10;controls.autoRotate=true;controls.autoRotateSpeed=.24;
const group=new THREE.Group();group.rotation.x=-.06;group.rotation.y=-.38;group.position.set(0,0,0);scene.add(group);const R=2.45;
let currentTheme='default',currentMode='countries',detailOpen=false,newsRequestId=0,selectedFeature=null;
let selectedContinent='all',selectedCountry='all',maxSignals=32,showCountryNames=false,autoRotateEnabled=true,focusAnim=null;
group.position.set(0,0,0);

function ll(lat,lon,r=R){const phi=(90-lat)*Math.PI/180,theta=(lon+180)*Math.PI/180;return new THREE.Vector3(-r*Math.sin(phi)*Math.cos(theta),r*Math.cos(phi),r*Math.sin(phi)*Math.sin(theta))}
function featureName(f){const p=f?.properties||{};return p.ADMIN||p.NAME_EN||p.NAME||p.SOVEREIGNT||p.BRK_NAME||'Unknown country'}
function featureContinent(f){return f?.properties?.CONTINENT||'Other'}
function featureISO2(f){const p=f?.properties||{},name=featureName(f);if(ISO2_OVERRIDES[name])return ISO2_OVERRIDES[name];for(const v of[p.ISO_A2_EH,p.ISO_A2,p.WB_A2,p.BRK_A2]){const code=String(v||'').trim().toLowerCase();if(code&&code!=='-99'&&/^[a-z]{2}$/.test(code))return code}return null}
function polygonsFromGeometry(g){if(!g)return[];return g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]}
function unwrapRing(ring){if(!ring?.length)return[];const out=[[ring[0][0],ring[0][1]]];let prev=ring[0][0];for(let i=1;i<ring.length;i++){let lon=ring[i][0];while(lon-prev>180)lon-=360;while(lon-prev<-180)lon+=360;out.push([lon,ring[i][1]]);prev=lon}return out}
function pointInRing(lon,lat,ring){let inside=false;const rr=unwrapRing(ring);if(!rr.length)return false;let testLon=lon;const avg=rr.reduce((s,p)=>s+p[0],0)/rr.length;while(testLon-avg>180)testLon-=360;while(testLon-avg<-180)testLon+=360;for(let i=0,j=rr.length-1;i<rr.length;j=i++){const xi=rr[i][0],yi=rr[i][1],xj=rr[j][0],yj=rr[j][1];const hit=((yi>lat)!=(yj>lat))&&(testLon<(xj-xi)*(lat-yi)/(yj-yi+1e-12)+xi);if(hit)inside=!inside}return inside}
function containsFeature(f,lon,lat){for(const poly of polygonsFromGeometry(f.geometry)){if(!pointInRing(lon,lat,poly[0]))continue;let hole=false;for(let h=1;h<poly.length;h++)if(pointInRing(lon,lat,poly[h])){hole=true;break}if(!hole)return true}return false}
function sphericalCentroid(feature){let x=0,y=0,z=0,n=0;for(const poly of polygonsFromGeometry(feature.geometry)){const ring=poly[0]||[];for(let i=0;i<ring.length;i+=Math.max(1,Math.floor(ring.length/80))){const lon=ring[i][0]*Math.PI/180,lat=ring[i][1]*Math.PI/180,cl=Math.cos(lat);x+=cl*Math.cos(lon);y+=cl*Math.sin(lon);z+=Math.sin(lat);n++}}if(!n)return{lon:0,lat:0};return{lon:Math.atan2(y,x)*180/Math.PI,lat:Math.atan2(z,Math.sqrt(x*x+y*y))*180/Math.PI}}
function haversine(a,b){const toR=Math.PI/180,dLat=(b.lat-a.lat)*toR,dLon=(b.lon-a.lon)*toR,la1=a.lat*toR,la2=b.lat*toR;const h=Math.sin(dLat/2)**2+Math.cos(la1)*Math.cos(la2)*Math.sin(dLon/2)**2;return 6371*2*Math.asin(Math.min(1,Math.sqrt(h)))}
function neighborOpacity(km){if(km<=1200)return .70;if(km<=3500)return .70-(km-1200)/(3500-1200)*.40;if(km<=7000)return .30-(km-3500)/(7000-3500)*.22;return .02}
function activityFromPower(p){return Math.max(1,Math.min(100,Math.round(p*70)))}
function severityFromPower(p){const a=activityFromPower(p);return a>=82?'critical':a>=66?'high':a>=45?'medium':'low'}

let geojson;
try {
  const timer=setTimeout(()=>controller.abort(),12000);
  // Works for both an ordinary /intelligence route and a deployment mounted
  // behind /intelligence as a reverse-proxy or Next.js basePath.
  const paths=[GEOJSON_URL];
  const prefix=location.pathname.replace(/\/$/,'');
  if(prefix && prefix!=='/')paths.push(`${prefix}${GEOJSON_URL}`);
  let lastError;
  try{
    for(const path of [...new Set(paths)]){
      try{
        const res=await fetch(path,{signal:controller.signal,cache:'force-cache'});
        if(!res.ok)throw new Error(`${path}: HTTP ${res.status}`);
        geojson=await res.json();
        if(geojson?.type==='FeatureCollection')break;
        throw new Error(`${path}: invalid JSON format`);
      }catch(err){lastError=err;geojson=null;}
    }
  }finally{clearTimeout(timer)}
  if(!geojson)throw lastError||new Error('The GeoJSON asset could not be found');
  if(geojson?.type!=='FeatureCollection'||!Array.isArray(geojson.features)||geojson.features.length<100)throw new Error('Invalid countries GeoJSON');
  loadingText(`Preparing ${geojson.features.length} countries…`);
  // Let the browser paint the progress text before heavy mesh generation.
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  if (!isActive()) return;
}catch(err){
  if (!isActive()) return;
  const label=loading.querySelector('.loader');
  label.replaceChildren();
  label.style.textTransform='none';label.style.letterSpacing='normal';label.style.maxWidth='440px';label.style.lineHeight='1.7';
  const msg=document.createElement('div');msg.textContent=`Local map data not available (${err.message}). Confirm that public/geo/countries-110m.geojson was included in your deployment (tried the root and current page prefix).`;
  const retry=document.createElement('button');retry.type='button';retry.textContent='Retry';retry.style.cssText='display:block;margin:10px auto 0;cursor:pointer;padding:6px 12px';retry.onclick=()=>window.dispatchEvent(new Event('cti:retry'));
  label.append(msg,retry);loading.style.pointerEvents='auto';
  console.error('CTI GeoJSON initialization failed:',err);
  onError?.('Local GeoJSON failed: ' + (err?.message || String(err)));
  destroy();
  return;
}
const features=geojson.features.filter(f=>f.geometry);
const centroids=new Map(features.map(f=>[f,sphericalCentroid(f)]));
// Pre-compute unwrapped rings + bounding boxes once. This avoids millions of
// ring allocations when generating the land dots and finding a city's country.
const preparedFeatures=features.map(feature=>({feature,polygons:polygonsFromGeometry(feature.geometry).map(poly=>poly.map(raw=>{
  const ring=unwrapRing(raw);
  let minLon=Infinity,maxLon=-Infinity,minLat=Infinity,maxLat=-Infinity;
  for(const [lon,lat] of ring){minLon=Math.min(minLon,lon);maxLon=Math.max(maxLon,lon);minLat=Math.min(minLat,lat);maxLat=Math.max(maxLat,lat)}
  return {ring,minLon,maxLon,minLat,maxLat,centerLon:(minLon+maxLon)/2};
}))}));
function isInsidePreparedRing(lon,lat,prep){
  if(lat<prep.minLat||lat>prep.maxLat)return false;
  let x=lon;
  while(x-prep.centerLon>180)x-=360;
  while(x-prep.centerLon<-180)x+=360;
  if(x<prep.minLon||x>prep.maxLon)return false;
  let inside=false,rr=prep.ring;
  for(let i=0,j=rr.length-1;i<rr.length;j=i++){
    const a=rr[i],b=rr[j];
    if(((a[1]>lat)!=(b[1]>lat))&&(x<(b[0]-a[0])*(lat-a[1])/(b[1]-a[1]+1e-12)+a[0]))inside=!inside;
  }
  return inside;
}
function countryAt(lon,lat){
  for(const entry of preparedFeatures){
    for(const rings of entry.polygons){
      if(!rings.length||!isInsidePreparedRing(lon,lat,rings[0]))continue;
      let hole=false;for(let i=1;i<rings.length;i++)if(isInsidePreparedRing(lon,lat,rings[i])){hole=true;break}
      if(!hole)return entry.feature;
    }
  }
  return null;
}
const countryByName=new Map(features.map(f=>[featureName(f),f]));

const continents=[...new Set(features.map(featureContinent))].sort();for(const c of continents){const o=document.createElement('option');o.value=c;o.textContent=c;continentFilter.appendChild(o)}
function populateCountries(){const keep=selectedContinent==='all'?features:features.filter(f=>featureContinent(f)===selectedContinent);countryFilter.innerHTML='<option value="all">All countries</option>';for(const f of [...keep].sort((a,b)=>featureName(a).localeCompare(featureName(b)))){const o=document.createElement('option');o.value=featureName(f);o.textContent=featureName(f);countryFilter.appendChild(o)}if([...countryFilter.options].some(o=>o.value===selectedCountry))countryFilter.value=selectedCountry;else{selectedCountry='all';countryFilter.value='all'}}
populateCountries();

const atmosphere=[];for(const [mul,key,opacity] of[[1.025,'atmo1',.018],[1.07,'atmo2',.012]]){const m=new THREE.Mesh(new THREE.SphereGeometry(R*mul,72,72),new THREE.MeshBasicMaterial({color:THEMES.default[key],transparent:true,opacity,side:THREE.BackSide,blending:THREE.AdditiveBlending}));group.add(m);atmosphere.push({m,key})}
const ringMat=new THREE.LineBasicMaterial({color:THEMES.default.ring,transparent:true,opacity:.055});for(const lat of[-60,-30,0,30,60]){const pts=[];for(let lon=-180;lon<=180;lon+=3)pts.push(ll(lat,lon,R*1.004));group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),ringMat))}
const starsPos=[];for(let i=0;i<650;i++){const d=8+Math.random()*18,t=Math.random()*Math.PI*2,p=Math.acos(2*Math.random()-1);starsPos.push(d*Math.sin(p)*Math.cos(t),d*Math.cos(p),d*Math.sin(p)*Math.sin(t))}const starsGeo=new THREE.BufferGeometry();starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(starsPos,3));const starsMat=new THREE.PointsMaterial({color:THEMES.default.star,size:.012,transparent:true,opacity:.25});scene.add(new THREE.Points(starsGeo,starsMat));

function geoSegments(){const all=[],edgeMap=new Map(),round=n=>Math.round(n*1e4)/1e4,key=(a,b)=>{const A=`${round(a[0])},${round(a[1])}`,B=`${round(b[0])},${round(b[1])}`;return A<B?`${A}|${B}`:`${B}|${A}`};for(const f of features){for(const poly of polygonsFromGeometry(f.geometry)){for(const ring0 of poly){const ring=unwrapRing(ring0);for(let i=1;i<ring.length;i++){const seg={a:ring[i-1],b:ring[i]};all.push(seg);const k=key(seg.a,seg.b),e=edgeMap.get(k);if(e)e.count++;else edgeMap.set(k,{count:1,seg})}}}}const coast=[];for(const e of edgeMap.values())if(e.count===1)coast.push(e.seg);return{all,coast}}
const {all:allSegments,coast:coastSegments}=geoSegments();
loadingText('Rendering globe geometry…');
function makeSeg(segments,radius,color,opacity){const pos=[];for(const {a,b} of segments){const va=ll(a[1],a[0],radius),vb=ll(b[1],b[0],radius);pos.push(va.x,va.y,va.z,vb.x,vb.y,vb.z)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));return new THREE.LineSegments(g,new THREE.LineBasicMaterial({color,transparent:true,opacity,depthTest:true}))}
const countryBorders=makeSeg(allSegments,R*1.007,THEMES.default.border,.76),countryGlow=makeSeg(allSegments,R*1.011,THEMES.default.glow,.16),coastBorders=makeSeg(coastSegments,R*1.009,THEMES.default.border,.96),coastGlow=makeSeg(coastSegments,R*1.014,THEMES.default.glow,.22);group.add(countryBorders,countryGlow,coastBorders,coastGlow);

const dotPositions=[],dotColorAttr=[];for(let lat=-82;lat<=82;lat+=1.25){const lonStep=1.25/Math.max(.30,Math.cos(lat*Math.PI/180));for(let lon=-180;lon<=180;lon+=lonStep){if(!countryAt(lon,lat))continue;const v=ll(lat+(Math.random()-.5)*.12,lon+(Math.random()-.5)*.15,R);dotPositions.push(v.x,v.y,v.z);dotColorAttr.push(1,1,1)}}const landGeo=new THREE.BufferGeometry();landGeo.setAttribute('position',new THREE.Float32BufferAttribute(dotPositions,3));landGeo.setAttribute('color',new THREE.Float32BufferAttribute(dotColorAttr,3));const landMat=new THREE.PointsMaterial({size:.017,vertexColors:true,transparent:true,opacity:.93,depthWrite:false,blending:THREE.AdditiveBlending,sizeAttenuation:true});const landPoints=new THREE.Points(landGeo,landMat);group.add(landPoints);
const shellPos=[];for(let lat=-80;lat<=80;lat+=4.5){for(let lon=-180;lon<180;lon+=4.5/Math.max(.35,Math.cos(lat*Math.PI/180))){if(Math.random()>.80){const v=ll(lat,lon,R*1.002);shellPos.push(v.x,v.y,v.z)}}}const shellGeo=new THREE.BufferGeometry();shellGeo.setAttribute('position',new THREE.Float32BufferAttribute(shellPos,3));const shellMat=new THREE.PointsMaterial({color:THEMES.default.shell,size:.008,transparent:true,opacity:.18,depthWrite:false});group.add(new THREE.Points(shellGeo,shellMat));

// 4K selection overlay: selected country flag + distance-based neighboring exposure.
const overlayCanvas=document.createElement('canvas');overlayCanvas.width=4096;overlayCanvas.height=2048;const overlayCtx=overlayCanvas.getContext('2d');const overlayTex=new THREE.CanvasTexture(overlayCanvas);overlayTex.colorSpace=THREE.SRGBColorSpace;overlayTex.minFilter=THREE.LinearMipmapLinearFilter;overlayTex.magFilter=THREE.LinearFilter;overlayTex.generateMipmaps=true;const overlaySphere=new THREE.Mesh(new THREE.SphereGeometry(R*1.0018,160,160),new THREE.MeshBasicMaterial({map:overlayTex,transparent:true,opacity:1,depthWrite:false}));group.add(overlaySphere);
function canvasPoint(lon,lat){return[(lon+180)/360*overlayCanvas.width,(90-lat)/180*overlayCanvas.height]}
function normalizeLonAround(lon,ref){while(lon-ref>180)lon-=360;while(lon-ref<-180)lon+=360;return lon}
function unwrapRingAround(ring,refLon){if(!ring?.length)return[];const out=[];let prev=normalizeLonAround(ring[0][0],refLon);out.push([prev,ring[0][1]]);for(let i=1;i<ring.length;i++){let lon=normalizeLonAround(ring[i][0],refLon);while(lon-prev>180)lon-=360;while(lon-prev<-180)lon+=360;out.push([lon,ring[i][1]]);prev=lon}return out}
function pathPolygon(ctx,poly,xShift=0,refLon=0){const ring=unwrapRingAround(poly[0],refLon);if(!ring.length)return;const p0=canvasPoint(ring[0][0],ring[0][1]);ctx.beginPath();ctx.moveTo(p0[0]+xShift,p0[1]);for(let i=1;i<ring.length;i++){const p=canvasPoint(ring[i][0],ring[i][1]);ctx.lineTo(p[0]+xShift,p[1])}ctx.closePath();for(let h=1;h<poly.length;h++){const hr=unwrapRingAround(poly[h],refLon);if(!hr.length)continue;const q0=canvasPoint(hr[0][0],hr[0][1]);ctx.moveTo(q0[0]+xShift,q0[1]);for(let i=1;i<hr.length;i++){const q=canvasPoint(hr[i][0],hr[i][1]);ctx.lineTo(q[0]+xShift,q[1])}ctx.closePath()}}
function drawFeatureFill(ctx,feature,fill){const ref=(centroids.get(feature)||{lon:0}).lon;ctx.save();ctx.fillStyle=fill;for(const poly of polygonsFromGeometry(feature.geometry)){for(const shift of[-overlayCanvas.width,0,overlayCanvas.width]){pathPolygon(ctx,poly,shift,ref);ctx.fill('evenodd')}}ctx.restore()}
function featureCanvasBounds(feature){const ref=(centroids.get(feature)||{lon:0}).lon;let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;for(const poly of polygonsFromGeometry(feature.geometry)){const ring=unwrapRingAround(poly[0],ref);for(const [lon,lat] of ring){const [x,y]=canvasPoint(lon,lat);minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}}return{minX,maxX,minY,maxY,ref}}
// The country geometry is already the clip path. A flag must cover the entire
// feature rectangle; `contain` leaves transparent strips on countries whose
// geographic bounding-box ratio differs from the flag's own ratio.
function drawFlagFullBleed(ctx,img,x,y,w,h){
  // Geographic flags are decorative texture fills, so mapping the full flag to
  // the geographic bounds is preferable to letterboxing or cropping stripes.
  ctx.drawImage(img,x,y,w,h);
}
const flagCache=new Map();function loadFlagImage(iso){if(flagCache.has(iso))return flagCache.get(iso);const p=new Promise((resolve,reject)=>{const im=new Image();im.crossOrigin='anonymous';im.decoding='async';im.onload=()=>resolve(im);im.onerror=reject;im.src=`${FLAG_BASE}${iso}.svg`});flagCache.set(iso,p);return p}
// A newer country/continent selection invalidates any still-loading flag image.
let selectionRenderId=0;
async function renderSelection(feature){
  const renderId=++selectionRenderId;
  selectedFeature=feature;
  overlayCtx.clearRect(0,0,overlayCanvas.width,overlayCanvas.height);
  if(!feature){overlayTex.needsUpdate=true;return}
  const center=centroids.get(feature),theme=THEMES[currentTheme];
  for(const f of features){
    if(f===feature)continue;
    const km=haversine(center,centroids.get(f)),op=neighborOpacity(km);
    if(op<.03)continue;
    const col=new THREE.Color(theme.neighbor);
    drawFeatureFill(overlayCtx,f,`rgba(${Math.round(col.r*255)},${Math.round(col.g*255)},${Math.round(col.b*255)},${op})`);
  }
  const iso=featureISO2(feature);
  if(iso){
    try{
      const img=await loadFlagImage(iso);
      if(!isActive()||renderId!==selectionRenderId)return;
      const b=featureCanvasBounds(feature),w=Math.max(1,b.maxX-b.minX),h=Math.max(1,b.maxY-b.minY);
      // Draw the *entire* image into the bounding rectangle, including across
      // the +/-180 longitude seam (Russia, Fiji, Aleutian islands).
      for(const poly of polygonsFromGeometry(feature.geometry)){
        for(const shift of[-overlayCanvas.width,0,overlayCanvas.width]){
          overlayCtx.save();
          pathPolygon(overlayCtx,poly,shift,b.ref);
          overlayCtx.clip('evenodd');
          overlayCtx.globalAlpha=.98;
          drawFlagFullBleed(overlayCtx,img,b.minX+shift,b.minY,w,h);
          overlayCtx.restore();
        }
      }
    }catch(err){
      if(!isActive()||renderId!==selectionRenderId)return;
      console.warn('Flag overlay failed',featureName(feature),err);
      drawFeatureFill(overlayCtx,feature,'rgba(255,255,255,.25)');
    }
  }else drawFeatureFill(overlayCtx,feature,'rgba(255,255,255,.25)');
  if(!isActive()||renderId!==selectionRenderId)return;
  const ref=(centroids.get(feature)||{lon:0}).lon;
  overlayCtx.save();overlayCtx.strokeStyle='rgba(255,255,255,.98)';overlayCtx.lineWidth=3;overlayCtx.lineJoin='round';
  for(const poly of polygonsFromGeometry(feature.geometry))for(const shift of[-overlayCanvas.width,0,overlayCanvas.width]){
    pathPolygon(overlayCtx,poly,shift,ref);overlayCtx.stroke();
  }
  overlayCtx.restore();overlayTex.needsUpdate=true;
}
function drawFeatureOutline(ctx,feature,stroke='rgba(255,255,255,.98)',lineWidth=3,glow='#7cefff',blur=12){const ref=(centroids.get(feature)||{lon:0}).lon;ctx.save();ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth;ctx.lineJoin='round';ctx.lineCap='round';if(glow){ctx.shadowColor=glow;ctx.shadowBlur=blur}for(const poly of polygonsFromGeometry(feature.geometry))for(const shift of[-overlayCanvas.width,0,overlayCanvas.width]){pathPolygon(ctx,poly,shift,ref);ctx.stroke()}ctx.restore()}
function distanceToRegion(feature,regionFeatures){const c=centroids.get(feature);let best=Infinity;for(const rf of regionFeatures){const d=haversine(c,centroids.get(rf));if(d<best)best=d;if(best<=350)break}return best}
function renderContinentSelection(continent){++selectionRenderId;selectedFeature=null;overlayCtx.clearRect(0,0,overlayCanvas.width,overlayCanvas.height);if(!continent||continent==='all'){overlayTex.needsUpdate=true;return}const regionFeatures=features.filter(f=>featureContinent(f)===continent),regionSet=new Set(regionFeatures),theme=THEMES[currentTheme],col=new THREE.Color(theme.neighbor),glow=`#${theme.glow.toString(16).padStart(6,'0')}`;for(const f of features){if(regionSet.has(f))continue;const km=distanceToRegion(f,regionFeatures),op=neighborOpacity(km);if(op<.03)continue;drawFeatureFill(overlayCtx,f,`rgba(${Math.round(col.r*255)},${Math.round(col.g*255)},${Math.round(col.b*255)},${op})`)}const core=new THREE.Color(theme.glow);for(const f of regionFeatures){drawFeatureFill(overlayCtx,f,`rgba(${Math.round(core.r*255)},${Math.round(core.g*255)},${Math.round(core.b*255)},.11)`);drawFeatureOutline(overlayCtx,f,'rgba(255,255,255,.98)',3,glow,14)}overlayTex.needsUpdate=true}


const labeledCities=[
{name:'New York',country:'United States of America',lat:40.71,lon:-74,power:1.20},{name:'San Francisco',country:'United States of America',lat:37.77,lon:-122.42,power:1.05},{name:'São Paulo',country:'Brazil',lat:-23.55,lon:-46.63,power:.82},{name:'London',country:'United Kingdom',lat:51.5,lon:-.12,power:.82},{name:'Frankfurt',country:'Germany',lat:50.11,lon:8.68,power:.74},{name:'Moscow',country:'Russia',lat:55.75,lon:37.62,power:1.15},{name:'Dubai',country:'United Arab Emirates',lat:25.2,lon:55.27,power:.70},{name:'Mumbai',country:'India',lat:19.07,lon:72.87,power:.90},{name:'Singapore',country:'Singapore',lat:1.35,lon:103.82,power:1.12},{name:'Tokyo',country:'Japan',lat:35.68,lon:139.69,power:1.05},{name:'Seoul',country:'South Korea',lat:37.56,lon:126.97,power:1.18},{name:'Beijing',country:'China',lat:39.90,lon:116.40,power:1.08},{name:'Sydney',country:'Australia',lat:-33.86,lon:151.20,power:.72},{name:'Johannesburg',country:'South Africa',lat:-26.20,lon:28.04,power:.55},{name:'Shanghai',country:'China',lat:31.23,lon:121.47,power:.97},{name:'Toronto',country:'Canada',lat:43.65,lon:-79.38,power:.70},{name:'Mexico City',country:'Mexico',lat:19.43,lon:-99.13,power:.69}];
function mulberry32(a){return function(){let t=a+=0x6D2B79F5;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const rnd=mulberry32(94127),threatData=[];for(const city of labeledCities){const f=countryAt(city.lon,city.lat);threatData.push({...city,feature:f,country:f?featureName(f):city.country,continent:f?featureContinent(f):'Other'})}for(let i=0;i<85;i++){let lat,lon,f,guard=0;do{lat=-58+rnd()*130;lon=-178+rnd()*356;f=countryAt(lon,lat);guard++}while(!f&&guard<120);if(f)threatData.push({lat,lon,power:.35+rnd()*1.28,city:null,country:featureName(f),continent:featureContinent(f),feature:f})}
const lineGroup=new THREE.Group();group.add(lineGroup);const threatVisuals=[],hitTargets=[];
function createThreatVisual(d){const start=ll(d.lat,d.lon,R*1.014),normal=start.clone().normalize(),end=start.clone().add(normal.multiplyScalar(.28+d.power*1.38)),sev=severityFromPower(d.power),col=THEMES[currentTheme].risk[sev];const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([start,end]),new THREE.LineBasicMaterial({color:col,transparent:true,opacity:sev==='critical'?.95:sev==='high'?.78:.56,blending:THREE.AdditiveBlending,depthWrite:false}));const beamVec=end.clone().sub(start),beamLen=beamVec.length(),beamMid=start.clone().add(end).multiplyScalar(.5);const beamGlow=new THREE.Mesh(new THREE.CylinderGeometry(sev==='critical'?.010:.006,sev==='critical'?.010:.006,beamLen,6,1,true),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:sev==='critical'?.16:.09,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true,side:THREE.DoubleSide}));beamGlow.position.copy(beamMid);beamGlow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),beamVec.clone().normalize());const endDot=new THREE.Mesh(new THREE.SphereGeometry(.013+d.power*.009,10,10),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.98,blending:THREE.AdditiveBlending,depthWrite:false}));endDot.position.copy(end);endDot.userData=d;const baseDot=new THREE.Mesh(new THREE.SphereGeometry(.011,8,8),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.92,blending:THREE.AdditiveBlending}));baseDot.position.copy(start);lineGroup.add(beamGlow,line,endDot,baseDot);const v={d,line,beamGlow,endDot,baseDot,severity:sev,phase:rnd()*Math.PI*2};threatVisuals.push(v);hitTargets.push(endDot)}
threatData.forEach(createThreatVisual);
function matchesFilters(d){if(selectedContinent!=='all'&&d.continent!==selectedContinent)return false;if(selectedCountry!=='all'&&d.country!==selectedCountry)return false;return true}
function applyThreatFilters(){const candidates=threatVisuals.filter(v=>matchesFilters(v.d)).sort((a,b)=>activityFromPower(b.d.power)-activityFromPower(a.d.power));const show=new Set(candidates.slice(0,maxSignals));for(const v of threatVisuals){const vis=show.has(v);v.line.visible=vis;v.beamGlow.visible=vis;v.endDot.visible=vis;v.baseDot.visible=vis}detailSignals.textContent=detailOpen?String(candidates.slice(0,maxSignals).length):'0';refreshBadge();updateFilterUI()}

const cityLabels=threatVisuals.filter(v=>v.d.city).map(v=>{const el=document.createElement('div');el.className='city-label';el.textContent=v.d.city;labelsEl.appendChild(el);return{v,el,baseVec:ll(v.d.lat,v.d.lon,R*1.02)}});
function countryLabelPoint(f){const p=f?.properties||{},x=Number(p.LABEL_X),y=Number(p.LABEL_Y);if(Number.isFinite(x)&&Number.isFinite(y))return{lon:x,lat:y};return centroids.get(f)||{lon:0,lat:0}}
function countryLabelName(f){const p=f?.properties||{};return p.NAME_EN||p.NAME||featureName(f)}
const countryLabels=features.map(feature=>{const p=countryLabelPoint(feature),el=document.createElement('div');el.className='country-label';el.textContent=countryLabelName(feature);labelsEl.appendChild(el);return{feature,el,baseVec:ll(p.lat,p.lon,R*1.025)}});
function labelFeatureAllowed(feature){if(!showCountryNames)return false;if(selectedCountry!=='all')return featureName(feature)===selectedCountry;if(selectedContinent!=='all')return featureContinent(feature)===selectedContinent;return true}
function placeLabel(item,rect,yOffset=0){const world=item.baseVec.clone().applyMatrix4(group.matrixWorld),scr=world.clone().project(camera),normal=world.clone().normalize(),camDir=camera.position.clone().sub(world).normalize(),visible=normal.dot(camDir)>.20&&scr.z<1&&scr.x>-1.08&&scr.x<1.08&&scr.y>-1.08&&scr.y<1.08;if(!visible){item.el.style.display='none';return}item.el.style.display='block';item.el.style.left=((scr.x*.5+.5)*rect.width)+'px';item.el.style.top=((-scr.y*.5+.5)*rect.height+yOffset)+'px'}
function updateLabels(){const rect=renderer.domElement.getBoundingClientRect();for(const item of cityLabels){if(!item.v.endDot.visible){item.el.style.display='none';continue}placeLabel(item,rect,-9)}for(const item of countryLabels){if(!labelFeatureAllowed(item.feature)){item.el.style.display='none';continue}item.el.classList.toggle('selected-label',selectedFeature===item.feature||selectedCountry===featureName(item.feature));placeLabel(item,rect,0)}}

// v13 navigation: selecting a country/continent centers it with geographic north kept upright.
// The camera stays on its side; the globe rotates without adding unwanted roll.
const CONTINENT_FOCUS={
  'Europe':{lat:51,lon:15,distance:5.35},
  'Asia':{lat:35,lon:88,distance:5.95},
  'Africa':{lat:3,lon:20,distance:5.55},
  'North America':{lat:43,lon:-101,distance:5.75},
  'South America':{lat:-16,lon:-61,distance:5.55},
  'Oceania':{lat:-24,lon:136,distance:5.55},
  'Antarctica':{lat:-79,lon:20,distance:5.95}
};
function easeFocus(t){return 1-Math.pow(1-t,3)}
function sampledFeatureRadiusDeg(feature,center){
  let maxKm=0;
  for(const poly of polygonsFromGeometry(feature.geometry)){
    const ring=poly[0]||[];
    const step=Math.max(1,Math.floor(ring.length/70));
    for(let i=0;i<ring.length;i+=step){
      const p={lon:ring[i][0],lat:ring[i][1]};
      maxKm=Math.max(maxKm,haversine(center,p));
    }
  }
  return maxKm/111.2;
}
function countryFocusPoint(feature){
  const p=countryLabelPoint(feature);
  const radius=sampledFeatureRadiusDeg(feature,p);
  let distance=4.35;
  if(radius>3)distance=4.55;
  if(radius>7)distance=4.85;
  if(radius>13)distance=5.18;
  if(radius>22)distance=5.55;
  if(radius>34)distance=5.95;
  return{lat:p.lat,lon:p.lon,distance};
}
function fallbackContinentFocus(continent){
  const fs=features.filter(f=>featureContinent(f)===continent);
  let x=0,y=0,z=0,n=0;
  for(const f of fs){const c=centroids.get(f);if(!c)continue;const lon=c.lon*Math.PI/180,lat=c.lat*Math.PI/180,cl=Math.cos(lat);x+=cl*Math.cos(lon);y+=cl*Math.sin(lon);z+=Math.sin(lat);n++}
  if(!n)return{lat:0,lon:0,distance:6};
  return{lon:Math.atan2(y,x)*180/Math.PI,lat:Math.atan2(z,Math.sqrt(x*x+y*y))*180/Math.PI,distance:5.7};
}
function focusGlobe(lat,lon,distance=5.2){
  // v13: north-up focus. The selected place faces the camera, while geographic
  // north stays visually vertical. This removes the diagonal/rolled globe that
  // could happen with setFromUnitVectors in v12.
  const rad=Math.PI/180;
  const la=lat*rad,lo=lon*rad;

  // Local geographic basis at the selected coordinate.
  const localNormal=new THREE.Vector3(
    Math.cos(la)*Math.cos(lo),
    Math.sin(la),
    -Math.cos(la)*Math.sin(lo)
  ).normalize();
  const localNorth=new THREE.Vector3(
    -Math.sin(la)*Math.cos(lo),
    Math.cos(la),
    Math.sin(la)*Math.sin(lo)
  ).normalize();
  const localEast=new THREE.Vector3().crossVectors(localNorth,localNormal).normalize();

  // Camera-facing basis. Project camera.up onto the screen plane so "north"
  // remains straight up even if the camera is slightly above/below the equator.
  const camDir=camera.position.clone().sub(controls.target).normalize();
  let screenUp=camera.up.clone().sub(camDir.clone().multiplyScalar(camera.up.dot(camDir)));
  if(screenUp.lengthSq()<1e-8)screenUp.set(0,1,0);
  screenUp.normalize();
  const screenRight=new THREE.Vector3().crossVectors(screenUp,camDir).normalize();

  // Rotation that maps [east,north,normal] -> [right,up,camera].
  const localBasis=new THREE.Matrix4().makeBasis(localEast,localNorth,localNormal);
  const desiredBasis=new THREE.Matrix4().makeBasis(screenRight,screenUp,camDir);
  const targetMatrix=new THREE.Matrix4().multiplyMatrices(
    desiredBasis,
    localBasis.clone().invert()
  );
  const targetQ=new THREE.Quaternion().setFromRotationMatrix(targetMatrix).normalize();

  const toCam=controls.target.clone().add(camDir.clone().multiplyScalar(distance));
  focusAnim={
    start:performance.now(),duration:680,
    fromQ:group.quaternion.clone(),toQ:targetQ,
    fromCam:camera.position.clone(),toCam
  };
  controls.enabled=false;
  controls.autoRotate=false;
}
function focusCountryFeature(feature){if(!feature)return;const p=countryFocusPoint(feature);focusGlobe(p.lat,p.lon,p.distance)}
function focusContinent(continent){if(!continent||continent==='all')return;const p=CONTINENT_FOCUS[continent]||fallbackContinentFocus(continent);focusGlobe(p.lat,p.lon,p.distance)}

const btnCountries=document.getElementById('btnCountries'),btnContinents=document.getElementById('btnContinents'),modeBadge=document.getElementById('modeBadge');
function refreshBadge(){const region=selectedCountry!=='all'?selectedCountry:selectedContinent!=='all'?selectedContinent:'World';modeBadge.innerHTML=`Mode: <b>${currentMode==='countries'?'Countries':'Continents'}</b> · <b>${maxSignals}</b> signals · <b>${region}</b>`}
function updateFilterUI(){const n=(selectedContinent!=='all'?1:0)+(selectedCountry!=='all'?1:0)+(maxSignals!==32?1:0)+(showCountryNames?1:0)+(!autoRotateEnabled?1:0);filterBadge.textContent=String(n);filterBadge.classList.toggle('visible',n>0);filterToggle.classList.toggle('active',n>0)}
function setFilterOpen(open){filterPanel.classList.toggle('open',open);filterToggle.classList.toggle('open',open);filterToggle.setAttribute('aria-expanded',String(open))}
filterToggle.setAttribute('aria-expanded','false');filterToggle.onclick=e=>{e.stopPropagation();setFilterOpen(!filterPanel.classList.contains('open'))};filterPanel.onclick=e=>e.stopPropagation();onWindow('pointerdown',e=>{if(!filterShell.contains(e.target))setFilterOpen(false)});
function setMode(mode){currentMode=mode;const c=mode==='countries';countryBorders.visible=c;countryGlow.visible=c;coastBorders.visible=true;coastGlow.visible=true;btnCountries.classList.toggle('active',c);btnContinents.classList.toggle('active',!c);refreshBadge()}
btnCountries.onclick=()=>setMode('countries');btnContinents.onclick=()=>setMode('continents');
function recolorLand(theme){const arr=landGeo.attributes.color.array;for(let i=0;i<arr.length;i+=3){const lum=.70+Math.random()*.30;arr[i]=theme.land[0]*lum;arr[i+1]=theme.land[1]*lum;arr[i+2]=theme.land[2]*lum}landGeo.attributes.color.needsUpdate=true}
function setTheme(name){currentTheme=name;document.body.dataset.theme=name;const t=THEMES[name];scene.fog.color.setHex(t.fog);ringMat.color.setHex(t.ring);starsMat.color.setHex(t.star);shellMat.color.setHex(t.shell);atmosphere.forEach(x=>x.m.material.color.setHex(t[x.key]));countryBorders.material.color.setHex(t.border);countryGlow.material.color.setHex(t.glow);coastBorders.material.color.setHex(t.border);coastGlow.material.color.setHex(t.glow);recolorLand(t);for(const v of threatVisuals){const c=t.risk[v.severity];v.line.material.color.setHex(c);v.beamGlow.material.color.setHex(c);v.endDot.material.color.setHex(c);v.baseDot.material.color.setHex(c)}document.querySelectorAll('.theme-btn').forEach(b=>b.classList.toggle('active',b.dataset.theme===name));if(selectedFeature)renderSelection(selectedFeature);else if(selectedContinent!=='all')renderContinentSelection(selectedContinent)}
document.querySelectorAll('.theme-btn').forEach(b=>b.onclick=()=>setTheme(b.dataset.theme));


continentFilter.onchange=()=>{selectedContinent=continentFilter.value;selectedCountry='all';populateCountries();applyThreatFilters();if(selectedContinent!=='all'){openRegionFeed(selectedContinent);setFilterOpen(false)}else{renderContinentSelection('all');if(detailOpen)closeDetail()}};
countryFilter.onchange=()=>{selectedCountry=countryFilter.value;applyThreatFilters();if(selectedCountry!=='all'){const f=countryByName.get(selectedCountry);if(f){openCountryFeature(f);setFilterOpen(false)}}else if(selectedContinent!=='all'){openRegionFeed(selectedContinent);setFilterOpen(false)}else if(detailOpen)closeDetail()};
signalLimit.onchange=()=>{maxSignals=Number(signalLimit.value);applyThreatFilters()};
countryNamesToggle.onchange=()=>{showCountryNames=countryNamesToggle.checked;updateFilterUI();refreshBadge()};
autoRotateToggle.onchange=()=>{autoRotateEnabled=autoRotateToggle.checked;controls.autoRotate=autoRotateEnabled&&!detailOpen;updateFilterUI();refreshBadge()};

function resizeRenderer(){const rect=stage.getBoundingClientRect();const w=Math.max(1,Math.round(rect.width));const h=Math.max(1,Math.round(rect.height));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
function ensureDetail(){if(!detailOpen){detailOpen=true;document.body.classList.add('detail-open');newsPanel.setAttribute('aria-hidden','false');group.position.set(0,0,0);resizeRenderer()}controls.autoRotate=false}
function aggregateForFeature(feature){const items=threatData.filter(d=>d.feature===feature);if(!items.length)return{activity:0,severity:'low',count:0};const avg=items.reduce((s,d)=>s+activityFromPower(d.power),0)/items.length,max=Math.max(...items.map(d=>activityFromPower(d.power))),activity=Math.round(avg*.45+max*.55);return{activity,severity:activity>=82?'critical':activity>=66?'high':activity>=45?'medium':'low',count:items.length}}
function setFlagChip(feature){const iso=featureISO2(feature);flagChip.innerHTML='';if(!iso){flagChip.textContent='🌐';return}const img=document.createElement('img');img.src=`${FLAG_BASE}${iso}.svg`;img.alt=`${featureName(feature)} flag`;img.referrerPolicy='no-referrer';img.onerror=()=>{flagChip.textContent='🌐'};flagChip.appendChild(img)}
async function openCountryFeature(feature,sourceData=null){ensureDetail();focusCountryFeature(feature);await renderSelection(feature);if (!isActive()) return;const agg=aggregateForFeature(feature),country=featureName(feature);countryTitle.textContent=country;countrySub.textContent=sourceData?.city?`${sourceData.city} · selected threat signal`:`${featureContinent(feature)} · country overview`;newsKicker.textContent='Country threat drill-down';feedTitle.textContent=`${country} cyber news`;detailActivity.textContent=`${agg.activity}/100`;detailSeverity.textContent=agg.severity.toUpperCase();detailSeverity.style.color=`#${THEMES[currentTheme].risk[agg.severity].toString(16).padStart(6,'0')}`;detailSignals.textContent=String(threatVisuals.filter(v=>v.d.feature===feature&&v.endDot.visible).length);setFlagChip(feature);loadNews(country)}
function openRegionFeed(continent){ensureDetail();focusContinent(continent);selectedFeature=null;renderContinentSelection(continent);countryTitle.textContent=continent;countrySub.textContent='Filtered regional cyber activity · regional exposure enabled';flagChip.textContent='🌍';newsKicker.textContent='Continent filter';feedTitle.textContent=`${continent} cyber news`;const vals=threatData.filter(d=>d.continent===continent),activity=vals.length?Math.round(vals.reduce((s,d)=>s+activityFromPower(d.power),0)/vals.length):0,severity=activity>=82?'critical':activity>=66?'high':activity>=45?'medium':'low';detailActivity.textContent=`${activity}/100`;detailSeverity.textContent=severity.toUpperCase();detailSeverity.style.color=`#${THEMES[currentTheme].risk[severity].toString(16).padStart(6,'0')}`;detailSignals.textContent=String(threatVisuals.filter(v=>v.d.continent===continent&&v.endDot.visible).length);loadNews(continent)}
function closeDetail(){if(!detailOpen)return;detailOpen=false;document.body.classList.remove('detail-open');newsPanel.setAttribute('aria-hidden','true');newsRequestId++;selectedFeature=null;if(selectedContinent!=='all'&&selectedCountry==='all')renderContinentSelection(selectedContinent);else renderSelection(null);group.position.set(0,0,0);resizeRenderer();controls.autoRotate=autoRotateEnabled}
document.getElementById('closeNews').onclick=closeDetail;onWindow('keydown',e=>{if(e.key==='Escape'){if(filterPanel.classList.contains('open'))setFilterOpen(false);else closeDetail()}});

const NEWS_ALIASES={'United States of America':'United States','Russian Federation':'Russia','Republic of Korea':'South Korea'};
function safeDate(v){if(!v)return'';const s=String(v);if(/^\d{14}$/.test(s)){const d=new Date(`${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}T${s.slice(8,10)}:${s.slice(10,12)}:${s.slice(12,14)}Z`);return d.toLocaleDateString(undefined,{month:'short',day:'numeric'})}const d=new Date(v);return isNaN(d)?'':d.toLocaleDateString(undefined,{month:'short',day:'numeric'})}
function renderNewsArticles(articles,name){newsList.innerHTML='';if(!articles?.length){showNewsFallback(name);return}for(const a of articles.slice(0,10)){const card=document.createElement('a');card.className='feed-item';card.href=a.url||'#';card.target='_blank';card.rel='noopener noreferrer';const rail=document.createElement('div');rail.className='feed-rail';rail.innerHTML='<span class="feed-dot"></span><span class="feed-line"></span>';const body=document.createElement('div'),head=document.createElement('div');head.className='feed-head';const title=document.createElement('div');title.className='feed-title';title.textContent=a.title||'Cybersecurity update';const arrow=document.createElement('div');arrow.className='feed-arrow';arrow.textContent='↗';head.append(title,arrow);let domain=a.domain||'';if(!domain&&a.url)try{domain=new URL(a.url).hostname.replace(/^www\./,'')}catch{}const meta=document.createElement('div');meta.className='feed-meta';meta.innerHTML=`<span class="feed-domain">${domain||'News source'}</span><span>${safeDate(a.seendate)||'recent'}</span>${a.sourcecountry?`<span>${a.sourcecountry}</span>`:''}`;const snippet=document.createElement('div');snippet.className='feed-snippet';snippet.textContent=`Cyber-security coverage related to ${name}. Open the source to read the full report.`;body.append(head,meta,snippet);card.append(rail,body);newsList.appendChild(card)}}
function showNewsFallback(name){newsList.innerHTML='';const box=document.createElement('div');box.className='news-empty';box.innerHTML=`Live feed is temporarily unavailable. Current searches for <b>${name}</b>:`;const links=document.createElement('div');links.className='fallback-links';for(const [label,q] of[['Cyber attacks',`${name} cyber attack`],['Ransomware',`${name} ransomware`],['Data breaches',`${name} data breach`]]){const a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer';a.href=`https://news.google.com/search?q=${encodeURIComponent(q)}`;a.textContent=`${label} ↗`;links.appendChild(a)}box.appendChild(links);newsList.appendChild(box)}
function loadNews(name){const req=++newsRequestId;newsList.innerHTML='<div class="news-loading">Connecting to live cyber-news feed…</div>';const qName=NEWS_ALIASES[name]||name,q=`"${qName}" (cybersecurity OR cyberattack OR ransomware OR hacking OR "data breach")`,cb=`__gdelt_${Date.now()}_${Math.floor(Math.random()*1e6)}`,script=document.createElement('script');const cleanup=()=>{clearTimeout(timer);try{delete window[cb]}catch{}script.remove();cleanupNews.delete(cleanup)};cleanupNews.add(cleanup);const timer=setTimeout(()=>{if(req!==newsRequestId)return;cleanup();showNewsFallback(qName)},9500);window[cb]=(data)=>{clearTimeout(timer);cleanup();if(!isActive()||req!==newsRequestId)return;renderNewsArticles(data?.articles||[],qName)};script.onerror=()=>{clearTimeout(timer);cleanup();if(isActive()&&req===newsRequestId)showNewsFallback(qName)};script.src=`https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=artlist&maxrecords=10&timespan=1month&sort=datedesc&format=jsonp&callback=${encodeURIComponent(cb)}`;document.head.appendChild(script)}

const raycaster=new THREE.Raycaster(),mouse=new THREE.Vector2();
function pointerToRay(e){const rect=renderer.domElement.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)return false;mouse.x=((e.clientX-rect.left)/rect.width)*2-1;mouse.y=-((e.clientY-rect.top)/rect.height)*2+1;raycaster.setFromCamera(mouse,camera);return true}
onWindow('mousemove',e=>{if(!pointerToRay(e)){tooltip.style.display='none';return}const hits=raycaster.intersectObjects(hitTargets.filter(x=>x.visible),false);if(hits.length){const d=hits[0].object.userData,act=activityFromPower(d.power),sev=severityFromPower(d.power),c=THEMES[currentTheme].risk[sev];tooltip.innerHTML=`<strong>${d.city||d.country}</strong>Activity: ${act}/100<div class="risk" style="color:#${c.toString(16).padStart(6,'0')}">${sev.toUpperCase()}</div><div style="margin-top:5px;opacity:.7">Click to open country feed</div>`;tooltip.style.left=e.clientX+'px';tooltip.style.top=e.clientY+'px';tooltip.style.display='block'}else tooltip.style.display='none'});
renderer.domElement.addEventListener('click',e=>{if(!pointerToRay(e))return;const hits=raycaster.intersectObjects(hitTargets.filter(x=>x.visible),false);if(hits.length){const d=hits[0].object.userData;if(d.feature)openCountryFeature(d.feature,d)}});

const light1=new THREE.PointLight(THEMES.default.glow,2.6,12);light1.position.set(4,4,5);scene.add(light1);const light2=new THREE.PointLight(0x0e90b0,1.8,10);light2.position.set(-5,-4,4);scene.add(light2);
function animate(){if (!isActive()) return;frame=requestAnimationFrame(animate);const now=performance.now(),t=now/1000;if(focusAnim){const raw=Math.min(1,(now-focusAnim.start)/focusAnim.duration),k=easeFocus(raw);group.quaternion.slerpQuaternions(focusAnim.fromQ,focusAnim.toQ,k);camera.position.lerpVectors(focusAnim.fromCam,focusAnim.toCam,k);camera.lookAt(controls.target);controls.autoRotate=false;if(raw>=1){focusAnim=null;controls.enabled=true;controls.autoRotate=autoRotateEnabled&&!detailOpen}}else controls.autoRotate=autoRotateEnabled&&!detailOpen;controls.update();for(const v of threatVisuals)if(v.endDot.visible){const pulse=1+Math.sin(t*2.1+v.phase)*.16;v.endDot.scale.setScalar(pulse);v.beamGlow.material.opacity=(v.severity==='critical'?.14:.075)+(Math.sin(t*2.45+v.phase)+1)*.018}updateLabels();renderer.render(scene,camera)}
onWindow('resize',resizeRenderer);
const stageResizeObserver=new ResizeObserver(()=>{if(isActive())resizeRenderer()});stageResizeObserver.observe(stage);observer=stageResizeObserver;
// Always start from a clean v5-like overview. Browsers may restore <select> state on refresh.
selectedContinent='all';selectedCountry='all';maxSignals=32;showCountryNames=false;autoRotateEnabled=true;continentFilter.value='all';populateCountries();countryFilter.value='all';signalLimit.value='32';countryNamesToggle.checked=false;autoRotateToggle.checked=true;group.position.set(0,0,0);
resizeRenderer();setMode('countries');setTheme('default');applyThreatFilters();updateFilterUI();controls.autoRotate=true;loading.classList.add('hidden');setTimeout(()=>{if(isActive())loading.remove()},450);window.__ctiGlobeReady=true;animate();

  }
  boot().catch((error) => {
    if (!isActive()) return;
    console.error('CTI globe could not initialize:', error);
    const label = root.querySelector('#loading .loader');
    if (label) label.textContent = 'Map initialization failed: ' + (error?.message || String(error));
    onError?.('Unable to start 3D map: ' + (error?.message || String(error)));
    destroy();
  });
  return destroy;
}

window.__ctiMountGlobe = mountGlobe;
