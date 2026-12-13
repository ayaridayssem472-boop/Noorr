'use strict';
// حساب فلكي لمواقيت باجة (يشتغل بدون نت)
const BEJA={lat:36.7256,lng:9.1817};
const R=Math.PI/180;
const sin=d=>Math.sin(d*R),cos=d=>Math.cos(d*R),tan=d=>Math.tan(d*R);
const fix=(a,n)=>(a%n+n)%n;
function sun(jd){
  const D=jd-2451545,g=fix(357.529+0.98560028*D,360),q=fix(280.459+0.98564736*D,360),L=fix(q+1.915*sin(g)+0.02*sin(2*g),360),e=23.439-3.6e-7*D;
  const ra=fix(Math.atan2(cos(e)*sin(L),cos(L))/R/15,24);
  return {dec:Math.asin(sin(e)*sin(L))/R,eqt:fix(q/15-ra+12,24)-12};
}
// القيم المرجعة: أوقات UTC بالميلي ثانية
// فروق الضبط على جدول باجة لشهر ديسمبر 2026 (دقائق)
const BASE={Fajr:-2.5,Sunrise:0,Dhuhr:7,Asr:-0.15,Maghrib:5,Isha:2.6};
function calcTimes(y,m,d,adj={}){
  const day0=Date.UTC(y,m-1,d),jd=day0/864e5+2440587.5-BEJA.lng/360;
  const noon=h=>fix(12-sun(jd+h/24).eqt,24);
  const at=(angle,h,dir)=>{const dec=sun(jd+h/24).dec;
    return noon(h)+dir*Math.acos((-sin(angle)-sin(dec)*sin(BEJA.lat))/(cos(dec)*cos(BEJA.lat)))/R/15};
  const asrAngle=-Math.atan(1/(1+tan(Math.abs(BEJA.lat-sun(jd+15/24).dec))))/R;
  const h={Fajr:at(18,5,-1),Sunrise:at(0.833,6,-1),Dhuhr:noon(12),Asr:at(asrAngle,15,1),Maghrib:at(0.833,18,1),Isha:at(18,19,1)};
  return Object.fromEntries(Object.entries(h).map(([k,v])=>[k,Math.round((day0+(v-BEJA.lng/15)*36e5+(BASE[k]+(adj[k]||0))*6e4)/6e4)*6e4]));
}
if(typeof module!=='undefined')module.exports={calcTimes,BEJA};
