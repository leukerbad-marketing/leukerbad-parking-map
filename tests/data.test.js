import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinates, joinParking, coordinateGroups, matches, tariffText, clearance, safeDirections, readTable } from '../data.js';
test('missing/invalid coordinates do not map to zero, valid strings work',()=>{
 for(const value of [null,undefined,'',false,'oops',100])assert.equal(coordinates({latitude:value,longitude:7.62}),null);
 assert.deepEqual(coordinates({latitude:'46.37',longitude:'7.62'}),[46.37,7.62]);
});
test('child joins preserve places and avoid Cartesian duplication',()=>{
 const places=joinParking([{place_id:1},{place_id:2}],[{place_id:1},{place_id:1}],[{place_id:1},{place_id:1}],[]);
 assert.equal(places.length,2);assert.equal(places[0].areas.length,2);assert.equal(places[0].prices.length,2);assert.equal(places[1].areas.length,0);
});
test('same-coordinate garage and surface lot remain separately accessible',()=>{
 const p=[{place_id:12,latitude:46.36,longitude:7.62},{place_id:13,latitude:46.36,longitude:7.62}];
 const groups=coordinateGroups(p);assert.equal(groups.length,1);assert.equal(groups[0].places.length,2);
});
test('EV filter requires confirmed true, covered filter requires an indoor area; aliases searchable',()=>{
 const p={name:'Parkhaus Flaschen',alternative_names:['Rinderhütte'],areas:[{ev_charging:null,parking_type:'indoor'}]};
 assert.equal(matches(p,'rinderhütte','all'),true);assert.equal(matches(p,'','ev'),false);assert.equal(matches(p,'','indoor'),true);
 p.areas[0].ev_charging=true;assert.equal(matches(p,'','ev'),true);
});
test('prices preserve duration, unknown seasons elsewhere, null vs zero and overall free-summer label',()=>{
 assert.match(tariffText({price_chf:7,duration_value:24,duration_unit:'hour'}),/CHF 7.00 \/ 24 Stunden/);
 assert.equal(tariffText({price_chf:null}),'Preis nicht erfasst');
 assert.match(tariffText({price_chf:0,duration_value:1,duration_unit:'hour',tariff_label:'Free summer parking'}),/Kostenloses Parkieren im Sommer/);
 assert.doesNotMatch(tariffText({price_chf:0,tariff_label:'Free summer parking'}),/Stunde/);
});
test('clearance distinguishes unverified from no posted height limit',()=>{
 assert.match(clearance({height_limit_status:'posted_limit',height_limit_m:1.9}),/1.90 m/);
 assert.match(clearance({height_limit_status:'no_posted_limit'}),/ausgeschilderte/);
 assert.match(clearance({height_limit_status:'unknown'}),/nicht bestätigt/);
 assert.match(clearance({height_limit_status:'posted_limit',height_limit_m:null}),/nicht bestätigt/);
});
test('unsafe database URLs are rejected; coordinate fallback used',()=>{
 assert.equal(safeDirections({google_maps_url:'javascript:alert(1)'}),null);
 assert.match(safeDirections({google_maps_url:'javascript:alert(1)',latitude:46,longitude:7}),/^https:\/\/www.google.com/);
});
test('read errors are not silently treated as empty tables',async()=>{
 const config={supabaseUrl:'https://example.com',publishableKey:'public',timeoutMs:1000};
 await assert.rejects(readTable('parking_prices',config,async()=>({ok:false,status:403})),/403/);
 assert.deepEqual(await readTable('parking_prices',config,async()=>({ok:true,json:async()=>[]})),[]);
});
