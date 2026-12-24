// FRC merch guide
// Data is in data/*.json, one record per line. The columns are named in load().
{
const $=i=>document.getElementById(i),all=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const usd=v=>'$'+Math.round(v).toLocaleString('en-US');
const nice=v=>{const s=v<20?1:v<100?5:10;return Math.max(1,Math.round(v/s)*s)};
const plural=(n,one,many)=>`${n.toLocaleString('en-US')} ${n===1?one:many||one+'s'}`;
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const when=m=>!m?'':m.length<7?m:MON[+m.slice(5)-1]+' '+m.slice(0,4);
const THIS=new Date().getFullYear();
// EVENTS holds names like 2024MNstate or event:Worlds 2022 (filled in load()), so their numbers aren't taken for teams
const EVENTS=new Set(),teams=t=>EVENTS.has(t)?[]:String(t).match(/\d+/g)||[];
const isTeam=t=>/^\d+(x\d+)*$/.test(t);

// what the price model knows
const TY={shirt:'T-shirt',hoodie:'Hoodie',jacket:'Jacket or zip-up',sweater:'Crewneck',polo:'Polo',longsleeve:'Long sleeve',jersey:'Jersey',hat:'Hat',scarf:'Scarf',pants:'Pants',small:'Pins and small things'};
const SZ={'':'M or L',xs:'XS or youth',s:'S',xl:'XL','2xl':'2XL or bigger'};
const FL={cad:'Robot drawing (CAD)',anniv:'Anniversary',champs:'Champs',pride:'Pride',sponsor:'Sponsor back',event:'Event or volunteer',teamonly:'Team only',worn:'Worn'};
// what the photo index uses, and the price type each one counts as
const PT={shirt:'T-shirt',longsleeve:'Long sleeve',hoodie:'Hoodie',zip:'Zip-up',crewneck:'Crewneck',quarterzip:'Quarter-zip',jacket:'Jacket',polo:'Polo',buttonup:'Button-up',jersey:'Jersey',hat:'Hat',scarf:'Scarf',pants:'Pants',socks:'Socks',other:'Other'};
const COUNTS_AS={zip:'jacket',quarterzip:'jacket',crewneck:'sweater',buttonup:'polo',socks:'small',other:'small'};
const TAG={cad:'CAD',anniv:'anniversary',champs:'champs',pride:'pride',sponsor:'sponsor back',event:'event',teamonly:'team only',worn:'worn',backed:'with back print',noback:'no back print'};

let D=null,M=null;const NAME={};

/* ---------- visitor counts ---------- */
// Put the GoatCounter site code here to turn counting on: https://CODE.goatcounter.com. Empty means nothing is counted.
// No cookies. Skipped for browsers that ask not to be tracked, for localhost, and for anyone who opened the page once with #notme.
const COUNTER='frcmerchguide';
const counts=(()=>{
  let me=false;try{if(location.hash==='#notme'||location.hash==='#countme'){localStorage.setItem('frcguide-notme',location.hash==='#notme'?'1':'');me=true}if(localStorage.getItem('frcguide-notme'))return{on:false,me}}catch{}
  if(!/^[a-z0-9-]+$/.test(COUNTER)||navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return{on:false,me};
  window.goatcounter={no_onload:true,no_events:true};const wait=[],s=document.createElement('script');
  s.async=true;s.src='https://gc.zgo.at/count.js';s.dataset.goatcounter=`https://${COUNTER}.goatcounter.com/count`;s.onload=()=>wait.splice(0).forEach(v=>window.goatcounter.count(v));s.onerror=()=>{wait.length=0;api.send=()=>{}};document.head.append(s);
  const api={on:true,me,send:v=>window.goatcounter.count?window.goatcounter.count(v):wait.push(v)};return api
})();
const once=new Set();
// a page view, or something people did (counted once per visit to the page, so typing doesn't add up)
const seen=(path,title)=>counts.on&&counts.send({path,title});
// Events go out a few at a time, because GoatCounter turns away bursts. Leaving the page sends whatever is left.
const line=[];let pump=0;
const next=()=>{const v=line.shift();if(v)counts.send(v);else{clearInterval(pump);pump=0}};
const did=(name,title)=>{if(!counts.on||once.has(name)||once.size>=200)return;once.add(name);line.push({path:name,title,event:true});if(!pump){next();pump=setInterval(next,400)}};
// Details wait until someone has stopped typing for two seconds, so half-typed numbers aren't counted.
const waiting=new Map();
const settle=(k,f,ms=2000)=>{if(!counts.on)return;clearTimeout(waiting.get(k)?.t);waiting.set(k,{f,t:setTimeout(()=>{waiting.delete(k);f()},ms)})};
const leaving=()=>{for(const[k,w]of[...waiting]){clearTimeout(w.t);waiting.delete(k);w.f()}while(line.length)counts.send(line.shift())};
addEventListener('pagehide',leaving);document.addEventListener('visibilitychange',()=>{if(document.hidden)leaving()});
// how long the page was really on screen
if(counts.on){let on=0;const T=[[30,'30s'],[120,'2m'],[300,'5m'],[900,'15m']],iv=setInterval(()=>{if(document.hidden)return;on+=5;while(T.length&&on>=T[0][0]){const x=T.shift()[1];did('stay/'+x,`Stayed ${x} or longer`)}if(!T.length)clearInterval(iv)},5000)}
// Only team numbers on file are counted, never what was typed.
const known=v=>teams(v).filter(t=>NAME[t]).sort((a,b)=>a-b).join('x');
const tname=id=>teams(id).map(t=>NAME[t]).filter(Boolean).join(' and ');
const bp=(id,c='')=>isTeam(id)?`<a class="bp ${c}" href="#team-${esc(id)}">${esc(id)}</a>`:`<span class="bp ${c}">${esc(String(id).replace(/^event:/,'')||'Other')}</span>`;

/* ---------- prices ---------- */
const item=(team='',type='shirt',o={})=>({team,type,size:'',flags:[],qty:1,own:'',nam:'',buy:'',...o});
// NAM: the traders' own score out of 12. Team scores are for a plain shirt; the rubric adds 1 for hats and polos and 2 for outerwear
const NAM_ADD={hoodie:2,jacket:2,sweater:2,pants:2,hat:1,polo:1};
const one=v=>String(Math.round(v*10)/10);
const namPrice=n=>Math.exp(M.perNam[0]+M.perNam[1]*Math.min(12,n)),NAM_R=1.5;
const teamNam=id=>{const ts=teams(id).sort((a,b)=>a-b),own=M.nam[ts.join('x')];if(own)return own[0];return ts.length>1?Math.max(0,...ts.map(t=>M.nam[t]?M.nam[t][0]+1:0)):0};
const namOf=it=>{if(+it.nam>0)return Math.min(12,+it.nam);if(it.type==='cash'||it.type==='small')return 0;const n=teamNam(it.team);return n?Math.max(1,Math.min(12,n+(NAM_ADD[it.type]||0)+(it.flags.includes('teamonly')?1:0)-(it.flags.includes('worn')?1:0))):0};
function price(it){
  const qty=Math.max(1,+it.qty||1);
  if(it.type==='cash')return{v:Math.max(0,+it.own||0),say:'Cash'};
  if(it.own!==''&&+it.own>=0)return{v:+it.own*qty,say:'Your own price'};
  if(+it.nam>0){const v=namPrice(+it.nam)*qty;return{v,lo:v/NAM_R,hi:v*NAM_R,say:'What things with this score sell for'}}
  const ts=teams(it.team),known=ts.filter(t=>M.team[t]);
  if(!ts.length&&it.type!=='small')return{v:0,none:1,say:'Add a team number, or set your own price'};
  const strength=t=>(M.st||0)*(M.str[t]||0);
  let e=M.base+(M.type[it.type]||0)+(it.size?M.size[it.size]||0:0);
  if(ts.length)e+=Math.max(...ts.map(t=>(M.team[t]?M.team[t][0]:0)+strength(t)));
  if(['hoodie','jacket','sweater'].includes(it.type))known.forEach(t=>e+=M.outer[t]||0);
  const f=[...it.flags];if(ts.length>1){f.push('collab');if(ts.includes('1678'))f.push('citruscollab')}
  f.forEach(x=>e+=M.flag[x]||0);
  const real=M.adj[[...ts].sort().join('x')+'|'+it.type+'|'+(f.includes('cad')?1:0)];if(real)e+=real[0];
  const sales=Math.max(0,...known.map(t=>M.team[t][1])),trades=Math.max(0,...known.map(t=>M.team[t][2]));
  const R=M.spread,r=sales>=3?R[0]:sales||trades>=5?R[1]:known.length?R[2]:R[3];
  let v=Math.exp(e);if(+it.buy>0&&+it.buy<v)return{v:+it.buy*qty,say:'Held to the price of buying it new'};
  const based=known.length?`Based on ${plural(sales,'sale')} and ${plural(trades,'traded item')} from this team`:ts.length?teamNam(it.team)?'No sales or trades yet, so this goes by its NAM':'Nothing on this team yet, so this is a rough guess':'Average for small things';
  return{v:v*qty,lo:v*qty/r,hi:v*qty*r,say:based+(real?`, ${real[1]===1?'one':real[1]} of them this kind of item`:'')}
}
const total=l=>l.reduce((a,i)=>a+price(i).v,0);
const range=p=>p.lo?`$${nice(p.lo)} to $${nice(p.hi)}`:usd(p.v);

/* ---------- photos ---------- */
const crop=p=>{const[W,H]=D.sheets[p.s-1];return`data-s="${p.s}" style="--r:${(p.w/p.h).toFixed(3)};background-size:${(100*W/p.w).toFixed(2)}% ${(100*H/p.h).toFixed(2)}%;background-position:${W>p.w?(100*p.x/(W-p.w)).toFixed(2):0}% ${H>p.h?(100*p.y/(H-p.h)).toFixed(2):0}%"`};
const what=p=>PT[p.type]+(p.cad?', robot drawing':'')+(p.year?', '+p.year:'');
const alt=p=>`${p.team} ${PT[p.type]}${p.words?': '+p.words:''}`;
const pic=p=>`<i class="crop" role="img" aria-label="${esc(alt(p))}" ${crop(p)}></i>`;
const ph=p=>`<button type="button" class="ph" data-p="${p.i}" style="--r:${(p.w/p.h).toFixed(3)}">${pic(p)}<span><b>${esc(p.team)}</b> ${esc(tname(p.team))}<br>${esc(what(p))}</span></button>`;
// Photos live in their own repo, frc-merch-photos, next to this site. The checks add to it without touching the site.
const PHOTOS='../frc-merch-photos/',NOPICS='The photos didn’t load. Reload the page to try again.',picCount=a=>D.noPics?'Photos didn’t load':plural(a.length,'photo');
const eye=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const c=e.target;c.style.backgroundImage=`url(${PHOTOS}p/${c.dataset.s.padStart(3,'0')}.jpg)`;eye.unobserve(c)}),{rootMargin:'400px'});
const lazy=r=>all('.crop[data-s]',r).forEach(c=>c.style.backgroundImage||eye.observe(c));
function openPhoto(p){
  did('photo-opened','Opened a photo');did('photo/'+p.code,`Photo: ${p.team} ${what(p)}`);
  const sold=D.sales.filter(s=>s.code===p.code);
  $('dlg').innerHTML=`<button class="xx" type="button" data-close aria-label="Close">×</button><div class="dp">${pic(p)}</div>
  <div class="dx"><h2 id="d-h">${esc(p.team)} ${esc(tname(p.team))}</h2><p><b>${esc(what(p))}</b>${p.words?'. '+esc(p.words[0].toUpperCase()+p.words.slice(1)):''}.</p>
  ${sold.map(s=>`<p>Sold for <b>${usd(s.price)}</b>${s.size==='OS'?', one size':s.size?', size '+esc(s.size):''}, ${when(s.month)}.</p>`).join('')}
  <p><small>Photo: ${esc(D.credits[p.src][0])}</small></p>
  <div class="acts">${isTeam(p.team)?`<button class="btn" type="button" data-put="give" data-from="${p.i}">I would give this</button><button class="btn" type="button" data-put="get" data-from="${p.i}">I would get this</button>${p.year&&p.type!=='other'?`<a class="btn alt" href="#${esc(itemLink({team:p.team,year:p.year,type:COUNTS_AS[p.type]||p.type,flags:p.cad?['cad']:[]}))}">Look up this item</a>`:''}<a class="btn alt" href="#team-${esc(p.team)}">More from ${esc(p.team)}</a>`:''}</div></div>`;
  if(!$('dlg').open)$('dlg').showModal();lazy($('dlg'))
}
let hush;const toast=t=>{$('say').textContent=t;$('say').hidden=false;clearTimeout(hush);hush=setTimeout(()=>$('say').hidden=true,3500)};

const copyText=async(t,ok,then)=>{try{await navigator.clipboard.writeText(t)}catch{return toast('Copying was blocked by the browser.')}then?.();toast(ok)};

/* ---------- lists used on several pages ---------- */
const saleRow=s=>`<li>${bp(s.team)}<div>${s.photo!=null?`<button type="button" class="lk" data-p="${s.photo}">${esc(s.item)}</button>`:`<b>${esc(s.item)}</b>`}<small>${esc([s.size==='OS'?'One size':s.size?'Size '+s.size:'',when(s.month)].filter(Boolean).join(', '))}</small></div><strong>${usd(s.price)}</strong></li>`;
const thing=(x,c)=>{const[t,ty,size,year,tags,q]=x;return`<p>${bp(t==='none'||t==='?'?'':t,c)} ${esc([year,TY[ty]?TY[ty].replace('Jacket or zip-up','Jacket').replace('Pins and small things','Small thing'):'Item'].filter(Boolean).join(' '))}${esc([size&&size!=='?'?' '+size:'',...(tags||[]).map(g=>', '+(TAG[g]||g))].join(''))}${q>1?` ×${+q}`:''}</p>`};
const tradeRow=t=>`<li><div>${t.a.map(x=>thing(x,'')).join('')}${t.ca?`<p><b>${usd(t.ca)}</b> cash</p>`:''}</div><div>${t.b.map(x=>thing(x,'b')).join('')}${t.cb?`<p><b>${usd(t.cb)}</b> cash</p>`:''}</div><small>${t.year>THIS?`Agreed, hand-over in ${t.year}`:t.year}</small></li>`;
const has=id=>{const ts=teams(id);return x=>{const a=teams(x);return ts.every(t=>a.includes(t))}};
const bars=rows=>{const top=Math.max(...rows.map(r=>r.hi))*1.04;return rows.map(r=>`<div class="vr"><b>${esc(r.name)}</b><em>${r.text}</em><div class="tr"><i style="left:${100*r.lo/top}%;width:${100*(r.hi-r.lo)/top}%"></i><u style="left:${100*r.v/top}%"></u></div><small>${esc(r.note)}</small></div>`).join('')};

/* ---------- home ---------- */
const wantRow=(w,i,top)=>`<a class="wr" href="#team-${esc(w[0])}"><b class="bp">${esc(w[0])}</b><span>${esc(tname(w[0]))}</span><em>${w[1]}</em><i style="width:${100*w[1]/top}%"></i></a>`;
let wantN=10;
function drawWant(){$('want').innerHTML=D.wanted.slice(0,wantN).map((w,i)=>wantRow(w,i,D.wanted[0][1])).join('');$('want-more').hidden=wantN>=D.wanted.length}
function home(){
  $('quick').innerHTML=D.wanted.slice(0,6).map(w=>bp(w[0])).join('');
  $('want-p').textContent=`How many of ${D.n.wishlists} posted wishlists ask for something from the team.`;
  drawWant();
  const by={};D.sales.forEach(s=>(by[s.cad&&s.type==='shirt'?'cad':s.type]??=[]).push(s.price));
  const q=(a,f)=>{const i=(a.length-1)*f,l=Math.floor(i);return a[l]+(a[Math.min(l+1,a.length-1)]-a[l])*(i-l)};
  $('types').innerHTML=bars(Object.entries(by).filter(x=>x[1].length>=5).map(([k,a])=>{a.sort((x,y)=>x-y);const lo=q(a,.25),v=q(a,.5),hi=q(a,.75);return{name:k==='cad'?'T-shirt with a robot drawing':TY[k],lo,v,hi,text:usd(v),note:`${usd(lo)} to ${usd(hi)}, ${plural(a.length,'sale')}`}}).sort((x,y)=>y.v-x.v));
  $('tops').innerHTML=D.sales.filter(s=>s.photo!=null).sort((x,y)=>y.price-x.price).slice(0,8).map(s=>{const p=D.photos[s.photo],r=p.w/p.h;return`<button type="button" class="top" data-p="${s.photo}"><span class="fr"><i class="crop" role="img" aria-label="${esc(alt(p))}" ${crop(p).replace('style="',`style="width:min(100%,${Math.round(210*r)}px);`)}></i></span><span class="big">${usd(s.price)}</span><span><b>${esc(s.team)} ${esc(tname(s.team))}</b><br><small>${esc(s.item)}, ${when(s.month)}</small></span></button>`}).join('');
  if(D.noPics)$('tops').innerHTML=`<p>${NOPICS}</p>`;
  lazy($('tops'));
  const A=M.auctions,top=Math.max(...A.map(a=>a[3]));
  $('drop').innerHTML=A.map(([m,note,n,v])=>`<span>${esc(m)}${note?`<small>${esc(note)}</small>`:''}</span><div><i class="${note?'dn':''}" style="width:${100*v/top}%"></i></div><b>${usd(v)}</b>`).join('')
}
function wall(){
  const w=D.wall,img=$('wall').querySelector('img');
  const at=e=>{const b=img.getBoundingClientRect(),k=Math.max(b.width/w.w,b.height/w.h),x=(e.clientX-b.left)/k,y=(e.clientY-b.top)/k,c=Math.floor(x/(w.w/w.c)),r=Math.floor(y/(w.h/w.r));return{t:w.t[r*w.c+c],x:e.clientX-b.left,y:e.clientY-b.top}};
  $('wall').onpointermove=e=>{const a=at(e),n=$('wall-n');n.hidden=!a.t;if(!a.t)return;n.textContent=a.t;n.style.left=Math.max(40,Math.min(a.x,img.clientWidth-40))+'px';n.style.top=Math.max(50,a.y)+'px'};
  $('wall').onpointerleave=()=>$('wall-n').hidden=true;
  $('wall').onclick=e=>{const a=at(e);if(a.t){did('found/wall','Opened a team from the photo wall');location.hash='team-'+a.t}}
}

// a few lines to paste in a chat, set by the team or item page on screen
let sum='';
const summary=(name,rows,sales,hash,each)=>[name,...rows.map(r=>`${rows.length>1?r.name+': p':'P'}robably worth ${range(r)}`),sales.length?'Sold for '+sales.slice(0,3).map(s=>`${usd(s.price)} (${[each&&(teams(s.team).length>1?s.team+' ':'')+s.item,s.size,when(s.month)].filter(Boolean).join(', ')})`).join(', '):'No sales on record',PAGE()+'#'+hash].join('\n');
const copySum='<button class="btn alt" type="button" data-sum>Copy as text</button>';

// a collab of three or four teams has to fit its column too
const numFit=id=>id.length>5?`font-size:min(clamp(40px,8vw,92px),${(118/id.length).toFixed(2)}cqi)`:'';

/* ---------- one team ---------- */
function team(id){
  const mine=has(id),ts=teams(id),photos=D.photos.filter(p=>mine(p.team)),sales=D.sales.filter(s=>mine(s.team)),trades=D.trades.filter(t=>[...t.a,...t.b].some(x=>mine(x[0])));
  const nm=M.nam[ts.slice().sort((a,b)=>a-b).join('x')],older=Math.max(0,...ts.map(t=>M.team[t]?M.team[t][1]:0))>sales.length;
  const w=D.wanted.findIndex(x=>x[0]===id),name=tname(id),kinds=new Set(['shirt','hoodie']);
  photos.forEach(p=>kinds.add(COUNTS_AS[p.type]||p.type));sales.forEach(s=>kinds.add(s.type));trades.forEach(t=>[...t.a,...t.b].forEach(x=>mine(x[0])&&TY[x[1]]&&kinds.add(x[1])));
  const rows=[];for(const k in TY)if(kinds.has(k)&&k!=='small'){const p=price(item(id,k));rows.push({name:TY[k],...p});if(k==='shirt'&&(photos.some(x=>x.cad)||sales.some(s=>s.cad)))rows.push({name:'T-shirt with a robot drawing',...price(item(id,k,{flags:['cad']}))})}
  const nick=(name.toLowerCase().match(/[a-z]{4,}/g)||[]).filter(x=>x!=="team"&&x!=="robotics"),fit=p=>(p.team===id?3:0)+(p.type==="shirt"?2:0)+(p.w>p.h?1:0)+(p.cad?0:.5)+(p.words.includes(ts[0])||nick.some(x=>p.words.toLowerCase().includes(x))?3:0);
  const face=photos.slice().sort((a,b)=>fit(b)-fit(a))[0],chips=itemChips(id);
  $('v-team').innerHTML=`<div class="band red"><div class="th"><div><h1 tabindex="-1"><span class="num" style="${numFit(id)}">${esc(id)}</span><br>${esc(name||'No name on file')}</h1>
  <p>${w>=0?`On ${D.wanted[w][1]} of ${D.n.wishlists} wishlists${w<20?`, number ${w+1} of all teams`:''}.`:`At most 1 of ${D.n.wishlists} wishlists asks for it.`} ${picCount(photos)}, ${plural(sales.length,'sale')} and ${plural(trades.length,'trade')} here.${nm?` Traders score its plain shirt <a href="#nam">NAM ${one(nm[0])}</a>.`:''}</p>
  <form class="find" data-find><label for="q2">Look up something else<input id="q2" list="names" autocomplete="off" placeholder="2910 2023 CAD" enterkeyhint="search"></label><button class="btn">Look up</button></form></div>
  ${face?`<button type="button" data-p="${face.i}">${pic(face)}</button>`:''}</div></div>
  ${chips?`<div class="band mat"><h2>Pick one item</h2>${chips}</div>`:''}
  <div class="band two"><div><h2>What it is probably worth</h2><p>Size M or L, in good shape, at prices from late 2026. The bar is the likely range and the mark is the best guess.</p><div>${bars(rows.map(r=>({...r,text:range(r),note:r.say})))}</div><div class="acts"><button class="btn" type="button" data-use="${esc(id)}">Check a trade with ${esc(id)}</button><a class="btn alt" href="#when" data-when="${esc(id)}">When to trade it</a>${copySum}</div></div>
  <div><h2>What it sold for</h2>${sales.length?`<ul class="sl" style="grid-template-columns:minmax(0,1fr)">${sales.slice().sort((a,b)=>b.month.localeCompare(a.month)||b.price-a.price).slice(0,14).map(saleRow).join('')}</ul>${sales.length>14?`<div class="acts"><a class="btn alt" href="#sales" data-sales="${esc(id)}">See all ${sales.length} sales</a></div>`:''}`:'<p>No sales of this team on record yet.</p>'}${older?'<p><small>Some sales count towards the price but are not listed here, such as those from before 2025.</small></p>':''}</div></div>
  ${photos.length?`<div class="band mat"><h2>${plural(photos.length,'photo')}</h2><div class="gal">${photos.map(ph).join('')}</div></div>`:''}
  ${trades.length?`<div class="band"><h2>What it was traded for</h2><p>Red is one side, blue is the other. Newest first.</p><ul class="tl">${trades.slice(0,40).map(tradeRow).join('')}</ul>${trades.length>40?`<div class="acts"><a class="btn alt" href="#sales" data-sales="${esc(id)}" data-trades>See all ${trades.length} trades</a></div>`:''}</div>`:''}`;
  sum=summary(`${id} ${name}`.trim(),rows,sales.slice().sort((a,b)=>b.month.localeCompare(a.month)||b.price-a.price),'team-'+id,1);lazy($('v-team'));document.title=`${id} ${name} merch, FRC merch guide`
}

/* ---------- one item, such as 2910 2023 CAD ---------- */
// An item is a team plus any of: year, type, kinds (FLAG), size and design words. Its link is #item-2910-2023-cad-shirt
const FLAG={cad:/\bcad\b|robot (line )?drawing/,anniv:/anniv|\b\d+yr\b/,champs:/champ|einstein/,pride:/pride|\btrans\b|rainbow/,sponsor:/sponsor/,event:/\bevent|volunteer|regional|district/};
const SAY={shirt:'shirt',shirts:'shirt',tshirt:'shirt',tshirts:'shirt',tee:'shirt',tees:'shirt',hoodie:'hoodie',hoodies:'hoodie',hoody:'hoodie',pullover:'hoodie',jacket:'jacket',jackets:'jacket',zip:'jacket',zipup:'jacket',quarterzip:'jacket',windbreaker:'jacket',crewneck:'sweater',crew:'sweater',sweater:'sweater',sweatshirt:'sweater',polo:'polo',polos:'polo',buttonup:'polo',longsleeve:'longsleeve',jersey:'jersey',hat:'hat',hats:'hat',beanie:'hat',cap:'hat',scarf:'scarf',pants:'pants',pin:'small',pins:'small',button:'small',buttons:'small',small:'small',cad:'!cad',anniv:'!anniv',anniversary:'!anniv',champs:'!champs',champ:'!champs',champion:'!champs',champions:'!champs',championship:'!champs',pride:'!pride',sponsor:'!sponsor',sponsors:'!sponsor',event:'!event',volunteer:'!event',collab:'!collab',collabs:'!collab'};
const SIZE={xs:'xs',youth:'xs',s:'s',small:'s',m:'',medium:'',l:'',large:'',xl:'xl','2xl':'2xl',xxl:'2xl','3xl':'2xl'};
const SKIP=new Set(['the','in','of','a','an','and','with','for','from','on','team','frc','merch','size','design','version']);
const plain=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f'’]/g,'').toLowerCase().replace(/\bgray\b/g,'grey').replace(/tie[- ]dye/g,'tiedye').replace(/(1\/4|quarter)[- ]?zip/g,'quarterzip').replace(/zip[- ]up/g,'zipup').replace(/long[- ]sleeves?/g,'longsleeve').replace(/crew[- ]neck/g,'crewneck').replace(/button[- ]up/g,'buttonup').replace(/\bt[- ]shirt/g,'tshirt').replace(/\b(\d{1,2}) ?(?:years?|yrs?|th|st|nd|rd)\b(?: anniversary)?/g,'$1yr');
// one spelling for each search word: hats and hat, tees and T-shirts, hoody and hoodie
const ROOT={tee:'tshirt',hoody:'hoodie',hoodys:'hoodie',pullover:'hoodie',crew:'crewneck'};
const root=w=>{const s=/^[a-z]{2,}[^s]s$/.test(w)?w.slice(0,-1):w;return ROOT[s]||s};
// "team 118" and "frc 118" mean 118
const noTeam=l=>l.filter((w,i)=>!(/^(team|frc)$/.test(w)&&/^\d/.test(l[i+1]||'')));
// short words have to be whole words, or "hat" would find "hatch"
const plainIn=(w,t)=>/^(hat|cap|pin|tee|xs|s|m|l|xl)$/.test(w)?new RegExp('\\b'+w+'s?\\b').test(t):t.includes(w),wordIn=(w,t)=>plainIn(w,t)||plainIn(root(w),t);
for(const o of[SAY,SIZE,ROOT])Object.setPrototypeOf(o,null);
const isYear=t=>/^\d{4}$/.test(t)&&+t>=1992&&+t<=THIS+2;
function readItem(id,tokens){
  const it={team:id,year:'',type:'',flags:[],size:null,words:[]},name=plain(tname(id)).match(/[a-z0-9]+/g)||[],colour=c=>D.photos.some(p=>p.colour===c);
  tokens.forEach(t=>{
    const s=SAY[t],n=+t;
    if(!it.year&&isYear(t))it.year=t;
    else if(!it.year&&/^\d\d$/.test(t)&&n>=5&&n<=THIS%100+2)it.year='20'+t;
    else if(/^\d{3,5}$/.test(t)&&NAME[t]&&!isYear(t)){if(!teams(it.team).includes(t))it.team+='x'+t}
    else if(t==='small'&&it.size===null)it.size=t;
    else if(s&&s[0]==='!'){if(!it.flags.includes(s.slice(1)))it.flags.push(s.slice(1))}
    else if(s){if(!it.type)it.type=s}
    else if(t in SIZE){if(it.size===null)it.size=t}
    else if(!SKIP.has(t)&&(!name.includes(t)||colour(t))&&!it.words.includes(t))it.words.push(t)
  });
  it.team=teams(it.team).sort((a,b)=>a-b).join('x');
  // people say "2910 2023 CAD" and mean the shirt
  if(!it.type&&it.flags.includes('cad'))it.type='shirt';
  return it
}
const bare=it=>!it.year&&!it.type&&!it.flags.length&&!it.words.length&&it.size===null;
const itemLink=it=>'item-'+[it.team,it.year,...(it.flags||[]),it.type==='small'?'pin':it.type,it.size,...(it.words||[])].filter(Boolean).join('-');
const itemName=it=>[it.year,...it.words.map(w=>w==='tiedye'?'tie-dye':w.replace(/^(\d+)yr$/,'$1 years')),...it.flags.map(f=>f==='cad'?'CAD':f==='anniv'?'anniversary':f),it.type?TY[it.type].replace('Pins and small things','Small thing'):it.year||it.flags.length||it.words.length?'merch':'Any item'].filter(Boolean).join(' ')+(it.size?', size '+(it.size.length>3?it.size:it.size.toUpperCase()):'');
// what someone typed: a link to a team, an item or a photo search. '' if nothing fits
function lookUp(v){
  const text=plain(v).replace(/(\d)([a-z]{3,})/g,(m,n,w)=>w in SAY?n+' '+w:m),lead=text.match(/^\s*(?:(?:frc|team)\s+)*#?(\d{1,5}(?:\s*[x&+\/]\s*\d{1,5})*)(?![\da-z])/),toks=t=>t.match(/[a-z0-9]+/g)||[];
  if(lead){
    let id=lead[1].replace(/\s*[x&+\/]\s*/g,'x'),after=text.slice(lead[0].length).trim(),full=plain(NAME[id]||'');
    if(full&&after.startsWith(full))after=after.slice(full.length);
    let rest=toks(after);
    // "2023 2910 cad": the year came first
    if(isYear(id)){const k=rest.findIndex(t=>/^\d+(x\d+)*$/.test(t)&&!isYear(t)&&NAME[teams(t)[0]]&&t.length>2);if(k>=0){const y=id;id=rest[k];rest.splice(k,1,y)}}
    const it=readItem(id,rest);return bare(it)?'team-'+it.team:itemLink(it)
  }
  const t=toks(text),colours=new Set(D.photos.map(p=>p.colour)),kind=x=>x in SAY||x in SIZE||colours.has(x)||isYear(x)||/^worlds?$/.test(x);
  const whole=find(v);if(whole&&(!t.every(kind)||norm(tname(whole))===norm(v)))return'team-'+whole;
  const num=t.findIndex(x=>/^\d+(x\d+)*$/.test(x)&&!isYear(x)&&x.length>2&&NAME[teams(x)[0]]);
  if(num>=0){const id=t.splice(num,1)[0],it=readItem(id,t);return bare(it)?'team-'+it.team:itemLink(it)}
  // a team name with something around it: try the longest run of words first
  const free=x=>!isYear(x)&&!(x in SAY)&&!(x in SIZE)&&!/^worlds?$/.test(x);
  for(let n=t.length-1;n>0;n--)for(let i=0;i+n<=t.length;i++){const run=t.slice(i,i+n);if(/^\d/.test(run[0])||run.every(x=>colours.has(x))||!run.some(x=>free(x)&&!SKIP.has(x)&&x.length>3))continue;const id=find(run.join(' '));if(id&&/\D/.test(run.join(''))){const it=readItem(id,[...t.slice(0,i),...t.slice(i+n)]);return bare(it)?'team-'+id:itemLink(it)}}
  // a design name on its own, such as "juice in the bot"
  const w=t.filter(x=>!SKIP.has(x));if(!w.length)return'';
  const hit=D.photos.filter(p=>w.every(x=>inText(x==='shirt'||x==='shirts'?'tshirt':root(x),p.text+' '+(isTeam(p.team)?'':plain(p.team)+' ')+p.year+' '+plain(PT[p.type])+(p.cad?' cad':'')))),ids=new Set(hit.map(p=>p.team));
  if(ids.size===1&&isTeam(hit[0].team))return itemLink(readItem(hit[0].team,w));
  if(ids.size){$('p-q').value=v.trim().toLowerCase();$('p-t').value=$('p-c').value='';$('p-cad').checked=false;shown=48;drawPhotos();notePhotos();return found.length?'photos':''}
  return''
}
const inText=(w,t)=>new RegExp('\\b'+w+(/^\d+$/.test(w)?'(?!\\d)':'')).test(t);
// 2: it is this item. 1: one thing is not on record, so it could be. 0: it is something else
function fits(it,x){
  const want=teams(it.team),have=teams(x.team);let open=0;
  if(!want.every(t=>have.includes(t))||it.type&&x.type!==it.type)return 0;
  if(it.flags.includes('collab')?have.length<2:have.length>want.length&&!it.words.length)if(it.flags.includes('collab'))return 0;else open++;
  if(it.year){if(!x.years.length)open++;else if(!x.years.includes(it.year))return 0}
  for(const f of it.flags){if(f==='collab')continue;const y=x.is(f);if(y===null)open++;else if(!y)return 0}
  for(const w of it.words){if(x.text===null){if(/^\d+yr$/.test(w)?!x.is('anniv'):!it.year&&!it.flags.length)return 0;open++;break}if(!inText(w,x.text))return 0}
  return open>1?0:open?1:2
}
const photoFacts=p=>({team:p.team,type:COUNTS_AS[p.type]||p.type,years:p.year?[p.year]:[],text:p.text,is:f=>f==='cad'?!!p.cad:FLAG[f].test(p.text)});
const saleFacts=s=>{const p=s.photo!=null?D.photos[s.photo]:null,text=plain(s.item)+(p?' '+p.text:''),y=(s.item.match(/\b(19|20)\d\d\b/g)||[]);
  return{team:s.team,type:s.type,years:y.length?y:p&&p.year?[p.year]:[],text,is:f=>f==='cad'?s.cad||p&&p.cad?true:p||FLAG.sponsor.test(text)?false:null:FLAG[f].test(text)}};
const tradeFacts=x=>({team:x[0],type:x[1],years:x[3]?[x[3]]:[],text:null,is:f=>x[4].includes(f)?true:f==='cad'&&x[4].includes('sponsor')?false:null});
const split=(l,f)=>{const a=[[],[],[]];l.forEach(x=>a[f(x)].push(x));return[a[2],a[1]]};
// the separate items we know of from one team, newest first
function itemsOf(id){
  const by={},same=t=>teams(t).sort().join('x')===teams(id).sort().join('x');
  const add=(x,cad)=>{if(!same(x.team)||x.years.length!==1||!TY[x.type]||x.type==='small')return;const it={team:id,year:x.years[0],type:x.type,flags:cad?['cad']:[]};(by[itemLink(it)]??={it,n:0}).n++};
  D.photos.forEach(p=>add(photoFacts(p),p.cad));D.sales.forEach(s=>add(saleFacts(s),s.cad));D.trades.forEach(t=>[...t.a,...t.b].forEach(x=>add(tradeFacts(x),x[4].includes('cad'))));
  return Object.entries(by).sort((a,b)=>b[1].it.year-a[1].it.year||b[1].n-a[1].n||a[0].localeCompare(b[0]))
}
const itemChips=(id,now)=>{const l=itemsOf(id).filter(x=>x[0]!==now);return l.length?`<div class="chips">${l.map(([h,{it}])=>`<a href="#${esc(h)}">${esc(itemName({...it,words:[],size:null}))}</a>`).join('')}</div>`:''};
function drawItem(it){
  const id=it.team,name=tname(id),label=itemName(it),flags=it.flags.filter(f=>FL[f]),size=it.size?SIZE[it.size]:'',newest=(a,b)=>b.month.localeCompare(a.month)||b.price-a.price;
  const[photos,photos2]=split(D.photos,p=>fits(it,photoFacts(p))),[sales,sales2]=split(D.sales,s=>fits(it,saleFacts(s))).map(l=>l.sort(newest)),[trades,trades2]=split(D.trades,t=>Math.max(...[...t.a,...t.b].map(x=>fits(it,tradeFacts(x)))));
  const kinds=it.type?[it.type]:Object.keys(TY).filter(k=>k!=='small'&&(photos.some(p=>photoFacts(p).type===k)||sales.some(s=>s.type===k)||trades.some(t=>[...t.a,...t.b].some(x=>x[1]===k&&fits(it,tradeFacts(x))===2))));
  const rows=(kinds.length?kinds:['shirt']).map(k=>{const p=price(item(id,k,{flags,size}));return{name:TY[k]+(flags.includes('cad')?' with a robot drawing':''),...p,text:range(p),note:p.say}}).filter(r=>r.hi);
  const face=(photos.length?photos:photos2)[0],none=!photos.length&&!sales.length&&!trades.length,loose=[it.year&&'year',it.words.length&&'design'].filter(Boolean),as=`data-t="${it.type||kinds[0]||'shirt'}" data-f="${flags.join(',')}" data-z="${size}"`,chips=itemChips(id,itemLink({...it,size:null}));
  const list=(a,n)=>`<ul class="sl" style="grid-template-columns:minmax(0,1fr)">${a.slice(0,n).map(saleRow).join('')}</ul>${a.length>n?`<p><small>Newest ${n} of ${a.length}.</small></p>`:''}`,tlist=a=>`<ul class="tl">${a.slice(0,20).map(tradeRow).join('')}</ul>${a.length>20?`<p><small>Newest 20 of ${a.length}.</small></p>`:''}`;
  const could='One thing is different or not on record for these, such as the year, the robot drawing or a second team.';
  $('v-item').innerHTML=`<div class="band red"><div class="th"><div><h1 tabindex="-1"><span class="num" style="${numFit(id)}">${esc(id)}</span><br>${esc(label).replace('T-shirt','<span style="white-space:nowrap">T-shirt</span>')}</h1>
  <p>${name?`<a href="#team-${esc(id)}">${esc(name)}</a>. `:''}${none?'Nothing on record that is surely this item.':`${picCount(photos)}, ${plural(sales.length,'sale')} and ${plural(trades.length,'trade')} of this item.`}${none&&(photos2.length||sales2.length||trades2.length)?' Some things below could be it.':''}</p>
  <form class="find" data-find><label for="q3">Look up something else<input id="q3" list="names" autocomplete="off" placeholder="2910 2023 CAD" enterkeyhint="search"></label><button class="btn">Look up</button></form></div>
  ${face?`<button type="button" data-p="${face.i}">${pic(face)}</button>`:''}</div></div>
  <div class="band two"><div><h2>What it sold for</h2>${sales.length?list(sales,14):'<p>No sale on record that is surely this item.</p>'}${sales2.length?`<h3 style="margin-top:28px">Could be the same item</h3><p>${could}</p>${list(sales2,10)}`:''}</div>
  <div><h2>What it is probably worth</h2><p>Size ${SZ[size]}, in good shape, at prices from late 2026.${loose.length?` This goes by the team and the kind of item. The ${loose.join(' and ')} ${loose.length>1?'are':'is'} not part of it, so trust a real sale of the same item more.`:''}</p>${rows.length?`<div>${bars(rows)}</div>`:'<p>There is no estimate for this kind of item.</p>'}
  <div class="acts"><button class="btn" type="button" data-use="${esc(id)}" ${as}>Check a trade with this</button><a class="btn alt" href="#when" data-when="${esc(id)}" ${as}>When to trade it</a>${copySum}</div></div></div>
  ${photos.length||photos2.length?`<div class="band mat">${photos.length?`<h2>${plural(photos.length,'photo')}</h2><div class="gal">${photos.map(ph).join('')}</div>`:''}${photos2.length?`<h2${photos.length?' style="margin-top:36px"':''}>Photos that could be it</h2><p>${could}</p><div class="gal">${photos2.map(ph).join('')}</div>`:''}</div>`:''}
  ${trades.length||trades2.length?`<div class="band">${trades.length?`<h2>What it was traded for</h2><p>Red is one side, blue is the other. Newest first.</p>${tlist(trades)}`:''}${trades2.length?`<h2${trades.length?' style="margin-top:36px"':''}>Trades that could be it</h2><p>Traders often leave out the year or the design. Red is one side, blue is the other.</p>${tlist(trades2)}`:''}</div>`:''}
  <div class="band mat"><h2>More from ${esc(id)}</h2>${chips}<div class="acts"><a class="btn" href="#team-${esc(id)}">Everything from ${esc(id)}</a></div></div>`;
  sum=summary(`${id} ${label}`,rows,sales,itemLink(it));lazy($('v-item'));document.title=`${id} ${label}, FRC merch guide`
}

/* ---------- trade checker ---------- */
const copyOf=x=>JSON.parse(JSON.stringify(x));
const BLANK=JSON.stringify(item());
const EXAMPLE={give:[item('118'),item('4414')],get:[item('1678','hoodie')]};
let S=copyOf(EXAMPLE),old=null;const KEY='frcguide-trade';
// A trade as a link: #trade?give=118-shirt-cad_cash-20&get=1678-hoodie-xl. Reading one keeps only what the checker knows.
const PAGE=()=>location.origin+location.pathname,AMOUNT={own:/^own(\d{1,7}(?:\.\d{1,2})?)$/,nam:/^nam(\d{1,2}(?:\.\d{1,2})?)$/,buy:/^buy(\d{1,7}(?:\.\d{1,2})?)$/};
const cents=v=>Math.round(100*Math.max(0,Math.min(9999999,+v||0)))/100;
const packItem=it=>it.type==='cash'?'cash-'+cents(it.own):[teams(it.team).filter(t=>t.length<6).slice(0,10).join('x')||'any',it.type,...it.flags,it.size,it.qty>1?'x'+it.qty:'',...['own','nam','buy'].map(k=>it[k]!==''&&it[k]!=null&&+it[k]>=0?k+cents(it[k]):'')].filter(Boolean).join('-');
const tradeLink=()=>`${PAGE()}#trade?give=${S.give.map(packItem).join('_')}&get=${S.get.map(packItem).join('_')}`;
function readTrade(q){
  const side=n=>{const l=(q.match(new RegExp('(?:^|&)'+n+'=([^&]*)'))||[])[1];if(!l)return[];return l.split('_').slice(0,20).map(t=>{
    const[id,type,...rest]=t.split('-');
    if(id==='cash')return/^\d{1,7}(\.\d{1,2})?$/.test(type)?item('','cash',{own:type}):null;
    if(id!=='any'&&!/^\d{1,5}(x\d{1,5}){0,9}$/.test(id)||!Object.hasOwn(TY,type))return null;
    const it=item(id==='any'?'':id,type);
    for(const r of rest){
      if(Object.hasOwn(FL,r)){if(!it.flags.includes(r))it.flags.push(r)}
      else if(Object.hasOwn(SZ,r))it.size=r;
      else if(/^x\d{1,2}$/.test(r))it.qty=Math.max(1,Math.min(20,+r.slice(1)));
      else for(const k in AMOUNT){const m=r.match(AMOUNT[k]);if(m)it[k]=m[1]}
    }
    return it})};
  const give=side('give'),get=side('get');return give.length+get.length&&![...give,...get].includes(null)?{give,get}:null
}
function openTrade(q){
  try{q=decodeURIComponent(q)}catch{}
  const t=readTrade(q);if(!t)return toast('That trade link is cut off or broken.');
  did('trade-link-opened','Opened a shared trade');
  if(JSON.stringify(t)!==JSON.stringify(S)){old=copyOf(S);$('undo').disabled=false;S=t;toast('Opened a shared trade. Undo brings yours back.')}
  skipKeys();drawTrade()
}
const okState=s=>s&&Array.isArray(s.give)&&Array.isArray(s.get);
try{const s=JSON.parse(localStorage.getItem(KEY));if(okState(s))S=s}catch{}
const opts=(o,v)=>Object.entries(o).map(([k,n])=>`<option value="${k}"${k===v?' selected':''}>${n}</option>`).join('');
function side(n){
  $(n).innerHTML=S[n].map((it,i)=>{const id=`${n}-${i}`;
    if(it.type==='cash')return`<div class="it" data-i="${i}"><label for="${id}-own">Cash in dollars<input id="${id}-own" data-k="own" type="number" min="0" step="1" inputmode="numeric" value="${esc(it.own)}"></label><div class="v"><b data-v></b><button class="lk" type="button" data-x>Remove</button></div></div>`;
    return`<div class="it" data-i="${i}"><div class="two2"><label for="${id}-team">Team<input class="t" id="${id}-team" data-k="team" list="names" autocomplete="off" placeholder="118" value="${esc(it.team)}"></label><label for="${id}-type">Item<select id="${id}-type" data-k="type">${opts(TY,it.type)}</select></label></div>
    <small data-n></small><div class="chips" role="group" aria-label="What kind">${Object.entries(FL).map(([k,t])=>`<button type="button" data-f="${k}" aria-pressed="${it.flags.includes(k)}">${t}</button>`).join('')}</div>
    <details${it.size||it.qty>1||it.own!==''||+it.nam>0||it.buy?' open':''}><summary>Size, number, NAM, own price</summary><div class="fil" style="margin-top:4px"><label for="${id}-size">Size<select id="${id}-size" data-k="size">${opts(SZ,it.size)}</select></label><label for="${id}-qty">How many<input id="${id}-qty" data-k="qty" type="number" min="1" max="20" inputmode="numeric" value="${esc(it.qty)}"></label><label for="${id}-nam">Go by a NAM score<input id="${id}-nam" data-k="nam" type="number" min="1" max="12" step="0.5" inputmode="decimal" value="${esc(it.nam||'')}"></label><label for="${id}-own">Your own price<input id="${id}-own" data-k="own" type="number" min="0" step="1" inputmode="numeric" value="${esc(it.own)}"></label><label for="${id}-buy">Still sold new for<input id="${id}-buy" data-k="buy" type="number" min="0" step="1" inputmode="numeric" value="${esc(it.buy)}"></label></div></details>
    <div class="v"><b data-v></b><button class="lk" type="button" data-x>Remove</button><small data-c style="flex-basis:100%"></small></div></div>`}).join('')||'<p>Nothing here yet.</p>'
}
function judge(){
  const a=total(S.give),b=total(S.get),gap=[...S.give,...S.get].some(i=>price(i).none);
  if(!S.give.length||!S.get.length||!a||!b)return['Can’t tell yet',gap?'One item has no team number or price.':'Put something on both sides.'];
  if(gap)return['Can’t tell yet','One item has no team number or price, so the totals are incomplete.'];
  const r=b/a,d=usd(Math.abs(b-a));
  return[r>1.6?'Great for you':r>1.25?'Good for you':r>=.8?'Looks fair':r>=.62?'You give a bit more':'You give a lot more',
    r>=.8&&r<=1.25?`${Math.round(Math.abs(b-a))?`About ${d} apart, which`:'Even, and any gap'} is well inside the usual error.`:`About ${d} in ${b>a?'your':'their'} favour. ${r>1.6||r<.62?'That is a big gap, but look at the real sales below before you decide.':'That could still be the usual error.'}`]
}
// what would close the gap: cash, or plain shirts from wanted teams that are worth about as much
function evenOut(){
  const a=total(S.give),b=total(S.get),r=b/a;if(!a||!b||[...S.give,...S.get].some(i=>price(i).none)||r>=.8&&r<=1.25)return null;
  const gap=Math.abs(b-a),have=new Set([...S.give,...S.get].flatMap(i=>teams(i.team)));
  return{n:b>a?'give':'get',cash:nice(gap),like:D.wanted.map(w=>w[0]).filter(t=>/^\d+$/.test(t)&&!have.has(t)&&Math.abs(price(item(t)).v/gap-1)<.12).slice(0,3)}
}
function drawEven(){
  const e=evenOut();$('even').hidden=!e;if(!e)return;const l=e.like.map(t=>bp(t));
  $('even-p').innerHTML=`About ${usd(e.cash)} more on ${e.n==='give'?'your':'their'} side would even it out.${l.length?` A plain T-shirt from ${l.length>1?l.slice(0,-1).join(', ')+' or '+l[l.length-1]:l[0]} is worth about that much.`:''}`;
  $('even-b').textContent=`Add ${usd(e.cash)} cash to ${e.n==='give'?'your':'their'} side`
}
function nums(){
  for(const n of['give','get']){
    all('.it',$(n)).forEach((el,i)=>{const it=S[n][i],p=price(it),c=el.querySelector('[data-c]'),m=el.querySelector('[data-n]');el.querySelector('[data-v]').textContent=p.none?'?':usd(p.v);const nn=namOf(it);if(c)c.textContent=(p.lo?range(p)+'. ':'')+(nn?`NAM ${+it.nam>0?'':'about '}${one(nn)}. `:'')+p.say;if(m)m.textContent=tname(it.team)||(teams(it.team).length?'No name on file for this number':'Use 1678x2910 for a collab')});
    $(n+'-t').textContent=usd(total(S[n]))
  }
  const[v,w]=judge();$('verdict').textContent=v;$('why').textContent=w;
  $('bal-a').style.flexGrow=total(S.give)||.001;$('bal-b').style.flexGrow=total(S.get)||.001;
  drawEven();
  const ts=new Set([...S.give,...S.get].flatMap(i=>teams(i.team))),c=D.sales.filter(s=>teams(s.team).some(t=>ts.has(t))).sort((x,y)=>y.month.localeCompare(x.month)||y.price-x.price);
  $('comp-p').textContent=c.length?`${plural(c.length,'sale')}${c.length>30?', newest 30 shown':', newest first'}.`:'No sales for these teams on record yet, so the estimate leans on trades and NAM.';
  $('comp').innerHTML=c.slice(0,30).map(saleRow).join('');
  try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}
}
const drawTrade=()=>{side('give');side('get');nums()};
// Counts each item someone puts in, on its own. Not counted: the example, items left from last time, cash amounts, own prices.
const tradeKeys=()=>['give','get'].flatMap(n=>S[n].flatMap(it=>{
  if(it.type==='cash')return[[`trade/${n}/cash`,`Trade: ${n} cash`]];const t=known(it.team);if(!t)return[];
  return[[`trade/${n}/${t}/${[it.type,...it.flags.slice().sort()].join('+')}`,`Trade: ${n} ${t} ${TY[it.type]}${it.flags.map(f=>', '+TAG[f]).join('')}`],...(it.size?[[`trade/size/${it.size}`,'Trade: size '+SZ[it.size]]]:[]),...(it.own!==''?[['trade/used/own-price','Trade: set an own price']]:[]),...(+it.nam>0?[['trade/used/nam','Trade: went by a NAM score']]:[]),...(it.buy?[['trade/used/new-price','Trade: set a price for buying it new']]:[])]}));
const oldKeys=new Set(); // filled in load(), once team numbers are known
const skipKeys=()=>tradeKeys().forEach(k=>oldKeys.add(k[0]));
// The whole trade is counted once it has sat unchanged for 15 seconds, is copied, or the page is left
const wholeTrade=()=>{if(!D||!tradeKeys().some(k=>!oldKeys.has(k[0])))return;const sd=n=>S[n].map(it=>it.type==='cash'?['cash','cash']:known(it.team)&&[[known(it.team),it.type,...it.flags.slice().sort()].join('+')+(it.qty>1?'*'+it.qty:''),`${it.qty>1?it.qty+' ':''}${known(it.team)} ${TY[it.type]}`]).filter(Boolean).sort((a,b)=>a[0]<b[0]?-1:1).slice(0,8),a=sd('give'),b=sd('get');
  if(a.length&&b.length)did(`trade/whole/${a.map(x=>x[0]).join(',')}/for/${b.map(x=>x[0]).join(',')}`,`Whole trade: ${a.map(x=>x[1]).join(' and ')} for ${b.map(x=>x[1]).join(' and ')}`)};
const noteTrade=()=>{settle('whole',wholeTrade,15000);settle('trade',()=>{if(!D)return;const l=tradeKeys().filter(k=>!oldKeys.has(k[0]));if(!l.length)return;l.forEach(k=>did(...k));const v=judge()[0];did('trade/result/'+v.toLowerCase().replace(/[^a-z]+/g,'-'),'Trade result: '+v)})};
const keep=()=>{noteTrade();did('trade-changed','Put a trade in the checker');old=copyOf(S);$('undo').disabled=false};
const put=(n,it)=>{keep();const e=JSON.stringify(S)===JSON.stringify(EXAMPLE);if(e)S={give:[],get:[]};else for(const k of['give','get'])S[k]=S[k].filter(x=>JSON.stringify(x)!==BLANK);S[n].push(it);drawTrade()};
for(const n of['give','get']){
  $(n).addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;noteTrade();did('trade-changed','Put a trade in the checker');const it=S[n][+e.target.closest('.it').dataset.i];let v=e.target.value;if(k==='team'){const m=v.match(/^\s*(\d+(?:x\d+)*)\s+\D/i);if(m)e.target.value=v=m[1]}const top={qty:20,nam:12}[k];
    if(top&&+v>top){e.target.value=v=String(top);toast(k==='qty'?'20 is the most for one item.':'NAM goes up to 12.')}
    else if(top!==undefined||['own','buy'].includes(k)){if(+v<0){e.target.value=v='';toast('That can’t be below zero.')}}
    it[k]=k==='qty'?Math.max(1,Math.floor(+v)||1):v;nums()});
  $(n).addEventListener('change',e=>{if(e.target.dataset.k==='qty')e.target.value=S[n][+e.target.closest('.it').dataset.i].qty});
  $(n).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const i=+b.closest('.it').dataset.i;
    if(b.dataset.f){noteTrade();const f=S[n][i].flags,k=f.indexOf(b.dataset.f);k<0?f.push(b.dataset.f):f.splice(k,1);b.setAttribute('aria-pressed',k<0);nums();return}
    if('x'in b.dataset){keep();S[n].splice(i,1);drawTrade()}})
}
document.querySelector('.sides').addEventListener('click',e=>{const b=e.target.closest('[data-add],[data-cash]');if(!b)return;const n=b.dataset.add||b.dataset.cash;keep();S[n].push(b.dataset.cash?item('','cash',{own:'20'}):item());drawTrade();$(`${n}-${S[n].length-1}-${b.dataset.cash?'own':'team'}`)?.focus()});
$('even-b').onclick=()=>{const e=evenOut();if(!e)return;keep();did('trade-evened','Added cash to even out a trade');const c=S[e.n].find(i=>i.type==='cash');if(c)c.own=String((+c.own||0)+e.cash);else S[e.n].push(item('','cash',{own:String(e.cash)}));drawTrade();$('copy').focus({preventScroll:true})};
$('swap').onclick=()=>{waiting.get('trade')?.f();waiting.get('whole')?.f();keep();S={give:S.get,get:S.give};skipKeys();did('trade-swapped','Swapped the sides of a trade');drawTrade()};
$('clear').onclick=()=>{keep();S={give:[item()],get:[item()]};drawTrade();$('give-0-team').focus()};
$('undo').onclick=()=>{if(old){S=old;old=null;$('undo').disabled=true;drawTrade()}};
$('copy').onclick=()=>{
  const line=it=>it.type==='cash'?usd(+it.own||0)+' cash':`${it.qty>1?it.qty+' ':''}${it.team||'?'} ${TY[it.type]}${it.flags.length?' ('+it.flags.map(f=>TAG[f]||f).join(', ')+')':''}${it.size?', '+SZ[it.size]:''}, about ${usd(price(it).v)}${namOf(it)?', NAM '+one(namOf(it)):''}`;
  const t=`Give (about ${usd(total(S.give))}):\n${S.give.map(i=>'- '+line(i)).join('\n')}\nGet (about ${usd(total(S.get))}):\n${S.get.map(i=>'- '+line(i)).join('\n')}\n${judge().join('. ')}`;
  copyText(t,'Copied. Paste it anywhere.',()=>{did('trade-copied','Copied a trade as text');wholeTrade()})
};

$('link').onclick=()=>copyText(tradeLink(),'Link copied. It includes any cash and own prices you put in.',()=>{did('trade-link-copied','Copied a link to a trade');wholeTrade()});

/* ---------- photo index ---------- */
let shown=48,found=[];
const words=p=>`${p.team} ${tname(p.team)} ${PT[p.type]} ${p.colour} ${p.words} ${p.year} ${p.label} ${p.cad?'cad robot drawing':''}`.toLowerCase();
// spelled as typed, or the way plain() writes it (gray and grey, tie dye, 30th and 30 years)
const hits=(q,p,text)=>q.every(w=>/^\d+$/.test(w)&&!/^(19|20)\d\d$/.test(w)?teams(p.team).includes(w):wordIn(w,text));
function drawPhotos(){
  const cut=v=>noTeam(v.replace(/#(?=\d)/g,'').split(/[\s,]+/).filter(Boolean)),raw=$('p-q').value.trim().toLowerCase(),q=cut(raw),q2=cut(plain(raw)),t=$('p-t').value,c=$('p-c').value,cad=$('p-cad').checked;
  found=D.photos.filter(p=>(!t||p.type===t)&&(!c||p.colour===c)&&(!cad||p.cad)&&(hits(q,p,p.find)||hits(q2,p,p.alt)));
  $('p-n').textContent=found.length?`${plural(found.length,'photo')}${found.length>shown?`, first ${shown} shown`:''}.`:D.noPics?NOPICS:'No photos match. Try fewer filters.';
  $('gal').innerHTML=found.slice(0,shown).map(ph).join('');$('p-more').hidden=found.length<=shown;lazy($('gal'))
}
// words are counted only if the photo index itself uses them
let vocab;const indexWords=()=>vocab??=new Set(D.photos.flatMap(p=>[...p.find.split(/[^a-z0-9-]+/),...plain(p.find).split(/[^a-z0-9]+/)]));
const notePhotos=()=>settle('photos',()=>{if(!D)return;const q=$('p-q').value.toLowerCase(),t=$('p-t').value,c=$('p-c').value,id=known(q.replace(/\b(19|20)\d\d\b/g,' '));
  if(id)did('photos/team/'+id,'Photo search: team '+id);
  q.split(/[^a-z0-9-]+/).filter(w=>(/^[a-z-]{3,}$/.test(w)||/^(19|20)\d\d$/.test(w))&&indexWords().has(w)).forEach(w=>did('photos/word/'+w,'Photo search: '+w));
  if(t)did('photos/type/'+t,'Photo filter: '+PT[t]);if(c)did('photos/colour/'+c.replace(/\W+/g,'-'),'Photo filter: '+c);if($('p-cad').checked)did('photos/cad','Photo filter: robot drawings');
  if(!found.length&&!D.noPics)did('photos/none'+(id?'/'+id:''),'Photo search found nothing'+(id?': team '+id:''))});
$('pf').addEventListener('input',()=>{notePhotos();did('photos-filtered','Searched or filtered photos');shown=48;if(D)drawPhotos()});$('pf').onsubmit=e=>e.preventDefault();
$('p-more').onclick=()=>{did('more/photos','Showed more photos');const n=shown;shown+=96;$('gal').insertAdjacentHTML('beforeend',found.slice(n,shown).map(ph).join(''));lazy($('gal'));$('p-more').hidden=found.length<=shown;$('p-n').textContent=`${plural(found.length,'photo')}${found.length>shown?`, first ${shown} shown`:''}.`;$('gal').children[n]?.focus()};

/* ---------- sales and trades ---------- */
let sN=36,tN=24;
const thingText=x=>plain(`${tname(x[0])} ${TY[x[1]]||''} ${x[3]||''} ${(x[4]||[]).map(g=>g+' '+(TAG[g]||'')).join(' ')}`);
function drawSales(){
  const q=noTeam(plain($('s-q').value).match(/\d+(?:x\d+)+|[a-z0-9]+/g)||[]).flatMap(w=>/^\d+x\d/.test(w)?teams(w):[w]),t=$('s-t').value,o=$('s-o').value;
  const mine=(id,text)=>q.every(w=>/^\d+$/.test(w)?teams(id).includes(w)||isYear(w)&&text.includes(w):wordIn(w,text));
  const s=D.sales.filter(x=>mine(x.team,x.text)&&(!t||x.type===t)).sort((a,b)=>o==='hi'?b.price-a.price:o==='lo'?a.price-b.price:b.month.localeCompare(a.month)||b.price-a.price);
  const tr=D.trades.filter(x=>[...x.a,...x.b].some(i=>mine(i[0],thingText(i))&&(!t||i[1]===t)));
  $('s-n').textContent=s.length?plural(s.length,'sale')+'. Underlined ones have a photo.':'No sales match.';
  $('sales').innerHTML=s.slice(0,sN).map(saleRow).join('');$('s-more').hidden=s.length<=sN;
  $('t-n').textContent=tr.length?plural(tr.length,'trade')+'. Red is one side, blue is the other.':'No trades match.';
  $('trades').innerHTML=tr.slice(0,tN).map(tradeRow).join('');$('t-more').hidden=tr.length<=tN
}
const noteSales=()=>settle('sales',()=>{if(!D)return;const id=known($('s-q').value.replace(/\b(19|20)\d\d\b/g,' ')),t=$('s-t').value,o=$('s-o').value;
  if(id){did('sales/team/'+id,'Sales search: team '+id);if($('s-more').hidden&&!$('sales').children.length)did('sales/none/'+id,'No sales on record: team '+id)}
  if(t)did('sales/type/'+t,'Sales filter: '+TY[t]);if(o!=='new')did('sales/order/'+o,'Sales order: '+(o==='hi'?'highest first':'lowest first'))});
$('sf').addEventListener('input',()=>{noteSales();did('sales-filtered','Searched or filtered sales');sN=36;tN=24;if(D)drawSales()});$('sf').onsubmit=e=>e.preventDefault();
$('s-more').onclick=()=>{did('more/sales','Showed more sales');sN+=72;drawSales()};$('t-more').onclick=()=>{did('more/trades','Showed more trades');tN+=48;drawSales()};
$('want-more').onclick=()=>{did('more/wanted','Showed more wanted teams');wantN+=30;drawWant()};

/* ---------- NAM ---------- */
let namN=12;
const namTeams=()=>Object.entries(M.nam).filter(x=>x[1][1]>=3).sort((a,b)=>b[1][0]-a[1][0]||b[1][1]-a[1][1]);
function drawNam(){const l=namTeams();$('nam-l').innerHTML=l.slice(0,namN).map(([t,[v,n]])=>`<a class="wr" href="#team-${esc(t)}"><b class="bp">${esc(t)}</b><span>${esc(tname(t))}</span><em>${one(v)}</em><i style="width:${100*v/12}%"></i></a>`).join('');$('nam-more').hidden=namN>=l.length}
function score(){
  const n=Math.max(1,['nq-t','nq-i','nq-r','nq-c'].reduce((s,i)=>s+ +$(i).value,0)),v=namPrice(n);
  $('nq-v').textContent='NAM '+n;$('nq-p').textContent=`Things with this score sell for about ${usd(v)}, usually $${nice(v/NAM_R)} to $${nice(v*NAM_R)}.`;return n
}
function nam(){
  const top=Math.max(...M.byNam.map(b=>b[1]));
  $('nam-b').innerHTML=M.byNam.map(([k,v,n])=>`<span>NAM ${k}<small>${n} sold</small></span><div><i style="width:${100*v/top}%"></i></div><b>${usd(v)}</b>`).join('');
  $('nam-p').textContent=Math.round(100*(Math.exp(M.perNam[1])-1));
  drawNam();score()
}
$('nq').addEventListener('input',()=>{settle('nam',()=>{const a=['nq-t','nq-i','nq-r','nq-c'].map(i=>$(i).value);did('nam/'+a.join('/'),`NAM: team ${a[0]}, item ${a[1]}, rarity ${a[2]}, condition ${a[3]}`)});did('nam-scored','Scored an item with NAM');if(M)score()});$('nq').onsubmit=e=>e.preventDefault();
$('nam-more').onclick=()=>{did('more/nam','Showed more NAM teams');namN+=30;drawNam()};
$('nq').addEventListener('click',e=>{const b=e.target.closest('[data-nput]');if(!b||!M)return;put(b.dataset.nput,item('',['shirt','polo','hoodie'][+$('nq-i').value],{nam:String(score())}));toast(`Added to “You ${b.dataset.nput}”. Open Check a trade to see it.`)});

/* ---------- when to trade ---------- */
// M.season: m = price level by month against Nov and Dec, n = past auctions by month, new/old = pull of the newest season and the one before
const BEST={4:'won champs',3:'played on Einstein',2:'won its division',1:'played at champs',.5:'won an event',0:''};
const seasonsOf=id=>{const a=teams(id).map(t=>D.history[t]).filter(Boolean);return a.sort((x,y)=>y[y.length-1][3]-x[x.length-1][3])[0]||[]};
// a season starts to count in May, once champs is over, and counts in full by August
function lean(h,y,m,guess){
  if(h.length<2)return 0;const S=M.season,z=k=>{const r=h.find(x=>x[0]===k);return r?r[3]:null},n=h[h.length-1][0];
  const done=m>=5?y:y-1,f=k=>k>n?z(n)+guess*(k-n):z(k)??z(n);
  if(done<=n)return 0;
  const at=k=>Math.max(-.2,Math.min(.2,k<=n?0:S.new*(f(k)-f(n))+S.old*(f(k-1)-f(n-1)))),w=m<5?1:Math.min(1,(m-4)/4);
  return at(done-1)*(1-w)+at(done)*w
}
function forecast(it,guess){
  const p=price(it);if(p.none||!p.lo)return null;const h=seasonsOf(it.team),d=new Date(),S=M.season,out=[];
  const r=Math.exp(Math.hypot(Math.log(p.hi/p.v),Math.log(S.err)));
  for(let i=0;i<12;i++){const k=d.getMonth()+i,m=k%12+1,y=d.getFullYear()+Math.floor(k/12),l=lean(h,y,m,guess),v=p.v*S.m[m-1]*Math.exp(l);out.push({m,y,v,lo:v/r,hi:v*r,seen:S.n[m-1],l})}
  return out
}
const steps=top=>{const s=[5,10,20,25,50,100,200,500].find(x=>top/x<=5)||1000,a=[];for(let v=0;v<=top;v+=s)a.push(v);return a};
const mname=(p,y)=>MON[p.m-1]+(y?' '+p.y:'');
function drawWhen(){
  if(!M.season){$('w-v').textContent='The forecast didn’t load';$('w-p').textContent='Reload the page to try again.';return}
  const id=find($('w-q').value),it=item(id,$('w-t').value,{flags:$('w-c').checked?['cad']:[]}),goal=$('w-g').value,F=id?forecast(it,+$('w-s').value):null;
  if(!F){$('w-v').textContent='Pick a team';$('w-p').textContent='Type a team number or name to see its year.';for(const k of['w-f','w-h','w-y','w-sp','w-yp'])$(k).innerHTML='';return}
  const now=F[0],hi=F.reduce((a,b)=>b.v>a.v?b:a),lo=F.reduce((a,b)=>b.v<a.v?b:a),nm=`${id} ${($('w-c').checked?'CAD ':'')+TY[it.type].toLowerCase().replace('t-shirt','T-shirt')}`,pc=(a,b)=>Math.round(100*(a/b-1)),drift=F[11].l;
  const round=(p,say)=>`around ${mname(p,p.y!==now.y)}${say?`, at about ${usd(p.v)}`:''}`;
  let v,w;
  if(goal==='sell'){const g=pc(hi.v,now.v);v=g<5?'Selling now is as good as waiting':`Best guess: sell ${round(hi)}`;w=g<5?`A ${nm} is worth about ${usd(now.v)} now, and no month ahead looks clearly better.`:`A ${nm} goes from about ${usd(now.v)} now to about ${usd(hi.v)} then, ${g}% more. The lowest point is ${round(lo,1)}.`}
  else if(goal==='buy'){const g=pc(now.v,lo.v);v=g<5?'Now is a good time to buy':`Best guess: buy ${round(lo)}`;w=g<5?`A ${nm} is about ${usd(now.v)} now, close to the lowest point of the next 12 months. It could be about ${usd(hi.v)} ${round(hi)}.`:`A ${nm} goes from about ${usd(now.v)} now to about ${usd(lo.v)} then. The highest point is ${round(hi,1)}.`}
  else{v=Math.abs(drift)<.03?'The month barely matters for a swap':drift<0?'If you own it, swap it before champs':'If you want it, swap for it before champs';
    w='The time of year moves both sides of a swap together, so it cancels out. '+(Math.abs(drift)<.03?'Go by what you want.':`After champs this team looks about ${Math.abs(pc(Math.exp(drift),1))}% ${drift<0?'lower':'higher'} against the rest, going by its recent seasons.`)}
  $('w-v').textContent=v;if(price(it).say.startsWith('Nothing'))w+=' There are no sales or trades from this team yet, so the price itself is a rough guess.';
  $('w-p').textContent=w+' The likely range is much wider than that change, so a good offer today beats waiting.';
  {// the year ahead
    const W=1000,H=330,L=52,B=H-44,top=Math.max(...F.map(p=>p.hi))*1.05,x=i=>L+24+i*(W-L-48)/11,y=n=>B-n/top*(B-14),pt=(k)=>F.map((p,i)=>`${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`);
    let s=steps(top).map(n=>`<line class="g" x1="${L}" x2="${W}" y1="${y(n)}" y2="${y(n)}"/><text x="${L-8}" y="${y(n)+4}" text-anchor="end">$${n}</text>`).join('');
    s+=`<polygon class="bnd" points="${pt('hi').join(' ')} ${pt('lo').reverse().join(' ')}"/>`;
    for(let i=0;i<11;i++)s+=`<line class="ln${F[i].seen&&F[i+1].seen?'':' dash'}" x1="${x(i)}" y1="${y(F[i].v)}" x2="${x(i+1)}" y2="${y(F[i+1].v)}"/>`;
    F.forEach((p,i)=>{const c=p===hi||p===lo||!i;s+=`<text x="${x(i)}" y="${B+20}" text-anchor="middle" class="${c?'k':''}">${MON[p.m-1]}</text>`;const under=[(p.m===1||!i)&&p.y,p.m===4&&'champs'].filter(Boolean).join(', ');if(under)s+=`<text x="${x(i)}" y="${B+37}" text-anchor="middle">${under}</text>`;if(c)s+=`<circle cx="${x(i)}" cy="${y(p.v)}" r="6" fill="var(--ink)"/><text class="k" x="${x(i)}" y="${y(p.v)-13}" text-anchor="middle">${usd(p.v)}</text>`});
    $('w-f').innerHTML=`<div class="scroll"><svg viewBox="0 0 ${W} ${H}" style="min-width:620px" role="img" aria-label="${esc(`Forecast for a ${nm}: ${F.map(p=>mname(p,1)+' '+usd(p.v)).join(', ')}`)}">${s}</svg></div>`
  }
  const same=t=>teams(t).sort().join('x'),cad=$('w-c').checked,sold=D.sales.filter(q=>same(q.team)===same(id)&&q.type===it.type&&(it.type!=='shirt'||!!q.cad===cad)&&q.month.length===7),h=seasonsOf(id),y0=2025,y1=new Date().getFullYear();
  {// past sales against the seasons
    $('w-sp').textContent=sold.length?`Each dot is one real sale of ${/^[aeiou]/i.test(TY[it.type])?'an':'a'} ${nm}. The dashed lines are champs.`:`No sales of a ${nm} with a known month since 2025.`;
    if(sold.length){
      const W=560,H=290,L=46,B=H-40,n=(y1-y0+1)*12,top=Math.max(...sold.map(q=>q.price))*1.12,x=m=>L+8+m*(W-L-16)/n,y=k=>B-k/top*(B-34);
      let s=steps(top).map(k=>`<line class="g" x1="${L}" x2="${W}" y1="${y(k)}" y2="${y(k)}"/><text x="${L-8}" y="${y(k)+4}" text-anchor="end">$${k}</text>`).join('');
      for(let a=y0;a<=y1;a++){const cx=x((a-y0)*12+3.9),r=h.find(q=>q[0]===a);s+=`<text x="${x((a-y0)*12+6)}" y="${B+20}" text-anchor="middle" class="k">${a}</text>`;if(r)s+=`<line class="ch" x1="${cx}" x2="${cx}" y1="22" y2="${B}"/><text x="${cx+5}" y="14" text-anchor="${n>24&&a===y1?'middle':'start'}">${esc(BEST[r[4]]||'rank '+r[1])}</text>`}
      const at={};s+=sold.map(q=>{const k=(+q.month.slice(0,4)-y0)*12+ +q.month.slice(5)-.5,j=at[k]=(at[k]||0)+1;return`<circle class="dot" cx="${x(k+((j%5)-2)*.13)}" cy="${y(q.price)}" r="6"><title>${esc(`${q.item}${q.size?', '+q.size:''}: ${usd(q.price)}, ${MON[+q.month.slice(5)-1]} ${q.month.slice(0,4)}`)}</title></circle>`}).join('');
      $('w-h').innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(sold.map(q=>`${MON[+q.month.slice(5)-1]} ${q.month.slice(0,4)} ${usd(q.price)}`).join(', '))}">${s}</svg><p><small>Designs, sizes and crowds differ between sales, so a gap between two dots is not only about timing.</small></p>`
    }else $('w-h').innerHTML=''
  }
  $('w-yp').innerHTML=h.length?`Its rank among all FRC teams each season, from <a href="https://www.match13.com/team/${teams(id)[0]}">Match 13</a>. A longer bar is a stronger season.`:'No season history on file for this team.';
  $('w-y').innerHTML=h.slice().reverse().map(r=>`<b>${r[0]}</b><div><i style="width:${Math.max(2,Math.min(100,100*(r[3]+1)/4.4)).toFixed(0)}%"></i></div><span>${r[1].toLocaleString('en-US')} of ${r[2].toLocaleString('en-US')}${BEST[r[4]]?', '+BEST[r[4]]:''}</span>`).join('')
}
function whenText(){
  const S=M.season;if(!S)return;const a=S.m.indexOf(Math.max(...S.m)),z=S.m.indexOf(Math.min(...S.m)),none=S.n.map((n,i)=>n?'':MON[i]).filter(Boolean);
  $('w-1').textContent=`Not very far. There are only ${S.auctions} dated auctions to learn from, and none in ${none.slice(0,-1).join(', ')} or ${none.slice(-1)}. Prices look about ${Math.round(100*(S.m[a]/S.m[z]-1))}% higher in ${MON[a]} than in ${MON[z]}, but shuffling the months at random gives a pattern this strong ${Math.round(100*S.luck)} times in 100.`;
  $('w-2').textContent='Who shows up matters more than the month. Shirts and hoodies showed no different timing, so every item follows the same curve. A second auction soon after a big one also runs cheaper.';
  const[n,l,u]=S.newRange;$('w-3').textContent=`Strong teams sell for more, and that is already in the price. But for the same team, a clearly better season only moved prices by about ${n}% afterwards, somewhere between ${l<0?'−'+-l:'+'+l}% and +${u}%. That is too close to nothing to call. It comes from ${S.sales} sales across ${S.teams} teams.`;
  $('w-4').textContent='What shows more is two good seasons in a row: reputation builds slowly. The forecast shifts a team a little after champs for that, and uses half of the measured effect to be careful.'
}
// 118 is only filled in as an example, so the team counts once someone picks one
let picked=false;const noteWhen=()=>settle('when',()=>{const id=picked&&known($('w-q').value)||'any',t=$('w-t').value,g=$('w-g').value,s=+$('w-s').value;
  did(`when/${id}/${t}/${g}`,`Timing: ${g} ${id==='any'?'':id+' '}${TY[t]}`);if($('w-c').checked)did('when/cad','Timing: robot drawing');if(s)did('when/next/'+(s>0?'better':'worse'),'Timing: next season '+(s>0?'better':'worse'))});
$('wf').addEventListener('input',e=>{if(e.target.id==='w-q')picked=true;noteWhen();did('timing-used','Changed the timing forecast');if(D)drawWhen()});$('wf').onsubmit=e=>e.preventDefault();

/* ---------- how it works ---------- */
function about(){
  all('[data-n]',$('v-about')).forEach(e=>e.textContent=(D.n[e.dataset.n]??0).toLocaleString('en-US'));
  const pct=v=>Math.round(100*(Math.exp(v)-1)),F=[['Hoodie, against a T-shirt',(M.type.hoodie||0)-(M.type.shirt||0)],['Jacket or zip-up, against a T-shirt',(M.type.jacket||0)-(M.type.shirt||0)],['Polo, against a T-shirt',(M.type.polo||0)-(M.type.shirt||0)],['Hat, against a T-shirt',(M.type.hat||0)-(M.type.shirt||0)],...Object.entries(FL).map(([k,n])=>[n,M.flag[k]||0]),['Made with another team',M.flag.collab||0],['Size XL',M.size.xl||0],['Size 2XL or bigger',M.size['2xl']||0],['Size S',M.size.s||0]].map(x=>[x[0],pct(x[1])]).filter(x=>Math.abs(x[1])>=3).sort((a,b)=>b[1]-a[1]);
  const top=Math.max(...F.map(x=>Math.abs(x[1])));
  $('eff').innerHTML=F.map(([n,v])=>`<span>${esc(n)}</span><div><i class="${v<0?'dn':''}" style="${v<0?'right:50%':'left:50%'};width:${50*Math.abs(v)/top}%"></i></div><b>${v>0?'+':'−'}${Math.abs(v)}%</b>`).join('');
  $('counted').hidden=!counts.on;
  $('cred').innerHTML=D.credits.filter(c=>c[1]).sort((a,b)=>b[1]-a[1]).map(c=>`<tr><td>${esc(c[0])}</td><td>${c[1]}</td></tr>`).join('')
}

/* ---------- moving around ---------- */
const NOLOAD='The data didn’t load. Check your connection and reload the page.';let broken=false;
const waitPage=(v,id)=>$('v-'+v).innerHTML=`<div class="band red" style="min-height:60vh"><h1><span class="num" style="${numFit(id)}">${esc(id)}</span></h1><p role="status">${broken?NOLOAD:'Loading…'}</p>${broken?'<div class="acts"><button class="btn" type="button" onclick="location.reload()">Reload</button></div>':''}</div>`;
// Going back returns to the same place on the page. Each step in the browser's history gets a key, and places are kept by key.
const places=new Map();let here='',goTo='';
try{history.scrollRestoration='manual'}catch{}
const VIEWS=['home','team','item','trade','when','photos','sales','nam','about'];
function route(e){
  const onTitle=document.activeElement?.tagName==='H1';if(here)places.set(here,scrollY);
  let h=location.hash.slice(1);const sent=h.startsWith('trade?')&&h.slice(6);if(sent!==false){h='trade';if(D){history.replaceState(null,'','#trade');openTrade(sent)}}
  const m=h.match(/^team-(\d+(?:x\d+)*)$/),I=h.match(/^item-(\d+(?:x\d+)*)((?:-[a-z0-9]+)+)$/),v=m?'team':I?'item':VIEWS.includes(h)&&h!=='team'&&h!=='item'?h:'home';
  if($('dlg').open)$('dlg').close();
  all('main>section').forEach(s=>s.hidden=s.id!=='v-'+v);
  all('#nav a').forEach(a=>{const on=a.getAttribute('href')===(v==='team'||v==='item'?'#home':'#'+v);if(on){a.setAttribute('aria-current','page');$('nav').scrollLeft=a.offsetLeft-$('nav').offsetLeft-70}else a.removeAttribute('aria-current')});
  document.title=v==='home'?'FRC merch guide':{team:m&&m[1]+' merch',item:I&&I[1]+' item',trade:'Check a trade',when:'When to trade',photos:'Photo index',sales:'Sales and trades',nam:'NAM scores',about:'How it works'}[v]+', FRC merch guide';
  if(D)$('q-no').hidden=true;else if(m||I)waitPage(v,(m||I)[1]);
  if(D&&m)team(m[1]);
  if(D&&I)drawItem(readItem(I[1],I[2].slice(1).split('-')));
  if(D&&v==='photos'&&!$('gal').innerHTML)drawPhotos();
  if(D&&v==='sales')drawSales();
  if(D&&v==='when')drawWhen();
  if(h!==lastSeen&&(D||!I&&!m)){lastSeen=h;if(I)seenItem(readItem(I[1],I[2].slice(1).split('-')));else if(m){const id=known(m[1]);seen('/team/'+(id||'other'),id?`${id} ${tname(id)} merch, FRC merch guide`:'Other team, FRC merch guide')}else seen('/'+(v==='home'?'':v),document.title)}
  here=history.state?.k;if(!here){here=Date.now()+'-'+Math.random();history.replaceState({k:here},'')}
  // screen readers hear the new page's title, and Tab carries on from there
  if(e||onTitle){const t=$('v-'+v).querySelector('h1');if(t){t.tabIndex=-1;t.focus({preventScroll:true})}}
  const y=places.get(here)||0;scrollTo(0,y);
  if(goTo){$(goTo).scrollIntoView();goTo=''}
}
let lastSeen=null;
// An item page counts as team, year, kind and size. Other words come from what someone typed, so they count only if the photo index uses them.
function seenItem(it){
  const id=known(it.team)||'other',kind=[it.type||'any',...it.flags.slice().sort()].join('+');
  seen(['/item',id,it.year||'any',kind,it.size].filter(Boolean).join('/'),`Item: ${id} ${itemName({...it,words:[]})}`);
  it.words.filter(w=>/^[a-z]{3,}$/.test(w)&&indexWords().has(w)).forEach(w=>did('item/word/'+w,'Item search: '+w))
}
const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
function find(v){
  const m=v.trim().match(/^#?(\d{1,5}(?:\s*[x&+/]\s*\d{1,5})*)(?!\d)/i);if(m)return m[1].replace(/\s*[x&+/]\s*/gi,'x');
  const q=norm(v);if(q.length<2)return'';
  const hit=D.teams.filter(t=>norm(t[1]).includes(q)).map(t=>[t[0],(norm(t[1])===q?1e6:0)+(D.wanted.find(w=>w[0]===t[0])?.[1]||0)*50+(M.team[t[0]]?.[1]||0)+(M.team[t[0]]?.[2]||0)]).sort((a,b)=>b[1]-a[1])[0];
  return hit?hit[0]:''
}
for(const i of['v-trade','v-nam'])$(i).addEventListener('click',e=>{if(!D&&e.target.closest('button')){e.stopPropagation();toast(broken?NOLOAD:'Still loading. Try again in a moment.')}},true);
document.addEventListener('submit',e=>{const f=e.target.closest('[data-find]');if(!f)return;e.preventDefault();if(!D)return toast(broken?NOLOAD:'Still loading. Try again in a moment.');const i=f.querySelector('input'),to=lookUp(i.value);if(to){did('found/search','Found a team by searching');$('q-no').hidden=true;i.value='';location.hash=to}else if(did('team-not-found','Looked up a team that is not here'),i.id==='q'){$('q-no').hidden=false;$('q-no').textContent=i.value.trim()?`Nothing here for “${i.value.trim()}”. Try the team number first, like 2910 2023 CAD.`:'Type a team number or name first.'}else toast('Nothing here for that. Try the team number first, like 2910 2023 CAD.')});
document.addEventListener('click',e=>{
  if(!D)return;const t=e.target;let b;
  if(b=t.closest('[data-p]'))openPhoto(D.photos[+b.dataset.p]);
  else if(b=t.closest('[data-put]')){const p=D.photos[+b.dataset.from],f=p.cad?['cad']:[];if(/pride/i.test(p.words+p.label))f.push('pride');put(b.dataset.put,item(p.team,COUNTS_AS[p.type]||p.type,{flags:f}));$('dlg').close();toast(`Added to “You ${b.dataset.put}”. Open Check a trade to see it.`)}
  else if(b=t.closest('[data-use]')){put('get',item(b.dataset.use,b.dataset.t||'shirt',{flags:(b.dataset.f||'').split(',').filter(Boolean),size:b.dataset.z||''}));location.hash='trade'}
  else if(b=t.closest('[data-when]')){$('w-q').value=b.dataset.when;if(b.dataset.t){if(b.dataset.t!=='small')$('w-t').value=b.dataset.t;$('w-c').checked=b.dataset.f.split(',').includes('cad')}else{$('w-t').value='shirt';$('w-c').checked=false}picked=true;noteWhen()}
  else if(t.closest('[data-sum]'))copyText(sum,'Copied. Paste it anywhere.',()=>did('summary-copied','Copied a price summary'));
  else if(b=t.closest('[data-sales]')){$('s-q').value=b.dataset.sales;$('s-t').value='';$('s-o').value='new';sN=36;tN=24;if('trades'in b.dataset)goTo='t-n'}
  else if(t.closest('[data-close]')||t===$('dlg'))$('dlg').close()
});
addEventListener('hashchange',route);

/* ---------- start ---------- */
const rec=(cols,rows)=>rows.map(r=>Object.fromEntries(cols.map((c,i)=>[c,r[i]])));
async function load(){
  const f=['sales','trades','wanted','teams','model','wall','history'],pics=fetch(PHOTOS+'index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('photos');return r.json()}).then(p=>{if(![p.photos,p.sheets,p.credits,p.names].every(Array.isArray))throw Error('photos');return p}).catch(()=>{did('load-failed/photos','The photo database did not load');return{photos:[],sheets:[],credits:[],names:[],noPics:true}}),g=await Promise.all(f.map(n=>fetch(`data/${n}.json`).then(r=>{if(!r.ok)throw Error(n);return r.json()}).catch(e=>{did('load-failed/'+n,'A data file did not load: '+n);if(n==='history')return{teams:{}};throw e})));
  const{names,noPics,...pic}=await pics,d={...Object.fromEntries(f.map((n,i)=>[n,g[i]])),...pic,noPics};
  // a team that is new in the photos may not be in the site's own list yet
  const listed=new Set(d.teams.map(t=>String(t[0])));names.forEach(t=>listed.has(String(t[0]))||d.teams.push(t));d.teams.sort((a,b)=>a[0]-b[0]);
  [...d.photos.map(p=>p[1]),...d.sales.map(s=>s[1]),...d.trades.flatMap(t=>[...t[1],...t[2]].map(x=>x[0]))].forEach(t=>{if(!isTeam(t))EVENTS.add(t)});
  M=d.model;M.season=d.history.season;d.history=d.history.teams;d.teams.forEach(t=>NAME[t[0]]=t[1]);
  d.photos=rec(['code','team','type','cad','colour','words','year','src','s','x','y','w','h','label'],d.photos);d.photos.forEach((p,i)=>{p.i=i;p.find=words(p);p.alt=plain(p.find);p.text=plain(`${p.colour} ${p.words} ${p.label}`)});
  const at={};d.photos.forEach(p=>at[p.code]=p.i);
  d.sales=rec(['month','team','item','type','size','price','code','cad'],d.sales);d.sales.forEach(s=>{s.photo=at[s.code]??null;s.text=plain(`${tname(s.team)} ${s.item} ${TY[s.type]||''} ${s.cad?'cad robot drawing':''} ${s.size} ${s.photo!=null?d.photos[s.photo].find:''}`)});
  d.trades=rec(['year','a','b','ca','cb'],d.trades);
  d.n={...M.n,photos:d.photos.length,sales:d.sales.length,trades:d.trades.length,teams:new Set([...d.photos.flatMap(p=>teams(p.team)),...d.sales.flatMap(s=>teams(s.team)),...d.trades.flatMap(t=>[...t.a,...t.b].flatMap(x=>teams(x[0])))]).size};
  D=d;
  $('names').innerHTML=d.teams.map(t=>`<option value="${esc(t[0]+' '+t[1])}">`).join('');
  const have=(o,key)=>Object.fromEntries(Object.entries(o).filter(([k])=>d.photos.some(p=>p[key]===k)));
  $('p-t').innerHTML='<option value="">Any type</option>'+opts(have(PT,'type'),'');
  $('p-c').innerHTML='<option value="">Any colour</option>'+[...new Set(d.photos.map(p=>p.colour).filter(Boolean))].sort().map(c=>`<option value="${esc(c)}">${esc(c[0].toUpperCase()+c.slice(1))}</option>`).join('');
  $('s-t').innerHTML='<option value="">Any type</option>'+opts(TY,'');
  $('s-p').textContent=`${plural(d.n.sales,'sale')} and ${plural(d.n.trades,'trade')} from 2025 on. No traders are named.`;
  $('w-t').innerHTML=opts(Object.fromEntries(Object.entries(TY).filter(x=>x[0]!=='small')),'shirt');whenText();
  home();wall();nam();about();skipKeys();drawTrade();route();
  if(counts.me)toast(location.hash==='#notme'?'Your visits from this browser are not counted.':'Your visits from this browser are counted again.')
}
route();
load().catch(()=>{D=null;broken=true;$('q-no').hidden=false;for(const i of['q-no','p-n','s-p','verdict','w-v'])$(i).textContent=NOLOAD;route()});
}
