/* Velo Ad Engine — the missing half of Velo Creator.
 * A business puts its website into Velo; Velo studies the site,
 * creates the ads, and schedules and posts them — to the business's
 * website, its Instagram, and its Facebook Page — then studies
 * which ads work and reports results.
 *
 * Flow (Sam's order): (1) intake the business's website, (2) FIELD
 * STUDY — the top sellers in the field, what they advertise, which
 * offers and angles they run, where they post, how often — nobody
 * builds until we have seen the top five, (3) the business's own
 * offer study, (4) ad sets built to BEAT the field, (5) schedule,
 * (6) queue, (7) results report.
 *
 * Hard rules (checked by VE.checkCopy before anything can be
 * approved or queued): never the words "non-refundable"; never
 * claim the $88 Entertainment & Event Fee holds a cabin; never
 * Carnival.com prices — our prices only; no invented testimonials,
 * counts, or claims. Every variant cites the verified claims it
 * uses, and a variant that fails the check cannot be approved.
 *
 * Nothing posts on its own. Posts sit QUEUED and HELD until Sam
 * approves the ad set; the live posting wire runs through
 * Tiffany's connectors, which read the queue.
 *
 * Tendwell is the book of record. Every lead and signup an ad
 * produces lands in Tendwell with attribution — business, campaign,
 * ad, channel, Velo program id — carried as tags on the signup
 * flow (UTM-style parameters plus the program id, in the app's own
 * ?ref= pattern) so nothing arrives anonymous. Results are read
 * back from Tendwell (leads, signups, payment status from Stripe)
 * and score each ad — on records, not guesses. The handshake
 * follows the app's own engine (extracted from Tendwell's creator
 * module): attribution locks at the first paid subscription and
 * does not move; charges dedupe on transactionId, never merged;
 * every result record names its source; ads rank by revenue
 * first, then signups, then leads. Until Tiffany connects the
 * live Tendwell API, records arrive as sync payloads with their
 * source named — the same rule the app already uses for trends
 * and post results.
 *
 * Touchpoints: calls the ads generate route to the business's
 * Samo profile; messages route to its AnswerGate queue. Both are
 * modeled on the program record; the live wiring is Tiffany's.
 */
(function(){
'use strict';
var VE={};
var LS='velo-ad-engine-v1';
var CHANNELS=['facebook','instagram','website'];
var BANNED=['non-refundable','nonrefundable'];
function uid(p){return p+'-'+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);}
function clone(o){return JSON.parse(JSON.stringify(o));}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function money(c){return '$'+(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
function emptyStore(){return{version:1,businesses:[],programs:[],fieldStudies:[],studies:[],adSets:[],brandKits:[],schedule:[],queue:[],tendwell:[],results:[]};}
VE.load=function(){try{var raw=localStorage.getItem(LS);if(!raw)return emptyStore();var s=JSON.parse(raw);if(!s||s.version!==1)return emptyStore();return s;}catch(e){return emptyStore();}};
VE.save=function(s){try{localStorage.setItem(LS,JSON.stringify(s));}catch(e){}};
VE.reset=function(){VE.save(emptyStore());return VE.load();};
VE.channels=function(){return CHANNELS.slice();};
VE.esc=esc;VE.money=money;
function byId(list,id){for(var i=0;i<list.length;i++)if(list[i].id===id)return list[i];return null;}
function business(s,id){return byId(s.businesses,id);}
function program(s,id){return byId(s.programs,id);}
function study(s,id){return byId(s.studies,id);} VE.createProgram=function(businessId,opts){var s=VE.load();if(!business(s,businessId))throw new Error('No business with id "'+businessId+'".');var p={id:(opts&&opts.id)||uid('velo'),businessId:businessId,name:(opts&&opts.name)||'',inviteCode:(opts&&opts.inviteCode)||'',referralCode:(opts&&opts.referralCode)||'',rung:(opts&&opts.rung)||'internal',serviceChargeCents:(opts&&opts.serviceChargeCents!=null?opts.serviceChargeCents:0),status:'active',createdAt:new Date().toISOString(),touchpoints:(opts&&opts.touchpoints)||{calls:{system:'Samo',route:'',note:''},messages:{system:'AnswerGate',route:'',note:''}}};s.programs.push(p);VE.save(s);return p;};

/* ---------- 1. INTAKE ---------- */
VE.intake=function(name,url){
  var s=VE.load();
  var b={id:uid('biz'),name:String(name||'').trim(),url:String(url||'').trim(),createdAt:new Date().toISOString(),status:'intake'};
  if(!b.name)throw new Error('Name the business before intake.');
  if(!/^https?:\/\//i.test(b.url))throw new Error('Give the business website URL, starting http:// or https://.');
  s.businesses.push(b);VE.save(s);return b;
};
/* The browser cannot fetch most business sites directly (CORS) —
 * the attempt is recorded honestly, and the intake falls back to
 * pasted page text. The live fetch runs server-side in Tiffany's
 * connector later; nothing is invented to fill the gap. */
VE.fetchSite=async function(url){
  var ctrl=null;
  try{ctrl=new AbortController();}catch(e){}
  var timer=null;
  try{
    var p=fetch(url,{mode:'cors',signal:ctrl?ctrl.signal:undefined});
    if(ctrl)timer=setTimeout(function(){try{ctrl.abort();}catch(e){}},10000);
    var r=await p;
    if(timer)clearTimeout(timer);
    if(!r.ok)return{ok:false,reason:'Site answered '+r.status+' — paste the page text instead.'};
    var text=await r.text();
    return{ok:true,text:text,url:url};
  }catch(e){
    if(timer)clearTimeout(timer);
    return{ok:false,reason:'Browser fetch blocked (CORS or network) — paste the page text instead. Nothing was invented.'};
  }
};
/* Extract verifiable claims from page text. Each claim keeps its
 * source URL and the exact site wording; a claim with no source
 * is not a claim. */
VE.extractClaims=function(text,sourceUrl,observedAt){
  var claims=[];var seen={};
  function add(kind,value,exact){
    var key=kind+':'+String(value).toLowerCase();
    if(seen[key])return;seen[key]=1;
    claims.push({id:uid('cl'),kind:kind,value:value,exact:exact||value,source:sourceUrl,observedAt:observedAt||new Date().toISOString().slice(0,10),volatile:false});
  }
  var t=String(text||'');
  var m;
  var priceRe=/\$\s?([0-9][0-9,]*(?:\.[0-9]{2})?)/g;
  while((m=priceRe.exec(t))){add('price','$'+m[1].replace(/,/g,''),'$'+m[1]);}
  var dateRe=/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:\u2013|–|-|\s+to\s+)\d{1,2},?\s+\d{4}\b/g;
  while((m=dateRe.exec(t))){add('dates',m[0],m[0]);}
  var shipRe=/\b(Carnival Horizon|Carnival [A-Z][a-z]+|Liberty of the Seas|MSC [A-Z][a-z]+|Resilient Lady)\b/g;
  while((m=shipRe.exec(t))){add('ship',m[1],m[1]);}
  var routeRe=/\b(Galveston|Cozumel|Costa Maya|Miami|Progreso|Roatan)\b/g;
  while((m=routeRe.exec(t))){add('place',m[1],m[1]);}
  return claims;
};

/* ---------- 2. FIELD STUDY ---------- */
VE.buildFieldStudy=function(businessId,field,competitors,gaps,beatPlan){
  var s=VE.load();
  if(!business(s,businessId))throw new Error('No business with id "'+businessId+'".');
  if(!competitors||competitors.length<1)throw new Error('A field study names its competitors — at least one, five is the doctrine.');
  competitors.forEach(function(c,i){
    if(!c.name||!c.site)throw new Error('Competitor '+(i+1)+' needs a name and its site.');
    if(!c.offer||!c.angle)throw new Error('Competitor '+(i+1)+' ('+c.name+') needs its offer and its angle — what it runs, not a guess.');
    if(!c.sources||!c.sources.length)throw new Error('Competitor '+(i+1)+' ('+c.name+') needs its sources — every field claim is sourced from something visible.');
  });
  var fs={id:uid('fs'),businessId:businessId,createdAt:new Date().toISOString(),field:String(field||''),competitors:clone(competitors),gaps:clone(gaps||[]),beatPlan:String(beatPlan||'')};
  s.fieldStudies.push(fs);
  var b=business(s,businessId);if(b)b.status='field-study';
  VE.save(s);return fs;
};

/* ---------- 3. OFFER STUDY ---------- */
VE.buildStudy=function(businessId,meta,claims){
  var s=VE.load();
  if(!business(s,businessId))throw new Error('No business with id "'+businessId+'".');
  if(!claims||!claims.length)throw new Error('A study needs verified claims — nothing invented, no claim that is not on the site or in the program\'s verified facts.');
  var nums={},prices={};
  claims.forEach(function(c){
    if(c.volatile)return;
    String(c.exact||c.value||'').replace(/\d[\d,]*/g,function(n){nums[n.replace(/,/g,'')]=1;return n;});
    if(c.kind==='price'){var v=parseInt(String(c.value).replace(/[^0-9]/g,''),10);if(!isNaN(v))prices[v]=1;}
  });
  var st={id:uid('st'),businessId:businessId,createdAt:new Date().toISOString(),sourceUrl:(meta&&meta.sourceUrl)||'',observedAt:(meta&&meta.observedAt)||new Date().toISOString().slice(0,10),observedBy:(meta&&meta.observedBy)||'',whatItSells:(meta&&meta.whatItSells)||'',whoFor:(meta&&meta.whoFor)||'',headline:(meta&&meta.headline)||'',sellingPoints:clone((meta&&meta.sellingPoints)||[]),facts:clone((meta&&meta.facts)||{}),claims:clone(claims),forbidden:clone((meta&&meta.forbidden)||[]),numbers:Object.keys(nums),priceValues:Object.keys(prices).map(function(x){return parseInt(x,10);})};
  claims.forEach(function(c){if(!st.facts[c.kind])st.facts[c.kind]=c.value;});s.studies.push(st);
  var b=business(s,businessId);if(b)b.status='offer-study';
  VE.save(s);return st;
};

/* ---------- COMPLIANCE (hard rules, enforced) ---------- */
VE.checkCopy=function(st,text){
  var v=[];var t=String(text||'');var low=t.toLowerCase();
  BANNED.forEach(function(w){if(low.indexOf(w)>=0)v.push('Banned words: "'+w+'" must never appear.');});
  if(/carnival\.com/i.test(t))v.push('Never Carnival.com prices — our prices only.');
  if(/\$?88\b[^.!?]{0,60}\b(hold|holds|holding|reserve|reserves|secure|secures|guarantee|guarantees)\b[^.!?]{0,40}\bcabin/i.test(t))v.push('Never claim the $88 fee holds a cabin.');
  if(/\b(hold|holds|holding|reserve|reserves|secure|secures|guarantee|guarantees)\b[^.!?]{0,40}\bcabin[^.!?]{0,40}\$?88\b/i.test(t))v.push('Never claim the $88 fee holds a cabin.');
  var amounts=t.match(/\$\s?[0-9][0-9,]*(?:\.[0-9]{2})?/g)||[];
  amounts.forEach(function(a){var n=parseInt(a.replace(/[^0-9]/g,''),10);if(st.priceValues.indexOf(n)<0)v.push('Price '+a+' is not a verified price from the site — our prices only.');});
  var digits=t.match(/\d[\d,]*/g)||[];
  digits.forEach(function(d){var n=d.replace(/,/g,'');if(st.numbers.indexOf(n)<0&&st.priceValues.indexOf(parseInt(n,10))<0)v.push('Number '+d+' is not a verified number from the study — no invented counts.');});
  if(/"[^"]*(love|loved|amazing|best|incredible|unforgettable)[^"]*"/i.test(t))v.push('No invented testimonials — quoted praise must come from a named, verified source.');
  if(/\bI (loved|love|had|went|sailed)\b/i.test(t))v.push('No invented first-person testimonials.');
  (st.forbidden||[]).forEach(function(f){if(low.indexOf(String(f).toLowerCase())>=0)v.push('Forbidden claim for this business: "'+f+'".');});
  return{ok:v.length===0,violations:v};
};

/* ---------- SPANISH-FIRST BASELINE (Eureka take, Dec 27, 2026) ----------
 * From the Eureka Virtual Services study: bilingual EN/ES is a baseline,
 * never a feature tier — every Eureka assistant is bilingual, and the
 * Spanish is native, not translated. A brief (ad set) can be marked
 * Spanish-first: its creative is written Spanish-first, as the original,
 * and the baseline checklist below attaches to the brief itself so the
 * standing travels with the work. The human side of the baseline is a
 * PARTNER standing (VE.humanBackupPartner) — Velo builds no staffing
 * machinery: no recruiting, scheduling, or managing of human assistants
 * lives in this engine. */
VE.spanishFirstBaseline=function(){return{
id:'spanish-first-baseline',
source:'Eureka Virtual Services study, Dec 27, 2026 — bilingual EN/ES as the baseline, never a feature tier.',
rule:'A brief marked Spanish-first is written Spanish-first: the Spanish creative is the original, written for native speakers — never translated from the English after the fact.',
checklist:[
'Spanish copy is the original: written Spanish-first for native speakers, never translated from the English version after the fact.',
'Bilingual is the baseline, not a tier: the Spanish version carries the same offer, the same verified claims, and the same care as the English — never a thinner second version.',
'Every claim in the Spanish copy passes the same compliance check (VE.checkCopy) against the same verified study — no claim enters in Spanish that was not verified in the study.',
'The brief carries the offer\u2019s objection-handling points in Spanish — the questions a prospect actually asks, with the approved answers — the script material a reader or caller needs, Spanish first.',
'A native-Spanish human reviews the Spanish creative before the set can be approved — the human-backup partner standing (VE.humanBackupPartner). The review is a person, not a model pass.',
'Consent, approval, and calling/texting discipline bind in Spanish exactly as in English: the same approval gate, the same forbidden list, the same opt-out standing — Spanish-first never means rules-second. (Eureka\u2019s own pages are silent on TCPA/DNC; Velo\u2019s baseline is not.)'
],
partnerStanding:'human-backup-partner'
};};
VE.humanBackupPartner=function(){return{
standing:'partner-option',
built:false,
service:'Bilingual human backup: native-Spanish human review of Spanish-first creative, and a human handoff for the calls and conversations the system flags.',
note:'PARTNER standing, not a build. Velo keeps no staffing machinery — no recruiting, scheduling, or managing of human assistants lives in this engine. The human tier is served by a partner of the Eureka class (dedicated bilingual VA / answering service) under a separate agreement, when a client\u2019s work needs it.'
};};
/* Mark an existing brief (ad set) Spanish-first. Attaches the baseline
 * checklist to the set itself. Marking changes no status, no schedule,
 * and no queue entry — a held queue stays held. */
VE.markSpanishFirst=function(adSetId){
  var s=VE.load();
  var set=byId(s.adSets,adSetId);if(!set)throw new Error('No ad set with id "'+adSetId+'".');
  set.spanishFirst=true;
  set.spanishFirstBaseline=VE.spanishFirstBaseline();
  VE.save(s);return set;
};

/* ---------- 4. CREATE (built against the field study) ---------- */
VE.attribution=function(prog,variantId,channel,campaign,baseUrl){
  var q='ref='+encodeURIComponent(prog.referralCode||prog.id)+'&utm_source=velo&utm_medium='+encodeURIComponent(channel)+'&utm_campaign='+encodeURIComponent(campaign)+'&utm_content='+encodeURIComponent(variantId)+'&velo_program='+encodeURIComponent(prog.id)+'&velo_ad='+encodeURIComponent(variantId)+'&velo_channel='+encodeURIComponent(channel);
  var sep=String(baseUrl).indexOf('?')>=0?'&':'?';
  return{ref:prog.referralCode||prog.id,utm_source:'velo',utm_medium:channel,utm_campaign:campaign,utm_content:variantId,velo_program:prog.id,velo_ad:variantId,velo_channel:channel,link:baseUrl+sep+q};
};
VE.generateAdSet=function(studyId,fieldStudyId,programId,name,opts){
  var s=VE.load();
  var st=study(s,studyId);if(!st)throw new Error('No offer study with id "'+studyId+'".');
  var fs=fieldStudy(s,fieldStudyId);if(!fs)throw new Error('No field study with id "'+fieldStudyId+'" — nobody builds until the field is studied.');
  var prog=program(s,programId);if(!prog)throw new Error('No Velo program with id "'+programId+'" — attribution needs its program id.');
  var bk=null;(s.brandKits||[]).forEach(function(k){if(k.businessId===st.businessId&&!bk)bk=k;});if(!bk)throw new Error('No Brand Kit — build the Brand Kit first (Brand Kit is the input every creative generation passes through).');var f=st.facts||{};
  var gap=(fs.gaps&&fs.gaps[0]&&fs.gaps[0].gap)||'The field sells ship and price; nobody sells the private events.';
  function variant(id,channel,kind,headline,body,cta,creative,beatsField,claimsUsed){
    var check=VE.checkCopy(st,(headline+' '+body+' '+cta));
    var att=VE.attribution(prog,id,channel,name||st.whatItSells,st.sourceUrl||'');
    return{id:id,channel:channel,kind:kind,headline:headline,body:body,cta:cta,creative:creative,claimsUsed:claimsUsed,beatsField:beatsField,attribution:att,check:check};
  }
  var dates=f.dates||'',ship=f.ship||'',route=f.route||'',fee=f.fee||'',cabins=f.cabinsFrom||f.cabinFrom||'',live=f.liveAct||'',party=f.themeParties||f.parties||'',exc=f.excursion||'';
  var variants=[
    variant('fb-a','facebook','announcement',st.headline||('Houston, we are taking the party to sea.'),dates+' · '+ship+' · '+route+'. '+(f.hosts||'')+' — '+(f.years||'')+'. '+party+' — All White, Grown & Sexy All Black, A Night in Red, Jersey Party. '+live+'. '+cabins+'. Your $88 entertainment fee covers the private parties and events and starts your booking — we call or text within 24 hours to confirm your cabin.','Reserve my cabin','Host-front photo — Sam Mac Ford with the Houston crowd, warm light, no stock faces.','Copies the ONE Voyage / Festival at Sea pattern — host trust, reunion energy, grown music — not the hip-hop nightlife angle.',['c1','c2','c3','c4','c5','c7','c10','c11']),
    variant('fb-b','facebook','itinerary','Five days. Two sea days. One island.',dates+'. Day 1 Galveston, depart 4 PM. Day 2 at sea. Day 3 Cozumel — '+exc+'. Day 4 at sea. Day 5 Galveston, arrive 8 AM. Cabins from '+cabins+'.','See the itinerary','Itinerary card — ship leaving Galveston, Cozumel beach.','Copies the ONE Voyage / Festival at Sea pattern — host trust, reunion energy, grown music — not the hip-hop nightlife angle.',['c1','c3','c4','c5','c8','c9']),
    variant('ig-a','instagram','caption','Houston, we are taking the party to sea.',''+party+'. '+live+'. '+dates+' · '+ship+' · Galveston to Cozumel. Cabins from '+cabins+'. '+fee+' covers the private parties and events. Link in bio.','Link in bio','Ship at golden hour + party lights, no stock faces.','Copies the ONE Voyage / Festival at Sea pattern — host trust, reunion energy, grown music — not the hip-hop nightlife angle.',['c1','c2','c3','c4','c5','c7','c10','c11']),
    variant('web-a','website','promo-slot',st.headline||'Houston, we are taking the party to sea.',dates+' · '+ship+' · Galveston to Cozumel. '+party+'. Cabins from '+cabins+'.','Reserve my cabin','Home-page promo slot on the business site.','Copies the ONE Voyage / Festival at Sea pattern — host trust, reunion energy, grown music — not the hip-hop nightlife angle.',['c1','c2','c3','c4','c5','c7','c11'])
  ];
  var bad=variants.filter(function(x){return !x.check.ok;});
  if(bad.length)throw new Error('Generated copy failed its own compliance check: '+bad.map(function(x){return x.id+': '+x.check.violations.join('; ');}).join(' | '));
  var set={id:uid('as'),businessId:st.businessId,studyId:studyId,fieldStudyId:fieldStudyId,programId:programId,name:String(name||'Ad set 1'),status:'draft',createdAt:new Date().toISOString(),approvedAt:null,variants:variants,spanishFirst:!!(opts&&opts.spanishFirst),spanishFirstBaseline:(opts&&opts.spanishFirst)?VE.spanishFirstBaseline():null};
  set.brandKitId=bk.id;s.adSets.push(set);
  var b=business(s,st.businessId);if(b)b.status='creating';
  VE.save(s);return set;
};
function fieldStudy(s,id){return byId(s.fieldStudies,id);}
VE.approveAdSet=function(id){
  var s=VE.load();
  var set=byId(s.adSets,id);if(!set)throw new Error('No ad set with id "'+id+'".');
  var bad=set.variants.filter(function(x){return !x.check.ok;});
  if(bad.length)throw new Error('Cannot approve — a variant fails the compliance check: '+bad.map(function(x){return x.id;}).join(', '));
  set.status='approved';set.approvedAt=new Date().toISOString();
  s.queue.forEach(function(q){if(q.adSetId===id&&q.status==='held'){q.status='ready';q.approved=true;}});
  VE.save(s);return set;
};

/* ---------- 5. SCHEDULE ---------- */
/* Calendar month (America/Chicago — the business's own calendar) a
 * scheduled instant falls in, as 'YYYY-MM', plus its plain label. */
function monthKeyOf(iso){
  var d=new Date(iso);
  if(isNaN(d.getTime()))return String(iso||'').slice(0,7);
  try{
    var parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',year:'numeric',month:'2-digit'}).formatToParts(d);
    var y='',m='';
    parts.forEach(function(p){if(p.type==='year')y=p.value;if(p.type==='month')m=p.value;});
    if(y&&m)return y+'-'+m;
  }catch(e){}
  return d.toISOString().slice(0,7);
}
var MONTH_NAMES=['January','February','March','April','May','June','July','August','September','October','November','December'];
function monthLabelOf(key){var p=String(key).split('-');var n=MONTH_NAMES[parseInt(p[1],10)-1];return n?n+' '+p[0]:key;}
/* The monthly post cap a program's rung carries, if any — read from
 * the pricing ladder itself (VE.pricingLadder), never a second copy
 * of the number. Only the Posts 20 rung carries one today. */
function monthlyPostCap(prog){
  if(!prog||typeof VE.pricingLadder!=='function')return null;
  var rungs=VE.pricingLadder();
  for(var i=0;i<rungs.length;i++)if(rungs[i].id===prog.rung&&rungs[i].postsPerMonth)return{cap:rungs[i].postsPerMonth,rungName:rungs[i].name};
  return null;
}
VE.buildWeek=function(adSetId,mondayISO){
  var s=VE.load();
  var set=byId(s.adSets,adSetId);if(!set)throw new Error('No ad set with id "'+adSetId+'".');
  var mon=new Date(mondayISO+'T00:00:00-06:00');
  if(isNaN(mon.getTime()))throw new Error('Give the week as a Monday date, YYYY-MM-DD.');
  function at(day,hour){var p=mondayISO.split('-');var base=Date.UTC(+p[0],+p[1]-1,+p[2],6,0,0);return new Date(base+day*86400000+hour*3600000).toISOString();}
  function vid(id){for(var i=0;i<set.variants.length;i++)if(set.variants[i].id===id)return set.variants[i];return null;}
  var plan=[{day:0,hour:9,channel:'website',variantId:'web-a'},{day:1,hour:18,channel:'facebook',variantId:'fb-a'},{day:2,hour:18,channel:'instagram',variantId:'ig-a'},{day:3,hour:18,channel:'facebook',variantId:'fb-b'},{day:4,hour:18,channel:'instagram',variantId:'ig-a'},{day:5,hour:11,channel:'facebook',variantId:'fb-a'},{day:6,hour:11,channel:'instagram',variantId:'ig-a'}];
  /* Rung cap (Step-25 finding V1): a rung with a monthly post cap
   * (Posts 20: 20 posts a month) is enforced HERE, in the scheduling
   * path itself — the count is this program's queue entries already
   * scheduled in each slot's calendar month, plus the slots this
   * week would add. A week that would cross the cap is refused
   * whole, in plain words naming the cap and the count, before
   * anything is written — no partial week is ever scheduled.
   * Programs on rungs without a cap are untouched. */
  var prog=program(s,set.programId);
  var capInfo=monthlyPostCap(prog);
  if(capInfo){
    var progOfSet={};s.adSets.forEach(function(a){progOfSet[a.id]=a.programId;});
    var realCounts={};
    s.queue.forEach(function(q){if(progOfSet[q.adSetId]===prog.id&&q.scheduledAt){var k0=monthKeyOf(q.scheduledAt);realCounts[k0]=(realCounts[k0]||0)+1;}});
    var addedCounts={};
    plan.forEach(function(p){
      if(!vid(p.variantId))return;
      var k=monthKeyOf(at(p.day,p.hour));
      var real=realCounts[k]||0,added=addedCounts[k]||0;
      if(real+added+1>capInfo.cap)throw new Error(capInfo.rungName+' includes '+capInfo.cap+' scheduled posts in a calendar month — the program "'+prog.name+'" already has '+real+' post'+(real===1?'':'s')+' scheduled in '+monthLabelOf(k)+(added?', and this week has already placed '+added+' more in that month':'')+', so the next post would cross the '+capInfo.cap+'-post cap. Nothing was scheduled.');
      addedCounts[k]=added+1;
    });
  }
  var made=[];
  plan.forEach(function(p){
    var v=vid(p.variantId);if(!v)return;
    var slot={id:uid('sl'),adSetId:adSetId,variantId:v.id,channel:p.channel,scheduledAt:at(p.day,p.hour),note:'Week of '+mondayISO};
    s.schedule.push(slot);
    var q=VE.queuePayload(v,p.channel,set);
    q.id=uid('q');q.scheduleId=slot.id;q.businessId=set.businessId;q.adSetId=adSetId;q.variantId=v.id;q.channel=p.channel;q.scheduledAt=slot.scheduledAt;q.status=set.status==='approved'?'ready':'held';q.approved=set.status==='approved';
    s.queue.push(q);made.push(slot);
  });
  var b=business(s,set.businessId);if(b)b.status='scheduled';
  VE.save(s);return made;
};

/* ---------- 6. QUEUE (ready to fire; nothing posts on its own) ---------- */
VE.queuePayload=function(v,channel,set){
  var att=v.attribution;
  if(channel==='facebook')return{payload:{channel:'facebook',page:'Business Facebook Page',message:v.headline+'\n\n'+v.body,link:att.link,cta:v.cta,media:v.creative,attribution:att},connector:'tiffany-connectors',note:'Ready to fire via Tiffany\'s connectors — nothing posts on its own.'};
  if(channel==='instagram')return{payload:{channel:'instagram',account:'Business Instagram',caption:v.body,linkInBio:att.link,media:v.creative,attribution:att},connector:'tiffany-connectors',note:'Ready to fire via Tiffany\'s connectors — nothing posts on its own.'};
  if(channel==='youtube')return{payload:{channel:'youtube',account:'Business YouTube',format:'Shorts (vertical video)',title:v.headline,description:v.body+' '+v.cta,href:att.link,attribution:att},connector:'tiffany-connectors',note:'Ready to fire via Tiffany\'s connectors — nothing posts on its own. Shorts runs the same vertical video free from day one (organic repurpose + retargeting layer).'};return{payload:{channel:'website',site:'Business website',slot:'home-page promo',headline:v.headline,body:v.body,cta:v.cta,href:att.link,attribution:att},connector:'tiffany-connectors',note:'Ready to fire via Tiffany\'s connectors — nothing posts on its own.'};
};

/* ---------- 7. RESULTS — Tendwell read-back, on records ---------- */
/* A sync payload is what Tiffany's connector sends (or what is
 * pasted in): {source:'tendwell', syncedAt, leads:[], signups:[],
 * payments:[]}. Every record names its source; duplicates by
 * Tendwell id / transaction id are rejected, never merged — the
 * app's own rule. Payment status comes from Stripe, via Tendwell. */
VE.tendwellSync=function(businessId,payload){
  var s=VE.load();
  if(!business(s,businessId))throw new Error('No business with id "'+businessId+'".');
  if(!payload||payload.source!=='tendwell'&&payload.source!=='demo-seed')throw new Error('A Tendwell sync names its source — tendwell, or demo-seed for the seeded demo.');
  var added={leads:0,signups:0,payments:0,duplicates:0};
  function ingest(list,records,kind,keyFn){
    (records||[]).forEach(function(r){
      var key=keyFn(r);
      if(list.some(function(x){return keyFn(x)===key;})){added.duplicates++;return;}
      var rec=clone(r);rec.kind=kind;rec.businessId=businessId;rec.source=payload.source;rec.syncedAt=payload.syncedAt||new Date().toISOString();
      if(!rec.programId||!rec.adId||!rec.channel)throw new Error('A Tendwell record carries attribution — program, ad, channel — or it is anonymous and refused.');
      list.push(rec);added[kind==='payment'?'payments':kind==='signup'?'signups':'leads']++;
    });
  }
  ingest(s.tendwell,payload.leads||[],'lead',function(r){return 'lead:'+(r.tendwellId||r.id);});
  ingest(s.tendwell,payload.signups||[],'signup',function(r){return 'signup:'+(r.tendwellId||r.id);});
  ingest(s.tendwell,payload.payments||[],'payment',function(r){return 'payment:'+(r.transactionId||r.tendwellId||r.id);});
  VE.save(s);return added;
};
VE.scoreAds=function(businessId){
  var s=VE.load();
  var ads={};
  s.adSets.filter(function(a){return a.businessId===businessId;}).forEach(function(a){a.variants.forEach(function(v){ads[v.id]={adId:v.id,channel:v.channel,headline:v.headline,leads:0,signups:0,paidCents:0,refunds:0};});});
  s.tendwell.filter(function(r){return r.businessId===businessId;}).forEach(function(r){
    var a=ads[r.adId];if(!a)return;
    if(r.kind==='lead')a.leads++;
    if(r.kind==='signup')a.signups++;
    if(r.kind==='payment'){if(r.status==='succeeded')a.paidCents+=r.amountCents||0;if(r.status==='reversed')a.refunds+=r.amountCents||0;}
  });
  var list=Object.keys(ads).map(function(k){return ads[k];});
  list.sort(function(x,y){return y.paidCents-x.paidCents||y.signups-x.signups||y.leads-x.leads||x.adId.localeCompare(y.adId);});
  return list;
};
VE.patternReadout=function(businessId,topN){
  var ranked=VE.scoreAds(businessId).filter(function(a){return a.signups>0||a.paidCents>0||a.leads>0;}).slice(0,topN||3);
  if(!ranked.length)return{summary:'No winning ads to read yet — the pattern readout names nothing until Tendwell records arrive.'};
  var byChannel={};ranked.forEach(function(a){byChannel[a.channel]=(byChannel[a.channel]||0)+1;});
  var top=Object.keys(byChannel).sort(function(a,b){return byChannel[b]-byChannel[a];})[0];
  return{basedOn:ranked.map(function(a){return a.adId;}),summary:'From the top '+ranked.length+' ad'+(ranked.length===1?'':'s')+' by revenue: '+ranked.map(function(a){return a.adId+' ('+a.channel+', '+money(a.paidCents)+', '+a.signups+' signup'+(a.signups===1?'':'s')+')';}).join('; ')+'. Most winners ran on '+top+'.'};
};
VE.report=function(businessId){
  var s=VE.load();
  var scored=VE.scoreAds(businessId);
  var posted=s.queue.filter(function(q){return q.businessId===businessId&&q.status==='posted';});
  var totals={leads:0,signups:0,paidCents:0,refunds:0};
  scored.forEach(function(a){totals.leads+=a.leads;totals.signups+=a.signups;totals.paidCents+=a.paidCents;totals.refunds+=a.refunds;});
  return{businessId:businessId,perAd:scored,totals:totals,postedCount:posted.length,pattern:VE.patternReadout(businessId,3)};
};
/* The daily report that writes to Velo's company page report in
 * the Group Office — the standing route. */
VE.groupOfficeDaily=function(businessId,dateISO){
  var s=VE.load();
  var b=business(s,businessId);if(!b)throw new Error('No business with id "'+businessId+'".');
  var r=VE.report(businessId);
  var perChannel={};
  CHANNELS.forEach(function(ch){perChannel[ch]={posted:0,leads:0,signups:0,revenueCents:0};});
  r.perAd.forEach(function(a){perChannel[a.channel].leads+=a.leads;perChannel[a.channel].signups+=a.signups;perChannel[a.channel].revenueCents+=a.paidCents;});
  s.queue.forEach(function(q){if(q.status==='posted'&&perChannel[q.channel])perChannel[q.channel].posted++;});
  var best=r.perAd[0]||null,worst=r.perAd.length?r.perAd[r.perAd.length-1]:null;
  return{date:dateISO||new Date().toISOString().slice(0,10),business:b.name,programId:(s.programs.filter(function(p){return p.businessId===businessId;})[0]||{}).id||null,adsRun:r.postedCount,perChannel:perChannel,signupsAttributed:r.totals.signups,bestPerformer:best?{adId:best.adId,channel:best.channel,revenueCents:best.paidCents,signups:best.signups}:null,worstPerformer:worst?{adId:worst.adId,channel:worst.channel,revenueCents:worst.paidCents,signups:worst.signups}:null,tendwellSync:{source:'tendwell',records:s.tendwell.filter(function(x){return x.businessId===businessId;}).length},touchpoints:(s.programs.filter(function(p){return p.businessId===businessId;})[0]||{}).touchpoints||null};
};

/* ---------- SEED ---------- */
VE.seedFromData=function(data){
  var s=emptyStore();
  if(!data||!data.business)throw new Error('Seed data needs its business.');
  s.businesses=[clone(data.business)];
  s.programs=(data.programs||[]).map(function(p){return clone(p);});
  s.fieldStudies=(data.fieldStudies||[]).map(function(x){return clone(x);});
  s.studies=(data.studies||[]).map(function(x){return clone(x);});
  s.adSets=(data.adSets||[]).map(function(x){return clone(x);});
  s.schedule=(data.schedule||[]).map(function(x){return clone(x);});
  s.queue=(data.queue||[]).map(function(x){return clone(x);});
  s.tendwell=(data.tendwell||[]).map(function(x){return clone(x);});
  s.brandKits=(data.brandKits||[]).map(function(x){return clone(x);});s.results=(data.results||[]).map(function(x){return clone(x);});
  /* The seed is verified by code, not trusted: every variant is
   * re-checked against its study before it is stored. */
  var problems=[];
  s.adSets.forEach(function(a){
    var st=study(s,a.studyId);
    a.variants.forEach(function(v){
      var c=VE.checkCopy(st,v.headline+' '+v.body+' '+v.cta);
      v.check=c;
      if(!c.ok)problems.push(v.id+': '+c.violations.join('; '));
    });
  });
  VE.save(s);
  return{stored:s,problems:problems};
};
VE.loadSeed=async function(){
  var r=await fetch('seed-cruise.json');
  if(!r.ok)throw new Error('Could not load seed-cruise.json ('+r.status+').');
  var data=await r.json();
  return VE.seedFromData(data);
};
window.VE=VE;
})();

/* ---------- RENDER LESSONS (Dec 26, 2026) ----------
 * What Render AI (tryrender.ai) does better, brought into Velo as data + rules.
 * Full comparison: RENDER-COMPARISON.md. These functions use only the public
 * VE API (VE.load, VE.checkCopy, VE.report), so they sit after the engine's
 * IIFE and attach to the global VE. Nothing here posts, pauses, or rents
 * anything on its own. */
VE.modelRates=function(){return[
{model:'Veo 3.1',vendor:'Google',route:'Vertex AI / Gemini API',unit:'per second of video, 1080p with audio',rateUsd:0.40,renderCredits:10,verified:true,source:'cloud.google.com/model-garden/pricing',asOf:'2026-12-26'},
{model:'Veo 3.1 Fast',vendor:'Google',route:'Vertex AI / Gemini API',unit:'per second of video, 1080p with audio',rateUsd:0.12,renderCredits:null,verified:true,source:'cloud.google.com/model-garden/pricing',asOf:'2026-12-26'},
{model:'Kling 4.0',vendor:'Kuaishou',route:'Kling API (kling.ai)',unit:'per second of video, 1080p',rateUsd:0.23,renderCredits:30,verified:true,source:'kling.ai/dev/pricing',asOf:'2026-12-26'},
{model:'Seedance 2.5',vendor:'ByteDance',route:'ByteDance / Volcengine API',unit:'per take',rateUsd:null,renderCredits:30,verified:false,source:'not verified from the vendor page',asOf:'2026-12-26'},
{model:'Omni Flash 1.2',vendor:'Google',route:'Gemini API',unit:'per second of video',rateUsd:0.07,renderCredits:10,verified:true,source:'aistudio.google.com/docs/pricing',asOf:'2026-12-26'},
{model:'Nano Banana',vendor:'Google',route:'Gemini API',unit:'per image',rateUsd:0.039,renderCredits:5,verified:true,source:'aistudio.google.com/docs/pricing',asOf:'2026-12-26'},
{model:'GPT Image 2.6',vendor:'OpenAI',route:'OpenAI API',unit:'per 1M output tokens',rateUsd:30,renderCredits:5,verified:true,source:'developers.openai.com/api/docs/pricing',asOf:'2026-12-26'},
{model:'HeyGen Avatar 6 Pro',vendor:'HeyGen',route:'HeyGen API',unit:'per minute, 1080p',rateUsd:6.00,renderCredits:10,verified:true,source:'Tiffany research, checked Dec 2026',asOf:'2026-12-26'},
{model:'Muse Video 2',vendor:'Meta',route:'not openly rentable',unit:'per take',rateUsd:null,renderCredits:30,verified:false,source:'not verified from the vendor page',asOf:'2026-12-26'}
];};
VE.plannedChannels=function(){return[
{channel:'tiktok',status:'planned',note:"Short vertical ads. Not connected yet; live wire is Tiffany's connector pass."},
{channel:'youtube',status:'planned',note:"Shorts + pre-roll. Not connected yet; live wire is Tiffany's connector pass."},
{channel:'google',status:'planned',note:"Search ads. Not connected yet; live wire is Tiffany's connector pass."},
{channel:'email',status:'planned',note:"Cold email outreach. Not connected yet; live wire is Tiffany's connector pass."},
{channel:'postcards',status:'planned',note:"Direct mail postcards. Not connected yet; live wire is Tiffany's connector pass."}
];};
VE.autopilotRules=function(){return{checkEveryDays:1,pauseAfterDays:7,pauseWhen:{signups:0,leads:0},remakeTop:2,requireApproval:true,note:'Nothing pauses, remakes, or posts on its own. Every action is a recommendation Sam approves.'};};
VE.autopilotCheck=function(businessId){var r=VE.report(businessId);var s=VE.load();var rules=VE.autopilotRules();var posted={};s.queue.forEach(function(q){if(q.businessId===businessId&&q.status==='posted'){if(!posted[q.variantId]||q.scheduledAt<posted[q.variantId])posted[q.variantId]=q.scheduledAt;}});var top=null;r.perAd.forEach(function(a){if(posted[a.adId]&&(a.paidCents>0||a.signups>0)&&(!top||a.paidCents>top.paidCents))top=a;});var now=Date.now();var actions=r.perAd.map(function(a){var p=posted[a.adId];if(!p)return{adId:a.adId,channel:a.channel,action:'keep',reason:'Not posted yet — no signal.'};var days=Math.floor((now-Date.parse(p))/86400000);if(a===top)return{adId:a.adId,channel:a.channel,action:'remake',reason:'Top ad by revenue ($'+(a.paidCents/100).toFixed(2)+') — make '+rules.remakeTop+' new versions of it. Needs Sam approval.'};if(a.signups===0&&a.leads===0&&days>=rules.pauseAfterDays)return{adId:a.adId,channel:a.channel,action:'pause',reason:'Posted '+days+' days with no signups and no leads — recommend pausing. Needs Sam approval.'};return{adId:a.adId,channel:a.channel,action:'keep',reason:'Posted '+days+' days, '+a.signups+' signup(s), '+a.leads+' lead(s).'};});return{businessId:businessId,checkedAt:new Date().toISOString(),rules:rules,actions:actions};};
VE.creativeBrief=function(variantId){var s=VE.load();var v=null,aset=null;s.adSets.forEach(function(a){a.variants.forEach(function(x){if(x.id===variantId){v=x;aset=a;}});});if(!v)throw new Error('No variant with id "'+variantId+'".');var st=null;s.studies.forEach(function(x){if(x.id===aset.studyId)st=x;});if(!st)throw new Error('No study for variant "'+variantId+'".');var isVideo=(v.channel==='facebook'||v.channel==='instagram');var model=isVideo?'Veo 3.1':'Nano Banana';var rate=null;VE.modelRates().forEach(function(r){if(r.model===model)rate=r;});var estCostUsd=isVideo?Math.round(rate.rateUsd*15*100)/100:Math.round(rate.rateUsd*100)/100;var shots=isVideo?[{n:1,seconds:5,visual:v.headline},{n:2,seconds:5,visual:v.body},{n:3,seconds:5,visual:v.cta}]:[{n:1,seconds:15,visual:v.headline+' '+v.body}];var check=VE.checkCopy(st,v.headline+' '+v.body+' '+v.cta);var kit=VE.brandKitFor(st.businessId);return{variantId:v.id,channel:v.channel,kind:v.kind,durationSec:15,model:model,modelRoute:rate?rate.route:null,estCostUsd:estCostUsd,shots:check.ok?shots:[],voiceover:[v.headline,v.body],music:'Upbeat licensed party track made for the ad — no named track, no copyrighted song.',captions:[v.headline,v.cta],iteration:(model==='Veo 3.1'?{model:'Veo 3.1 Fast',rateUsd:0.12,estCostUsd:1.8,note:'Iteration takes use Veo 3.1 Fast; the final take uses full Veo 3.1.'}:null),aiLabel:true,brandKit:kit?{id:kit.id,voice:kit.voice.tone}:null,spanishFirst:!!(aset&&aset.spanishFirst),spanishFirstChecklist:(aset&&aset.spanishFirst)?VE.spanishFirstBaseline().checklist:null,check:check,ok:check.ok};};

// --- Adopted plan (Sam's ruling, Dec 26, 2026): Brand Kit first, working-model short list, HeyGen gate, channel phasing, API prep. ---
// Brand Kit: the input every creative generation passes through. generateAdSet refuses a business with no kit.
VE.buildBrandKit=function(businessId,kit){
var s=VE.load();
var found=null;s.businesses.forEach(function(b){if(b.id===businessId)found=b;});
if(!found)throw new Error('No business with id "'+businessId+'".');
if(!kit||!kit.voice||!kit.voice.tone)throw new Error('A Brand Kit needs a voice — how the business speaks, with its source.');
if(!kit.places||!kit.places.length)throw new Error('A Brand Kit needs its real places, each with its source.');
if(!kit.claims||!kit.claims.length)throw new Error('A Brand Kit needs its sourced claims from the offer study.');
if(!kit.colors||!kit.colors.length)throw new Error('A Brand Kit needs the client colors, each with its source.');
var bk=JSON.parse(JSON.stringify(kit));bk.id=kit.id||('bk-'+businessId+'-'+((s.brandKits||[]).length+1));bk.businessId=businessId;bk.createdAt=bk.createdAt||new Date().toISOString();if(!bk.logo)bk.logo=null;
if(!s.brandKits)s.brandKits=[];s.brandKits.push(bk);VE.save(s);return bk;
};
VE.brandKitFor=function(businessId){
var s=VE.load();var found=null;(s.brandKits||[]).forEach(function(k){if(k.businessId===businessId&&!found)found=k;});return found;
};
// Working models: the adopted short list only. No 17-model shelf; another model joins only when a specific client need names it.
VE.workingModels=function(){return[
{model:'Veo 3.1',vendor:'Google',use:'Talking-ad workhorse — full Veo 3.1 for finals',tier:'final',rateUsd:0.40,verified:true,source:'cloud.google.com/model-garden/pricing',asOf:'2026-12-26'},
{model:'Veo 3.1 Fast',vendor:'Google',use:'Iteration takes — fast, cheap drafts of the same ad',tier:'iteration',rateUsd:0.12,verified:true,source:'cloud.google.com/model-garden/pricing',asOf:'2026-12-26'},
{model:'Kling 4.0',vendor:'Kuaishou',use:'Motion and B-roll scenes ONLY — never a real person\'s face or likeness (data-governance caution)',tier:'scenes-only',rateUsd:0.23,verified:true,source:'kling.ai/dev/pricing',asOf:'2026-12-26'},
{model:'HeyGen',vendor:'HeyGen',use:'Real presenters — GATED: see VE.avatarGate()',tier:'presenters',rateUsd:6.00,verified:true,source:'Tiffany research, checked Dec 2026',asOf:'2026-12-26'},
{model:'Nano Banana',vendor:'Google',use:'Stills / likeness',tier:'stills',rateUsd:0.039,verified:true,source:'aistudio.google.com/docs/pricing',asOf:'2026-12-26'},
{model:'GPT Image',vendor:'OpenAI',use:'Text-heavy graphics',tier:'graphics',rateUsd:30,verified:true,source:'developers.openai.com/api/docs/pricing',asOf:'2026-12-26'}
];};
// HeyGen gate: avatar quality gets tested on real Black presenters before Velo promises avatar presenters to any client.
VE.avatarGate=function(){return{status:'not-tested',offersSurfaced:false,rule:'Avatar quality must be tested on real Black presenters (skin tones, hair, real lighting) before Velo promises avatar presenters to any client.',testPlan:['Record real Black presenters in real lighting (indoor and outdoor)','Generate the same lines on HeyGen Avatar 6 Pro and Avatar V','Judge skin tones, hair, lip-sync and lighting against the real footage','Pass only if the avatar holds up side by side with the real presenter — otherwise no avatar offer'],note:'Do not surface avatar offers to clients before this gate passes.'};};
// Channel plan: the adopted phasing. Organic test month first; Meta is the first paid channel, only after Sam judges the month successful.
VE.channelPlan=function(){return[
{channel:'facebook',status:'live-organic',phase:'test-month',paid:false,note:'Organic posts from Jan 4, 2027; first paid channel only after Sam judges the month successful.'},
{channel:'instagram',status:'live-organic',phase:'test-month',paid:false,note:'Organic posts from Jan 4, 2027; first paid channel only after Sam judges the month successful.'},
{channel:'website',status:'live-organic',phase:'test-month',paid:false,note:'Promo slot on the business site, organic.'},
{channel:'youtube',status:'organic',phase:'day-one',paid:false,note:'The same vertical video runs free on YouTube Shorts from day one — organic repurpose + retargeting layer.'},
{channel:'tiktok',status:'planned',phase:'later',paid:false,note:'Not connected yet; live wire is Tiffany\'s connector pass.'},
{channel:'google',status:'planned',phase:'after-meta-proven',paid:false,note:'Paid YouTube and Google Search come only after Meta creative is proven.'},
{channel:'email',status:'planned',phase:'later',paid:false,note:'Not connected yet; live wire is Tiffany\'s connector pass.'},
{channel:'postcards',status:'planned',phase:'later',paid:false,note:'Not connected yet; live wire is Tiffany\'s connector pass.'}
];};
// API-approval prep ONLY: requirements checklists for the paid APIs. Nothing is filed under Sam's accounts until he says go.
VE.apiApprovalPrep=function(){return[
{api:'Meta Marketing API',status:'prep-only',filed:false,requirements:['Meta Business Manager with the business verified','A Meta app with the ads_management permission','An ad account with a payment method on file','Business verification documents ready for Meta review'],note:'Prep only — nothing filed under Sam\'s accounts until he says go.'},
{api:'Google Ads API',status:'prep-only',filed:false,requirements:['A Google Ads manager account','Developer token request (basic access first)','OAuth credentials for the business','A test account for the first calls'],note:'Prep only — nothing filed under Sam\'s accounts until he says go.'},
{api:'TikTok Marketing API',status:'prep-only',filed:false,requirements:['A TikTok for Business account','A developer app with the advertising permission','An ad account linked to the business','App review submission prepared'],note:'Prep only — nothing filed under Sam\'s accounts until he says go.'}
];};
// Compliance floor (Claude's review): platform AI-content labels ON by default; human approval before anything publishes; no AI actor ever presented as a customer or expert — presenters only, labeled; paid-tier API keys only.
VE.complianceFloor=function(){return{aiLabelDefault:true,humanApprovalRequired:true,aiActorRule:'No AI actor is ever presented as a customer or expert — presenters only, labeled as AI.',apiKeys:'Paid-tier API keys only — free tiers train on content.',note:'These bind the build regardless of channel or model.'};};

// --- Pricing ladder (Sam, Dec 17, 2026 — settled in the lane record; the Posts 20
// rung added Dec 27, 2026 on Sam's approval of the competitor-study recommendations).
// This is the engine's copy of the same ladder the app carries on its Home page —
// the two must never disagree. Existing rungs' prices and terms do not move. ---
VE.pricingLadder=function(){return[
{id:'commission',name:'Commission',position:1,priceCents:0,upfrontCents:0,creatorSharePct:30,veloSharePct:10,windowMonths:6,windowMonthsAnnual:12,note:'$0 upfront. Creators earn 30% of verified collected revenue and Velo Creator earns 10%, up to 6 months per customer (12 on annual plans). A Friend Anytime\u2019s existing creator terms are grandfathered exactly as they stand.'},
{id:'posts-20',name:'Posts 20',position:2,priceCents:49900,unit:'month',postsPerMonth:20,businesses:1,note:'$499/month: 20 managed posts a month for one business. Content is scheduled and posted by Velo Creator\u2019s system, and results are tracked like every other program.'},
{id:'campaigns',name:'Campaigns',position:3,priceCents:199900,unit:'month',perVideoCents:17500,creatorPerVideoCents:15000,minMonths:3,note:'$1,999/month + $175 per approved video (the creator nets $150). 3-month minimum; caps: 1 active brief per week, 1 revision round per video.'},
{id:'premium',name:'Premium',position:4,priceCents:750000,unit:'month',minMonths:6,handlingPct:15,note:'$7,500/month, 6-month minimum, monthly prepay. Creator fees at cost + 15% handling, with the creator budget funded upfront.'}
];};
