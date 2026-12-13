'use strict';
const $=s=>document.querySelector(s);
const view=$('#view');
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const add=(parent,...kids)=>(parent.append(...kids.filter(Boolean)),parent);
const btn=(text,fn,cls)=>{const b=el('button',cls,text);b.type='button';b.onclick=fn;return b};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('noor.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('noor.'+k,JSON.stringify(v))}catch{}}};

/* ───────── الوقت (بتوقيت تونس دايماً) ───────── */
const TZ='Africa/Tunis';
const NAMES={Fajr:'الفجر',Sunrise:'الشروق',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
const FARD=['Fajr','Dhuhr','Asr','Maghrib','Isha'];
const clock=t=>new Intl.DateTimeFormat('ar-TN',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).format(t);
const ymd=t=>new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const dayTimes=(offset=0)=>{const [y,m,d]=ymd(Date.now()).split('-').map(Number),x=new Date(Date.UTC(y,m-1,d+offset));
  return calcTimes(x.getUTCFullYear(),x.getUTCMonth()+1,x.getUTCDate(),store.get('adj',{}))};
const upcoming=(n=3)=>Array.from({length:n},(_,i)=>dayTimes(i)).flatMap(t=>FARD.map(k=>({k,name:NAMES[k],at:t[k]}))).filter(p=>p.at>Date.now());
const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000)),p=x=>String(x).padStart(2,'0');return `${p(Math.floor(s/3600))}:${p(Math.floor(s/60)%60)}:${p(s%60)}`};

// الليل: من المغرب إلى الفجر
function night(){
  const now=Date.now(),today=dayTimes();
  const [from,to]=now<today.Fajr?[dayTimes(-1).Maghrib,today.Fajr]:[today.Maghrib,dayTimes(1).Fajr];
  return {half:from+(to-from)/2,third:to-(to-from)/3,to};
}
// الفترة الحالية: تحدد لون السماء والأذكار المقترحة
function period(){
  const now=Date.now(),t=dayTimes(),n=night();
  if(now<t.Fajr)return now>=n.third?['third','الثلث الأخير من الليل','قيام الليل']:['night','الليل','النوم'];
  if(now<t.Sunrise)return ['dawn','وقت الفجر','الصباح'];
  if(now<t.Dhuhr)return ['morning','الصباح','الصباح'];
  if(now<t.Asr)return ['noon','الظهيرة','بعد الصلاة'];
  if(now<t.Maghrib)return ['asr','العصر','المساء'];
  if(now<t.Isha)return ['dusk','المغرب','المساء'];
  return ['night','الليل','النوم'];
}

/* ───────── الإشعارات ───────── */
let notice='';
async function notify(title,body){
  if(!('Notification'in window)||Notification.permission!=='granted')return;
  const reg=await navigator.serviceWorker?.getRegistration();
  if(reg)reg.showNotification(title,{body,icon:'icon-192.png',tag:title});else new Notification(title,{body});
}
async function enableNotify(){
  if(!('Notification'in window))notice='المتصفح ما يدعم الإشعارات. على الآيفون أضف التطبيق للشاشة الرئيسية أول.';
  else notice=await Notification.requestPermission()==='granted'?'تم تفعيل الإشعارات، وتشتغل والتطبيق مفتوح.':'الإشعارات مرفوضة، فعلها من إعدادات المتصفح.';
  render();
}
function downloadCalendar(){
  const f=t=>new Date(t).toISOString().replace(/[-:]|\.\d{3}/g,'');
  const events=upcoming(60).flatMap(p=>['BEGIN:VEVENT',`UID:${p.k}-${ymd(p.at)}@noor`,`DTSTAMP:${f(Date.now())}`,`DTSTART:${f(p.at)}`,`DTEND:${f(p.at+600000)}`,
    `SUMMARY:صلاة ${p.name} (باجة)`,'BEGIN:VALARM','ACTION:DISPLAY',`DESCRIPTION:حان وقت صلاة ${p.name}`,'TRIGGER:PT0M','END:VALARM','END:VEVENT']);
  const a=el('a');
  a.href=URL.createObjectURL(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//noor//ar',...events,'END:VCALENDAR'].join('\r\n')],{type:'text/calendar'}));
  a.download='beja-prayers.ics';a.click();
}

/* ───────── الصلاة ───────── */
// قوس اليوم: الشمس تتحرك من الشروق للمغرب
function sunArc(t){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 300 120');
  const shape=(tag,a)=>{const e=document.createElementNS(ns,tag);for(const k in a)e.setAttribute(k,a[k]);svg.append(e);return e};
  // الوقت يمشي من اليمين لليسار
  const pos=at=>{const a=Math.PI*(at-t.Sunrise)/(t.Maghrib-t.Sunrise);return [150+130*Math.cos(a),108-95*Math.sin(a)]};
  shape('path',{d:'M20 108 A130 95 0 0 1 280 108',fill:'none',stroke:'currentColor','stroke-dasharray':'3 5',opacity:.55});
  shape('line',{x1:5,y1:108,x2:295,y2:108,stroke:'currentColor',opacity:.3});
  for(const k of ['Dhuhr','Asr']){const [x,y]=pos(t[k]);shape('circle',{cx:x,cy:y,r:3,fill:'currentColor'})}
  const now=Date.now(),up=now>=t.Sunrise&&now<=t.Maghrib,[x,y]=up?pos(now):[150,75];
  shape('circle',{cx:x,cy:y,r:11,fill:up?'#ffd36b':'#e8ecff'});
  if(!up)shape('circle',{cx:x+5,cy:y-4,r:9,fill:'var(--sky2)'});
  return svg;
}
let shown='';
function home(){
  const t=dayTimes(),next=upcoming()[0],[key,label,suggest]=period(),n=night();
  shown=next.at+key;
  const hijri=new Intl.DateTimeFormat('ar-TN-u-ca-islamic-umalqura',{timeZone:TZ,day:'numeric',month:'long',year:'numeric'}).format(Date.now()+store.get('hijri',0)*864e5);
  const greg=new Intl.DateTimeFormat('ar-TN',{timeZone:TZ,weekday:'long',day:'numeric',month:'long'}).format(Date.now());
  const hero=el('section','hero'),count=el('div','count',hms(next.at-Date.now()));count.id='count';
  add(hero,el('h1','','نور'),el('p','','📍 باجة، تونس'),el('p','',`${greg} · ${hijri}`),sunArc(t),
    el('p','',`${label} · باقي على صلاة ${next.name}`),count,el('p','',`الأذان ${clock(next.at)}`));
  view.append(hero);
  if(notice)view.append(el('p','card',notice));
  view.append(add(btn('',()=>{cat=suggest;go('adhkar')},'card row wide'),el('b','',`📿 أذكار ${suggest}`),el('span','n','ابدأ ←')));
  if(new Date(ymd(Date.now())).getUTCDay()===5)view.append(add(btn('',()=>{cat='الجمعة';go('adhkar')},'card row wide'),el('b','','🌟 جمعة مباركة'),el('span','n','سنن اليوم ←')));

  const done=store.get('done.'+ymd(Date.now()),[]);
  view.append(el('h2','',`صلواتي اليوم ${done.length}/5`));
  for(const k of Object.keys(NAMES)){
    const fard=FARD.includes(k),on=done.includes(k);
    const mark=fard&&btn(on?'✓':'',()=>{store.set('done.'+ymd(Date.now()),on?done.filter(x=>x!==k):[...done,k]);render()},'check'+(on?' on':''));
    if(mark)mark.setAttribute('aria-label','صليت '+NAMES[k]);
    view.append(add(el('div','card row'+(t[k]===next.at?' next':'')),add(el('span','row'),mark||el('span','check none','☀'),el('span','',NAMES[k])),el('b','time',clock(t[k]))));
  }
  add(view,el('h2','','الليل'),add(el('div','grid'),
    add(el('div','card'),el('p','mute','منتصف الليل'),el('b','time',clock(n.half))),
    add(el('div','card'),el('p','mute','بداية الثلث الأخير'),el('b','time',clock(n.third)))));
  add(view,el('h2','','الغد'),add(el('div','card grid five'),...FARD.map(k=>add(el('div'),el('p','mute',NAMES[k]),el('b','',clock(dayTimes(1)[k]))))));
}

/* ───────── الأذكار والتسبيح ───────── */
let cat=null;
function adhkar(){
  cat??=period()[2];
  add(view,el('h1','','الأذكار والأدعية'),el('p','mute',`المقترح الحين حسب وقت باجة: ${period()[2]}`));
  view.append(add(el('div','chips'),...Object.keys(ADHKAR).map(k=>btn(k,()=>{cat=k;render()},k===cat?'on':''))));
  const key=`count.${ymd(Date.now())}.${cat}`,left=store.get(key,{}),bar=el('progress','wide');
  bar.max=ADHKAR[cat].length;
  const progress=()=>bar.value=ADHKAR[cat].filter((_,i)=>left[i]===0).length;
  view.append(bar);
  ADHKAR[cat].forEach(([text,times],i)=>{
    const card=el('div','card'),b=btn('',()=>{left[i]=Math.max(0,(left[i]??times)-1);store.set(key,left);navigator.vibrate?.(15);paint();progress()},'gold wide');
    const paint=()=>{const v=left[i]??times;b.textContent=v?`باقي ${v}`:'✓ تم';card.classList.toggle('done',!v)};
    paint();view.append(add(card,el('p','ar',text),b));
  });
  progress();
  view.append(btn('إعادة العدادات',()=>{store.set(key,{});render()},'wide'));
  let n=store.get('tasbih',0);
  const beads=btn(String(n),()=>{beads.textContent=++n;store.set('tasbih',n);navigator.vibrate?.(n%33?15:80)},'tasbih');
  add(view,el('h2','','المسبحة'),beads,btn('صفر المسبحة',()=>{store.set('tasbih',0);render()},'wide'));
}
/* ───────── القرآن ───────── */
let surahs=store.get('surahs',null), surah=null;
const getJSON=async u=>{const r=await fetch(u);if(!r.ok)throw new Error('fetch');return (await r.json()).data};
async function quran(){
  if(surah)return reader();
  add(view,el('h1','','القرآن الكريم'));
  const search=el('input','wide'), list=el('div');search.placeholder='ابحث باسم السورة';
  const last=store.get('lastSurah',null);
  if(last)view.append(btn(`🔖 كمل من: ${last.name}`,()=>{surah=last;render()},'gold wide'));
  add(view,search,list);
  try{surahs??=await getJSON('https://api.alquran.cloud/v1/surah');store.set('surahs',surahs)}
  catch{return list.append(el('p','card','تحتاج نت أول مرة عشان تتحمل السور.'))}
  const plain=s=>s.replace(/[ً-ٰٟۖ-ۭـ]/g,'').replace(/[أإآٱ]/g,'ا');
  const draw=()=>list.replaceChildren(...surahs.filter(s=>plain(s.name).includes(plain(search.value))).map(s=>
    add(btn('',()=>{surah=s;render()},'card row wide'),el('span','ar',`${s.number}. ${s.name}`),el('span','mute',`${s.numberOfAyahs} آية`))));
  search.oninput=draw;draw();
}
async function reader(){
  const s=surah, box=el('div','card quran','جاري التحميل…'), audio=el('audio','wide');
  audio.controls=true;audio.preload='none';audio.src=`https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${s.number}.mp3`;
  store.set('lastSurah',s);
  add(view,btn('→ كل السور',()=>{surah=null;render()},'wide'),el('h1','',s.name),audio,el('p','mute','بصوت مشاري العفاسي'),add(el('div','chips'),btn('تكبير الخط',()=>zoom(2)),btn('تصغير الخط',()=>zoom(-2))),box);
  const zoom=n=>{const z=Math.min(44,Math.max(20,store.get('zoom',26)+n));store.set('zoom',z);box.style.fontSize=z+'px'};zoom(0);
  try{
    const d=await getJSON(`https://api.alquran.cloud/v1/surah/${s.number}/quran-uthmani`);
    box.textContent='';
    for(const a of d.ayahs)add(box,document.createTextNode(a.text.trim()+' '),el('span','n',`﴿${a.numberInSurah.toLocaleString('ar-EG')}﴾ `));
  }catch{box.textContent='تعذر تحميل السورة، تأكد من النت.'}
}

/* ───────── المناسبات ───────── */
function holy(){
  add(view,el('h1','','الأيام المباركة'),el('p','mute','حسب تقويم أم القرى. التاريخ الرسمي في تونس يعتمد على رؤية الهلال.'));
  const f=new Intl.DateTimeFormat('en-u-ca-islamic-umalqura',{timeZone:'UTC',day:'numeric',month:'numeric'});
  const start=Date.parse(ymd(Date.now())+'T12:00:00Z'),found=new Set();
  for(let i=0;i<385;i++){
    const d=start+i*864e5,p=Object.fromEntries(f.formatToParts(d+store.get('hijri',0)*864e5).map(x=>[x.type,+x.value]));
    for(const [m,day,name] of HOLY)if(p.month===m&&p.day===day&&!found.has(name)){
      found.add(name);
      view.append(add(el('div','card row'),add(el('div'),el('b','',name),el('p','mute',new Intl.DateTimeFormat('ar-TN',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(d))),el('span','n',i?`بعد ${i} يوم`:'اليوم')));
    }
  }
}
/* ───────── الإعدادات ───────── */
function more(){
  add(view,el('h1','','الإعدادات'),notice&&el('p','card',notice),btn('🔔 فعل الإشعارات',enableNotify,'gold wide'),
    btn('📅 أضف صلوات 60 يوم لتقويم الجوال',downloadCalendar,'wide'),
    el('p','mute','التقويم ينبهك حتى والتطبيق مقفل.'));
  const q=21.4225*Math.PI/180,p=BEJA.lat*Math.PI/180,dl=(39.8262-BEJA.lng)*Math.PI/180;
  const qibla=Math.round(Math.atan2(Math.sin(dl),Math.cos(p)*Math.tan(q)-Math.sin(p)*Math.cos(dl))*180/Math.PI);
  add(view,el('h2','','القبلة'),el('p','card',`من باجة: ${qibla} درجة من الشمال باتجاه الشرق (جنوب الشرق). استعمل بوصلة الجوال.`));
  add(view,el('h2','','ضبط المواقيت (دقائق)'),el('p','mute','إذا أذان مسجدكم يختلف، عدل هنا.'));
  const adj=store.get('adj',{});
  for(const k of FARD){
    const set=d=>{adj[k]=(adj[k]||0)+d;store.set('adj',adj);render()};
    view.append(add(el('div','card row'),el('span','',`${NAMES[k]} ${clock(dayTimes()[k])}`),add(el('span','row'),btn('−',()=>set(-1)),el('b','',String(adj[k]||0)),btn('+',()=>set(1)))));
  }
  const h=store.get('hijri',0),shift=d=>{store.set('hijri',h+d);render()};
  add(view,el('h2','','تصحيح التاريخ الهجري'),add(el('div','card row'),btn('− يوم',()=>shift(-1)),el('b','',String(h)),btn('+ يوم',()=>shift(1))));
}
/* ───────── القروب ───────── */
let db=null, uid=null, stop=null;
const script=src=>new Promise((ok,no)=>{const s=el('script');s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
async function connect(){
  if(db)return;
  for(const m of ['app','auth','database'])await script(`https://www.gstatic.com/firebasejs/10.12.2/firebase-${m}-compat.js`);
  if(!firebase.apps.length)firebase.initializeApp(window.FIREBASE_CONFIG);
  uid=(await firebase.auth().signInAnonymously()).user.uid;
  db=firebase.database();
}
async function group(){
  add(view,el('h1','','القروب'));
  if(!window.FIREBASE_CONFIG?.apiKey)return view.append(el('p','card','القروب لسه ما تفعل. صاحب التطبيق يضيف بيانات Firebase في ملف config.js.'));
  const me=store.get('me',null);
  if(!me){
    const form=el('form','card'), name=el('input'), code=el('input'), box=el('div');
    name.placeholder='اسمك';name.maxLength=30;code.placeholder='رمز القروب (8 خانات على الأقل)';code.minLength=8;
    name.required=code.required=true;name.className=code.className='wide';
    form.style.display='block';
    add(form,name,code,el('button','gold wide','ادخل'));
    form.onsubmit=e=>{e.preventDefault();store.set('me',{name:name.value.trim()||'مجهول',code:code.value.trim().replace(/[.#$\[\]\/]/g,'-')});render()};
    return view.append(form);
  }
  const msgs=el('div');msgs.id='msgs';
  const form=el('form'), input=el('input');input.placeholder='اكتب رسالتك';input.maxLength=500;
  add(view,btn('تغيير الاسم أو القروب',()=>{store.set('me',null);render()}),msgs,add(form,input,el('button','gold','إرسال')));
  try{await connect()}catch{return msgs.append(el('p','card','تعذر الاتصال بالقروب. تأكد من النت ومن إعدادات Firebase.'))}
  if(!msgs.isConnected)return;
  const ref=db.ref('rooms/'+me.code), q=ref.limitToLast(100);
  const show=snap=>{const m=snap.val(), d=el('div','msg'+(m.uid===uid?' me':''));
    msgs.append(add(d,el('small','',`${m.name} · ${clock(m.at)}`),el('span','',m.text)));msgs.scrollTop=msgs.scrollHeight};
  q.on('child_added',show,()=>msgs.append(el('p','card','ما عندك صلاحية، تأكد من قواعد قاعدة البيانات.')));
  stop=()=>q.off('child_added',show);
  form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(!text)return;input.value='';
    ref.push({uid,name:me.name,text,at:firebase.database.ServerValue.TIMESTAMP}).catch(()=>{input.value=text})};
}

/* ───────── التنقل ───────── */
const TABS={home:['🕌\nالصلاة',home],adhkar:['📿\nالأذكار',adhkar],quran:['📖\nالقرآن',quran],holy:['🌙\nالمناسبات',holy],group:['💬\nالقروب',group],more:['⚙️\nالمزيد',more]};
let tab='home';
const go=k=>{tab=k;surah=null;render();scrollTo(0,0)};
function render(){
  stop?.();stop=null;view.replaceChildren();
  document.body.dataset.sky=period()[0];
  $('#nav').replaceChildren(...Object.entries(TABS).map(([k,[t]])=>btn(t,()=>{if(k==='adhkar')cat=null;go(k)},k===tab?'on':'')));
  TABS[tab][1]();
}
function tick(){
  const next=upcoming()[0],key=period()[0],c=$('#count');
  if(c){c.textContent=hms(next.at-Date.now());if(shown!==next.at+key)render()}
  document.body.dataset.sky=key;
  const t=dayTimes();
  for(const k of FARD){
    const late=Date.now()-t[k];
    if(late>=0&&late<60000&&store.get('last',0)!==t[k]){store.set('last',t[k]);notify(`حان وقت صلاة ${NAMES[k]}`,'حي على الصلاة، حي على الفلاح')}
  }
}
navigator.serviceWorker?.register('sw.js').catch(()=>{});
render();setInterval(tick,1000);
