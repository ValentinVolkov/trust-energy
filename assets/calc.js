(()=>{
const root=document.getElementById('cable-calc');
if(!root)return;
const $=id=>document.getElementById('calc-'+id);
const num=id=>parseFloat(String($(id).value).replace(',','.'))||0;
const f=x=>String(+x.toFixed(1)).replace('.',',');
// [сечение, мм²; открыто, А; скрыто 2-жильный (1 фаза), А; скрыто 3-жильный (3 фазы), А] — ПУЭ 1.3.4 и 1.3.5
const T={
 cu:[[1.5,23,18,15],[2.5,30,25,21],[4,41,32,27],[6,50,40,34],[10,80,55,50],[16,100,80,70],[25,140,100,85],[35,170,125,100],[50,215,160,135],[70,270,195,175],[95,330,245,215],[120,385,295,250]],
 al:[[2.5,24,19,16],[4,32,25,21],[6,39,31,26],[10,60,42,38],[16,75,60,55],[25,105,75,65],[35,130,95,75],[50,165,125,105],[70,210,150,135],[95,255,190,165],[120,295,230,190]]};
const RHO={cu:.0175,al:.028},BR=[6,10,16,20,25,32,40,50,63,80,100,125];
const BOT='https://t.me/trust2027energy_bot';
const tg=window.Telegram&&Telegram.WebApp,inTg=!!(tg&&tg.initData);
if(inTg){tg.ready();tg.expand()}
let mode='p';

function draw(S,mat,n){
 const g=$('g');
 if(!S){g.innerHTML='';return}
 const rc=Math.sqrt(S/Math.PI),ri=rc+.8,d=ri/Math.sin(Math.PI/n),R=d+ri+1,k=Math.min(6,54/R);
 const C=n===3?['#8a5a3b','#2f6fb3','url(#calc-pe)']:['#8a5a3b','#1d1d1f','#9a9a9a','#2f6fb3','url(#calc-pe)'];
 let h=`<circle cx="60" cy="60" r="${R*k}" fill="#cfd6dc"/>`;
 for(let a=0;a<n;a++){
  const t=-Math.PI/2+2*Math.PI*a/n,x=60+d*k*Math.cos(t),y=60+d*k*Math.sin(t);
  h+=`<circle cx="${x}" cy="${y}" r="${ri*k}" fill="${C[a]}"/><circle cx="${x}" cy="${y}" r="${rc*k}" fill="${mat==='cu'?'#d98c4c':'#c3cbd2'}"/>`;
 }
 g.innerHTML=h;
}

function show(r){
 const m=$('msgs');m.innerHTML='';
 const put=o=>Object.keys(o).forEach(k=>$(k).textContent=o[k]);
 const msg=t=>m.insertAdjacentHTML('beforeend',`<p>${t}</p>`);
 let start='cable';
 if(!r){
  put({S:'—',mark:'Введите мощность или ток',vI:'—',vN:'—',vD:'—',vU:'—'});draw(0);
 }else if(!r.S){
  put({S:'—',mark:'Вне таблицы',vI:f(r.I),vN:r.In,vD:'—',vU:'—'});draw(0);
  msg(`Ток ${f(r.I)} А выше табличного максимума (${r.max} А). Нужен индивидуальный расчёт.`);
 }else{
  const n=r.ph===1?3:5;
  put({S:f(r.S),mark:`${r.mat==='cu'?'ВВГнг-LS':'АВВГнг-LS'} ${n}×${f(r.S)}`,vI:f(r.I),vN:r.In,vD:r.Id,vU:f(r.drop)});
  if(r.S>r.Sh)msg(`Сечение увеличено с ${f(r.Sh)} до ${f(r.S)} мм² из-за падения напряжения на длине ${f(r.L)} м.`);
  if(r.drop>r.dvMax)msg('Падение напряжения выше допустимого даже на максимальном сечении из таблицы.');
  if(r.mat==='al')msg('Для внутренней проводки в жилых домах ПУЭ требует медь.');
  draw(r.S,r.mat,n);
  start=`cable_${String(r.S).replace('.','-')}_${r.In}`;
 }
 $('cta').href=`${BOT}?start=${start}`;
}

function calc(){
 const ph=+$('ph').value,cf=+$('cf').value,mat=$('mat').value,hid=$('lay').value==='h';
 const L=num('len'),dvMax=num('dv')||5,U=ph===1?220:380,q=Math.sqrt(3);
 const I=mode==='i'?num('i'):num('p')*1000/((ph===1?1:q)*U*cf);
 if(!(I>0))return show(null);
 const In=BR.find(b=>b>=I)||Math.ceil(I/10)*10,col=!hid?1:ph===1?2:3,rows=T[mat];
 const h=rows.findIndex(r=>r[col]>=In);
 if(h<0)return show({I,In,max:rows[rows.length-1][col]});
 const dr=r=>(ph===1?2:q)*I*L*RHO[mat]/r[0]/U*100;
 let j=h;
 while(j<rows.length-1&&dr(rows[j])>dvMax)j++;
 const r=rows[j];
 show({I,In,ph,mat,L,dvMax,S:r[0],Sh:rows[h][0],Id:r[col],drop:dr(r)});
}

root.addEventListener('input',calc);
root.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>{
 mode=b.dataset.mode;
 root.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
 $('fp').hidden=mode!=='p';$('fi').hidden=mode!=='i';
 calc();
}));
$('cta').addEventListener('click',e=>{if(inTg){e.preventDefault();tg.openTelegramLink($('cta').href)}});
calc();
})();
