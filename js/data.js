/* NEON LEDGER PWA · 数据层(localStorage,无服务端) */
const CATS = {
  expense:[
    {id:'food', n:'餐饮', c:'#fcee0a'},
    {id:'fruit',n:'果蔬', c:'#3dff7c'},
    {id:'trans',n:'交通', c:'#00f0ff'},
    {id:'shop', n:'购物', c:'#b967ff'},
    {id:'home', n:'居家', c:'#ff9e00'},
    {id:'fun',  n:'休闲', c:'#ff2a6d'},
    {id:'med',  n:'医疗', c:'#ff003c'},
    {id:'study',n:'学习', c:'#9dff00'},
    {id:'gift', n:'人情', c:'#ff87d7'},
    {id:'oth_e',n:'其他', c:'#8899aa'}
  ],
  income:[
    {id:'salary', n:'工资', c:'#3dff7c'},
    {id:'bonus',  n:'绩效', c:'#fcee0a'},
    {id:'part',   n:'兼职', c:'#00f0ff'},
    {id:'invest', n:'理财', c:'#b967ff'},
    {id:'red',    n:'补贴', c:'#ff9e00'},
    {id:'payback',n:'报销', c:'#8899aa'}
  ]
};
const catMap = {}; [...CATS.expense,...CATS.income].forEach(c=>catMap[c.id]=c);

const KEY='neon_ledger_pwa_v1';
const pad=n=>String(n).padStart(2,'0');
const dkey=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const WD=['周日','周一','周二','周三','周四','周五','周六'];
let today=new Date();
/* 应用长时间挂后台后跨天:回到前台时刷新"今天",返回是否跨天 */
function refreshToday(){const n=new Date();const changed=dkey(n)!==dkey(today);today=n;return changed}

/* 演示种子数据(近 6 个月,固定随机种子) */
function seed(){
  const rnd=(s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296})(20261122);
  const spots=[['food',[12,18,26,42,68,96]],['fruit',[10,16,24,38]],['trans',[4,8,15,32,68]],['shop',[45,98,168,286,420]],
    ['home',[22,58,120]],['fun',[30,52,88]],['med',[18,46,150]],['study',[15,39,88]],['gift',[80,150,260]],['oth_e',[8,26]]];
  const notes={food:['工作午餐','食堂','早餐','咖啡','商务宴请','加班餐'],fruit:['生鲜','水果'],trans:['地铁','打车','高铁','加油','停车'],
    shop:['办公用品','打印耗材','日用','衬衫'],home:['水电费','物业','宽带','洗衣'],fun:['电影','健身','书费'],med:['门诊','药品','体检'],
    study:['书籍','培训'],gift:['节日慰问','随礼'],oth_e:['快递','杂项']};
  const tx=[];let id=1;
  for(let back=0;back<185;back++){
    const d=new Date(today); d.setDate(d.getDate()-back);
    const n=back<12?1+Math.floor(rnd()*3):Math.floor(rnd()*3.4);
    for(let i=0;i<n;i++){
      const s=spots[Math.floor(rnd()*spots.length)];
      const amt=s[1][Math.floor(rnd()*s[1].length)] + Math.round(rnd()*7);
      tx.push({id:id++,type:'expense',cat:s[0],amount:amt,date:dkey(d),
        note:notes[s[0]][Math.floor(rnd()*notes[s[0]].length)],t:Math.floor(rnd()*86400)});
    }
    if(d.getDate()===1) tx.push({id:id++,type:'income',cat:'salary',amount:12800,date:dkey(d),note:'月工资',t:36000});
    if(d.getDate()===18) tx.push({id:id++,type:'income',cat:'red',amount:Math.round(300+rnd()*500),date:dkey(d),note:'交通补贴',t:40000});
  }
  if(!tx.some(t=>t.date===dkey(today)))
    tx.push({id:id++,type:'expense',cat:'food',amount:18,date:dkey(today),note:'早餐',t:28800});
  return tx;
}

const FONTS=[{v:.9,n:'小'},{v:1,n:'标准'},{v:1.15,n:'大'},{v:1.3,n:'特大'}];
function defaultSet(){return {scan:true,glitch:true,remind:true,round:false,fontScale:1}}
function fresh(){
  const m=`${today.getFullYear()}-${pad(today.getMonth()+1)}`;
  return {txns:seed(),trash:[],budget:{total:5000,food:1200,trans:400,shop:900,fun:300},
    set:defaultSet(),view:m};
}
/* 空白账本:正式启用时使用 */
function emptyState(){
  return {txns:[],trash:[],budget:{total:0},set:defaultSet(),view:dkey(today).slice(0,7)};
}

let S=load();
function load(){
  try{
    const r=JSON.parse(localStorage.getItem(KEY));
    if(r&&Array.isArray(r.txns)){
      r.trash=Array.isArray(r.trash)?r.trash:[];
      r.budget=r.budget&&typeof r.budget==='object'?r.budget:{total:0};
      r.set=Object.assign(defaultSet(),r.set||{});
      if(!FONTS.some(f=>f.v===r.set.fontScale))r.set.fontScale=1;
      r.view=/^\d{4}-\d{2}$/.test(r.view||'')?r.view:dkey(today).slice(0,7);
      return r;
    }
  }catch(e){}
  const f=fresh(); save(f); return f;
}
function save(x){ try{localStorage.setItem(KEY,JSON.stringify(x||S))}catch(e){} }

/* ---------- 完整备份 / 恢复 ---------- */
function backupJSON(){
  return JSON.stringify({app:'neon-ledger',kind:'full-backup',version:1,exportedAt:new Date().toISOString(),data:S});
}
function sanitizeTxn(t){
  if(!t||typeof t!=='object')return null;
  if(t.type!=='expense'&&t.type!=='income')return null;
  if(typeof t.amount!=='number'||!(t.amount>0))return null;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(t.date||''))return null;
  if(!catMap[t.cat])return null;
  return {id:Number(t.id)||Math.floor(Math.random()*1e9),type:t.type,cat:t.cat,
    amount:Math.round(t.amount*100)/100,date:t.date,note:String(t.note||'').slice(0,24),
    t:Math.max(0,Math.min(86399,Number(t.t)||0))};
}
function parseBackup(text){
  let o; try{o=JSON.parse(text)}catch(e){return {ok:false,msg:'文件不是有效的 JSON'}}
  const d=o&&o.data;
  if(!d||!Array.isArray(d.txns))return {ok:false,msg:'缺少备份数据,请选用本应用导出的备份文件'};
  const txns=[]; for(const t of d.txns){const s=sanitizeTxn(t);if(s)txns.push(s)}
  const trash=[]; if(Array.isArray(d.trash))for(const t of d.trash){const s=sanitizeTxn(t);if(s)trash.push(s)}
  const budget={total:0};
  if(d.budget&&typeof d.budget==='object'){
    for(const [k,v] of Object.entries(d.budget)){
      if((k==='total'||catMap[k])&&typeof v==='number'&&v>=0)budget[k]=Math.round(v*100)/100;
    }
  }
  const set=Object.assign(defaultSet(),d.set||{});
  for(const k of Object.keys(set))if(k!=='fontScale')set[k]=!!set[k];
  set.fontScale=FONTS.some(f=>f.v===set.fontScale)?set.fontScale:1;
  let view=/^\d{4}-\d{2}$/.test(d.view||'')?d.view:dkey(today).slice(0,7);
  if(view>dkey(today).slice(0,7))view=dkey(today).slice(0,7);
  return {ok:true,count:txns.length,data:{txns,trash:trash.slice(0,30),budget,set,view}};
}