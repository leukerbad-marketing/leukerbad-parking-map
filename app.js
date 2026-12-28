import { config } from './config.js';
import { readTable, joinParking, coordinates, coordinateGroups, matches, safeDirections, tariffText, conditionsText, clearance, seasons, paymentLabels } from './data.js';
const $ = selector => document.querySelector(selector);
const list = $('#list'), feedback = $('#feedback');
let places = [], failures = new Set(), markers = new Map(), map, layers;
let filter = 'all', query = '', busy = false, lastAttempt = 0, selected = null;
let loaded = false, coreFailure = false;
const dateLabel = new Intl.DateTimeFormat('de-CH', { day:'2-digit', month:'2-digit', year:'numeric', timeZone:config.timeZone });
const timeLabel = new Intl.DateTimeFormat('de-CH', { hour:'2-digit', minute:'2-digit', timeZone:config.timeZone });
function el(tag, className, text) { const n=document.createElement(tag); n.className=className; if(text!==undefined)n.textContent=text; return n; }
function p(parent,text) { parent.append(el('p','',text)); }
function typeText(place) {
  const kinds = [...new Set(place.areas.map(a=>a.parking_type))];
  const words = kinds.map(k=>({indoor:'Überdacht',outdoor:'Im Freien'}[k]||'Art nicht erfasst'));
  if(place.areas.some(a=>a.ev_charging===true)) words.push('Ladestation');
  return words.join(' · ') || 'Details nicht erfasst';
}
const capacities = { 'around 10':'ca. 10 Plätze', 'around 12':'ca. 12 Plätze', 'around 15':'ca. 15 Plätze', 'around 20':'ca. 20 Plätze', 'around 30':'ca. 30 Plätze', many:'Viele Plätze', 'many; rarely fills up':'Viele Plätze; erfahrungsgemäss selten voll', 'many; fills up during high season in winter':'Viele Plätze; in der Winter-Hochsaison oft voll' };
function section(parent,title) { const node=el('section','popup-section'); node.append(el('h3','',title)); parent.append(node); return node; }
function details(parent,title) { const n=el('details',''); n.append(el('summary','',title)); parent.append(n); return n; }
function placeDetails(place) {
  const box=el('article','popup-place'); box.id=`place-${place.place_id}`;
  box.append(el('h2','popup-title',place.name||'Parkplatz'));
  if(place.capacity_spaces_total!=null) p(box,`Anzahl Plätze: ${place.capacity_spaces_total}`);
  if(place.max_duration_status==='no_maximum') p(box,'Keine maximale Parkdauer');
  else if(place.max_duration_status==='limited' && place.max_duration_h!=null) p(box,`Maximale Parkdauer: ${place.max_duration_h} Stunden`);
  else p(box,'Maximale Parkdauer nicht bestätigt');
  const areas=section(box,'Zufahrt & Ausstattung');
  if(failures.has('parking_areas')) p(areas,'Angaben momentan nicht erreichbar.');
  else if(!place.areas.length) p(areas,'Keine Angaben erfasst.');
  for(const area of place.areas) {
    const n=el('div','area');
    n.append(el('strong','',`${{indoor:'Überdacht',outdoor:'Im Freien'}[area.parking_type]||'Parkbereich'}${area.area_name?` · ${area.area_name}`:''}`));
    p(n,clearance(area));
    p(n,area.ev_charging===true?'Ladestation vorhanden':area.ev_charging===false?'Keine Ladestation':'Ladestation nicht bestätigt');
    if(area.coach_suitable===true) p(n,'Für Reisebusse geeignet');
    if(area.coach_suitable===false) p(n,'Nicht für Reisebusse geeignet');
    if(area.capacity) p(n,capacities[area.capacity]||area.capacity);
    areas.append(n);
  }
  const tariffs=details(box,'Tarife');
  if(failures.has('parking_prices')) p(tariffs,'Tarife momentan nicht erreichbar.');
  else if(!place.prices.length) p(tariffs,'Keine Tarife erfasst.');
  else {
    const ul=el('ul','detail-list');
    for(const row of [...place.prices].sort((a,b)=>String(a.season).localeCompare(String(b.season))||({hour:1,day:2,week:3,month:4,year:5}[a.duration_unit]||9)-({hour:1,day:2,week:3,month:4,year:5}[b.duration_unit]||9)||Number(a.duration_value)-Number(b.duration_value))) {
      const li=el('li','',tariffText(row));
      li.append(el('small','',seasons[row.season]||'Saison nicht bestätigt'));
      if(row.tariff_conditions) li.append(el('small','',conditionsText(row.tariff_conditions)));
      ul.append(li);
    }
    tariffs.append(ul);
    p(tariffs,'Saisonangaben beachten. Es werden die erfassten Tarife angezeigt.');
  }
  const payments=details(box,'Bezahlung');
  if(failures.has('parking_payment_types')) p(payments,'Zahlungsangaben momentan nicht erreichbar.');
  else {
    const accepted=place.payments.filter(r=>r.accepted===true), rejected=place.payments.filter(r=>r.accepted===false);
    p(payments,accepted.length?`Bestätigte Möglichkeiten: ${accepted.map(r=>paymentLabels[r.payment_type]||r.payment_type).join(', ')}`:'Keine Zahlungsmöglichkeiten bestätigt.');
    if(rejected.length) p(payments,`Nicht akzeptiert: ${rejected.map(r=>paymentLabels[r.payment_type]||r.payment_type).join(', ')}`);
    for(const row of place.payments) if(row.payment_details) p(payments,`${paymentLabels[row.payment_type]||row.payment_type}: ${row.payment_details}`);
  }
  const href=safeDirections(place);
  if(href) { const a=el('a','directions','Route in Google Maps öffnen ↗'); a.href=href;a.target='_blank';a.rel='noopener noreferrer';box.append(a); }
  const dates=[place,...place.areas,...place.prices,...place.payments].map(r=>Date.parse(r.updated_at)).filter(Number.isFinite);
  if(dates.length) box.append(el('p','source-date',`Zuletzt bearbeitet: ${dateLabel.format(new Date(Math.max(...dates)))}`));
  return box;
}
function popupContent(group) {
  const box=el('div','popup-group');
  if(group.places.length>1) p(box,`${group.places.length} Parkplätze an dieser Position`);
  for(const place of group.places) box.append(placeDetails(place));
  return box;
}
function fit() {
  if(!map) return;
  const points=places.filter(p=>matches(p,query,filter)).map(coordinates).filter(Boolean);
  if(points.length) map.fitBounds(points,{padding:[48,48],maxZoom:16,animate:false});
}
function select(place) {
  selected=place.place_id;
  const marker=markers.get(place.place_id);
  if(marker) {
    const open=()=>{
      marker.openPopup();
      // Leaflet popup content scrolls independently; keep both shared-coordinate places accessible.
      const target=document.getElementById(`place-${place.place_id}`);
      if(target) { const scroller=target.closest('.leaflet-popup-scrolled'); if(scroller) scroller.scrollTop=target.offsetTop-8; }
    };
    map.setView(marker.getLatLng(),Math.max(map.getZoom(),16),{animate:false});
    if(layers.zoomToShowLayer) layers.zoomToShowLayer(marker,open); else open();
  } else {
    const panel=el('div','list-details'); panel.append(placeDetails(place));
    const old=list.querySelector('.list-details'); if(old)old.remove();list.append(panel);
  }
  for(const button of list.querySelectorAll('.list-card')) button.setAttribute('aria-pressed',String(Number(button.dataset.id)===selected));
}
function render(zoom=false) {
  const visible=places.filter(p=>matches(p,query,filter));
  list.replaceChildren();
  for(const place of visible) {
    const button=el('button','list-card');button.type='button';button.dataset.id=place.place_id;button.setAttribute('aria-pressed',String(place.place_id===selected));
    button.append(el('span','list-number',String(places.indexOf(place)+1)));
    const copy=el('span','list-copy');copy.append(el('span','list-name',place.name||'Parkplatz'),el('span','list-type',typeText(place)));button.append(copy);
    button.addEventListener('click',()=>select(place));list.append(button);
  }
  if(!visible.length)list.append(el('p','list-empty',loaded?'Keine passenden Parkplätze gefunden.':'Noch keine Daten geladen.'));
  if(layers) {
    layers.clearLayers();markers.clear();
    for(const group of coordinateGroups(visible)) {
      const multiple=group.places.length>1;
      const icon=L.divIcon({className:'pin-shell',html:`<div class="pin${multiple?' pin-group':''}"><span>${multiple?`P${group.places.length}`:places.indexOf(group.places[0])+1}</span></div>`,iconSize:[34,39],iconAnchor:[17,38],popupAnchor:[0,-35]});
      const marker=L.marker(group.point,{icon,title:group.places.map(p=>p.name).join(' / '),alt:group.places.map(p=>p.name).join(' / '),keyboard:true,parkingCount:group.places.length}).bindPopup(popupContent(group),{maxWidth:310,maxHeight:Math.min(300,Math.max(130,$('#map').clientHeight-85))}).addTo(layers);
      marker.on('click',()=>{selected=group.places[0].place_id;for(const button of list.querySelectorAll('.list-card'))button.setAttribute('aria-pressed',String(group.places.some(p=>p.place_id===Number(button.dataset.id))));});
      for(const p of group.places)markers.set(p.place_id,marker);
    }
    if(zoom)fit();
  }
  const unlocated=visible.filter(p=>!coordinates(p)).length;
  if(loaded) feedback.textContent=`${visible.length} von ${places.length} Parkplätzen${failures.size?' · Einzelne Detailangaben sind momentan nicht erreichbar.':''}${unlocated?` · ${unlocated} ohne Kartenposition`:''}${coreFailure?' · Aktualisierung fehlgeschlagen; zuvor geladene Angaben.':''}`;
}
function initMap() {
  if(!window.L) { $('#map-notice').hidden=false;$('#map-notice').textContent='Kartenansicht nicht verfügbar. Alle Informationen findest du in der Liste.';return; }
  map=L.map('map',{scrollWheelZoom:false}).setView([46.377,7.626],14);
  const tileLayer=L.tileLayer(config.tileUrl,{maxZoom:19,attribution:config.tileAttribution}).addTo(map);
  tileLayer.on('tileerror',()=>{$('#map-notice').hidden=false;$('#map-notice').textContent='Kartenhintergrund momentan nicht erreichbar. Die Parkplätze bleiben in der Liste verfügbar.';});
  tileLayer.on('tileload',()=>{$('#map-notice').hidden=true;});
  layers=L.markerClusterGroup({
    maxClusterRadius:42,showCoverageOnHover:false,animate:false,
    iconCreateFunction:cluster=>{
      const count=cluster.getAllChildMarkers().reduce((sum,m)=>sum+(m.options.parkingCount||1),0);
      return L.divIcon({className:'cluster-shell',html:`<span aria-label="${count} Parkplätze">${count}</span>`,iconSize:[38,38]});
    },
  }).addTo(map);
  new ResizeObserver(()=>map.invalidateSize({pan:false})).observe($('#map'));
}
async function load() {
  if(busy)return;
  busy=true;lastAttempt=Date.now();list.setAttribute('aria-busy','true');$('#retry').disabled=true;
  if(!loaded)feedback.textContent='Parkplätze werden geladen …';
  const tables=['parking_information','parking_areas','parking_prices','parking_payment_types'];
  try {
    const results=await Promise.allSettled(tables.map(t=>readTable(t,config)));
    if(results[0].status!=='fulfilled')throw results[0].reason;
    failures=new Set(tables.filter((t,i)=>results[i].status!=='fulfilled'));
    const data=results.map(r=>r.status==='fulfilled'?r.value:[]);
    places=joinParking(...data);loaded=true;coreFailure=false;selected=null;
    render(true);$('#loaded').textContent=`Geladen: ${timeLabel.format(new Date())} Uhr`;
  } catch(error) {
    console.warn('Parking data could not be loaded:',error.message);coreFailure=true;
    if(!loaded) { list.replaceChildren(el('p','list-empty','Die Parkplatzdaten sind momentan nicht erreichbar. Bitte erneut versuchen.')); }
    feedback.textContent=loaded?'Aktualisierung fehlgeschlagen. Es werden zuvor geladene Angaben angezeigt.':'Parkplatzdaten momentan nicht erreichbar.';
  } finally {busy=false;list.setAttribute('aria-busy','false');$('#retry').disabled=false;}
}
$('#search').addEventListener('input',e=>{query=e.target.value;render(true);});
for(const button of document.querySelectorAll('[data-filter]')) button.addEventListener('click',()=>{filter=button.dataset.filter;for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b===button));render(true);});
$('#extent').addEventListener('click',fit);$('#retry').addEventListener('click',load);
window.addEventListener('online',()=>load());
document.addEventListener('visibilitychange',()=>{if(!document.hidden && Date.now()-lastAttempt>=config.refreshMs)void load();});
setInterval(()=>{if(!document.hidden && Date.now()-lastAttempt>=config.refreshMs)void load();},60000);
initMap();void load();
