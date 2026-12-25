/* NEON LEDGER PWA · 主逻辑(基于原型 v1.2,增加 PWA 能力与数据安全功能) */

/* ================= 工具 ================= */
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const money=n=>'¥'+fmtN(n);
const yuan=n=>'¥'+Math.round(n).toLocaleString('en-US');
const wan=n=>n>=10000?'¥'+(n/10000).toFixed(1)+'万':yuan(n);
function fmtN(n){const [i,d]=Math.abs(n).toFixed(2).split('.');return (n<0?'-':'')+i.replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+d}
const fmtD=n=>S.set.round?Math.round(n).toLocaleString('en-US'):fmtN(n);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function calc(e){const s=e.replace(/\s/g,'');if(!s||!/^[0-9.+-]+$/.test(s)||/^[+\-]/.test(s))return 0;
  const p=s.split(/([+-])/);let t=parseFloat(p[0])||0;
  for(let i=1;i<p.length-1;i+=2){const x=parseFloat(p[i+1]);t=p[i]==='+'?t+(x||0):t-(x||0)}return Math.round(t*100)/100}
function inMonth(t,m){return t.date.slice(0,7)===m}
function sum(list,type){return list.filter(t=>t.type===type).reduce((a,t)=>a+t.amount,0)}
function monthLabel(m){const [y,mm]=m.split('-');return `${+mm}月`}
function shift(m,n){const [y,mm]=m.split('-').map(Number);const d=new Date(y,mm-1+n,1);return `${d.getFullYear()}-${pad(d.getMonth()+1)}`}
function dayLabel(k){
  const t0=dkey(today), y=dkey(new Date(today.getTime()-864e5));
  const d=new Date(k+'T00:00:00');
  if(k===t0)return '今天 · '+WD[d.getDay()];
  if(k===y)return '昨日 · '+WD[d.getDay()];
  return `${d.getMonth()+1}月${d.getDate()}日 · ${WD[d.getDay()]}`;
}
const MARK={ok:'ok',warn:'warn',del:'trash',ban:'ban',info:'info'};
let toastT;
function toast(msg,kind){
  const el=$('#toast');
  el.innerHTML=(kind?`<span class="tk">${ic(MARK[kind]||'ok',26)}</span>`:'')+msg;
  el.classList.add('show');
  clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),1500);
}
const segBar=(c,p)=>`width:${p}%;background:repeating-linear-gradient(90deg,${c} 0 5px,transparent 5px 7px)`;
function applyFx(){
  $('#vp').classList.toggle('no-scan',!S.set.scan);
  $('#vp').classList.toggle('no-glitch',!S.set.glitch);
}
function applyFont(){document.documentElement.style.setProperty('--fs',S.set.fontScale)}
function buzz(ms){try{if(navigator.vibrate&&(!navigator.userActivation||navigator.userActivation.hasBeenActive))navigator.vibrate(ms)}catch(e){}}
function downloadBlob(content,name,type){
  const blob=new Blob([content],{type});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}

/* ================= 页面渲染 ================= */
let draft=null, editingId=null, statsType='expense', homeQuery='', homeCat='';

function renderHome(){
  const m=S.view, all=S.txns.filter(t=>inMonth(t,m));
  const exp=sum(all,'expense'), inc=sum(all,'income'), bal=inc-exp;
  const bt=S.budget.total||0, usedPct=bt?Math.min(100,exp/bt*100):0;
  const left=bt-exp;
  const isCur=m===dkey(today).slice(0,7);
  const dim=new Date(+m.slice(0,4),+m.slice(5,7),0).getDate();
  const elapsed=isCur?today.getDate():dim;
  const remain=isCur?dim-today.getDate()+1:0;
  const perDay=left>0&&remain>0?left/remain:0;
  const cls=usedPct>=100?'danger':usedPct>=80?'warn':'';
  const C=2*Math.PI*28;
  const ringC=usedPct>=100?'var(--red)':usedPct>=80?'var(--warn)':'var(--cyan)';
  const freq={};S.txns.forEach(t=>{if(t.type==='expense')freq[t.cat]=(freq[t.cat]||0)+1});
  const frequent=[...CATS.expense].sort((a,b)=>(freq[b.id]||0)-(freq[a.id]||0)).slice(0,5);

  $('#pages').querySelector('[data-page=home]').innerHTML=`
  <div class="head">
    <div><div class="title">本月概览</div><div class="sub">${m.replace('-','年')}月账单 // 共 ${all.length} 笔</div></div>
    ${monthNavHTML(m)}
  </div>
  <div class="hero${usedPct>=100?' over':''}">
    <div class="lbl">${usedPct>=100?'预算超支 // OVER BUDGET':'本月支出 // Monthly Burn'}</div>
    <div class="big">${money(exp)}</div>
    <div class="row">
      <div>收 入<b style="color:var(--green)">${money(inc)}</b></div>
      <div>结 余<b>${money(bal)}</b></div>
      <div>日 均<b>${money(exp/Math.max(1,elapsed))}</b></div>
    </div>
    <div class="hero-foot">LEDGER.SYS // 本地存储 // SYS.OK</div>
  </div>
  <div class="card">
    <h3>预算执行 <span class="pill ${cls}">${usedPct>=100?'已超支':(bt?'剩余 '+money(Math.max(0,left)):'未设预算')}</span></h3>
    <div class="budget">
      <div class="ring"><svg width="64" height="64"><circle cx="32" cy="32" r="28" stroke="#1a1a26" stroke-width="6" fill="none"/>
        <circle cx="32" cy="32" r="28" stroke="${ringC}" stroke-width="6" fill="none"
          stroke-dasharray="${C}" stroke-dashoffset="${C*(1-usedPct/100)}" style="transition:stroke-dashoffset .6s"/></svg>
        <span class="pct">${Math.round(usedPct)}%</span></div>
      <div class="info">
        <div class="t">月度预算 ${money(bt)} · 已用 ${money(exp)}</div>
        <div class="d">${isCur?`剩余 ${remain} 天,日均可用 <b style="color:var(--cyan);font-weight:600">${money(perDay)}</b>`:`账期 ${dim} 天已结束 · 日均 ${money(exp/Math.max(1,dim))}`}</div>
        <div class="d" style="margin-top:5px;cursor:pointer;color:var(--cyan)" data-go="budget">管理预算 ›</div>
      </div>
    </div>
  </div>
  <div class="sec-label">快捷记账 // Quick</div>
  <div class="quick">${frequent.map(c=>`<div class="q" data-quick="${c.id}"><i style="color:${c.c}">${ic(c.id,22)}</i><span>${c.n}</span></div>`).join('')}</div>
  <div class="sec-label">账单明细<span class="lnk" data-go="stats">统计报表 ›</span></div>
  <div class="searchrow">
    <input id="q" placeholder="搜索摘要 / 分类…" value="${esc(homeQuery)}">
    <span class="fchip ${homeCat?'on':''}" id="fchip">${homeCat?esc(catMap[homeCat].n)+' ×':'筛选'}</span>
  </div>
  <div id="txnList"></div>`;
  drawTxnList();
  $('#q').oninput=e=>{homeQuery=e.target.value;drawTxnList()};
  $('#fchip').onclick=()=>{
    if(homeCat){homeCat='';renderHome();return}
    actions('按分类筛选 // FILTER',[{label:'全部分类',act:()=>{homeCat='';closeAll();renderHome()}},
      ...[...CATS.expense,...CATS.income].map(c=>({label:`${ic(c.id,16)} ${c.n}`,act:()=>{homeCat=c.id;closeAll();renderHome()}})),
      {label:'取消',c:1,act:closeAll}]);
  };
  bindCommon();
}
function drawTxnList(){
  const m=S.view, q=homeQuery.trim().toLowerCase();
  const list=S.txns.filter(t=>inMonth(t,m)
    &&(!homeCat||t.cat===homeCat)
    &&(!q||(t.note||'').toLowerCase().includes(q)||(catMap[t.cat]||{n:''}).n.toLowerCase().includes(q)));
  const map={};list.forEach(t=>{(map[t.date]=map[t.date]||[]).push(t)});
  Object.keys(map).forEach(k=>map[k].sort((a,b)=>b.t-a.t));
  const days=Object.keys(map).sort().reverse();
  $('#txnList').innerHTML=days.length?days.map(d=>`
    <div class="day-head"><span>${dayLabel(d)}</span><span>支出 ${fmtD(sum(map[d],'expense'))}</span></div>
    <div class="card" style="padding:2px 12px;margin-bottom:0">${map[d].map(rowHTML).join('')}</div>`).join('')
    :`<div class="empty"><div class="e">${ic('oth_e',34)}</div>${homeQuery||homeCat?'无匹配记录 // NO MATCH':'本月暂无记账记录<br>点下方 ＋ 新建第一笔'}</div>`;
  $$('#txnList [data-id]').forEach(el=>el.onclick=()=>detail(+el.dataset.id));
}

function monthNavHTML(m){
  const cur=dkey(today).slice(0,7);
  return `<div class="month-nav"><span data-mv="-1">‹</span><b data-mpick="1" title="点击跳转月份">${m.replace('-','年')}月</b><span data-mv="1" class="${m>=cur?'off':''}">›</span></div>`;
}

function rowHTML(t){
  const c=catMap[t.cat]||{c:'#8899aa',n:'其他'};
  const time=new Date(+t.date.slice(0,4),+t.date.slice(5,7)-1,+t.date.slice(8,10),0,0,t.t);
  const hh=`${pad(time.getHours())}:${pad(time.getMinutes())}`;
  return `<div class="txn" data-id="${t.id}">
    <div class="ic" style="color:${c.c}">${ic(t.cat,19)}</div>
    <div class="m"><div class="n">${c.n}${t.note?' · '+esc(t.note):''}</div><div class="s">${hh}</div></div>
    <div class="a ${t.type==='income'?'in':''}">${t.type==='income'?'+':'−'}${fmtD(t.amount)}</div></div>`;
}

function renderStats(){
  const m=S.view, months=[...Array(6)].map((_,i)=>shift(m,i-5));
  const vals=months.map(x=>{const list=S.txns.filter(t=>inMonth(t,x));
    return {x,expense:list.filter(t=>t.type==='expense').reduce((a,t)=>a+t.amount,0),
      income:list.filter(t=>t.type==='income').reduce((a,t)=>a+t.amount,0)}});
  const max=Math.max(1,...vals.map(v=>v[statsType]));
  const all=S.txns.filter(t=>inMonth(t,m));
  const exp=sum(all,'expense'), inc=sum(all,'income');
  const by={};
  all.filter(t=>t.type===statsType).forEach(t=>by[t.cat]=(by[t.cat]||0)+t.amount);
  const tot=Object.values(by).reduce((a,b)=>a+b,0);
  const list=Object.entries(by).sort((a,b)=>b[1]-a[1]);
  const R=42, C=2*Math.PI*R; let acc=0;
  const biggest=all.reduce((a,t)=>t.amount>(a?.amount||0)?t:a,null);
  const days=new Date(+m.slice(0,4),+m.slice(5,7),0).getDate();
  const isCurM=m===dkey(today).slice(0,7);
  const denom=isCurM?today.getDate():days;
  const top=list.slice(0,5), rest=list.slice(5), restSum=rest.reduce((a,x)=>a+x[1],0);
  const prevExp=sum(S.txns.filter(t=>inMonth(t,shift(m,-1))),'expense');
  const mom=prevExp?Math.round((exp-prevExp)/prevExp*100):0;
  const dayArr=[...Array(days)].map((_,i)=>sum(all.filter(t=>t.type==='expense'&&+t.date.slice(8,10)===i+1),'expense'));
  const maxd=Math.max(1,...dayArr);

  $('#pages').querySelector('[data-page=stats]').innerHTML=`
  <div class="head"><div><div class="title">统计报表</div><div class="sub">${m.replace('-','年')}月汇总 // ANALYTICS</div></div>${monthNavHTML(m)}</div>
  <div class="seg" id="statSeg"><div class="e ${statsType==='expense'?'on':''}" data-st="expense">支出 EXP</div><div class="i ${statsType==='income'?'on':''}" data-st="income">收入 INC</div></div>
  <div class="card">
    <h3>近 6 个月趋势 <span class="more" style="color:${mom>0?'var(--warn)':'var(--green)'}">环比 ${mom>=0?'+':''}${mom}% · 点柱切换月</span></h3>
    <div class="bars">${vals.map(v=>`<div class="bar ${v.x===m?'cur':''}" data-bar="${v.x}">
      <span class="v">${v.x===m?Math.round(v[statsType]).toLocaleString('en-US'):''}</span>
      <div class="btrack"><div class="b" style="height:${Math.max(3,(v[statsType]/max*100))}%"></div></div>
      <span class="l">${monthLabel(v.x)}</span></div>`).join('')}</div>
  </div>
  <div class="card">
    <h3>本月逐日支出 <span class="more">${days} 天 · 峰值 ${money(maxd)}</span></h3>
    <div class="dayspark">${dayArr.map((v,i)=>`<i class="${isCurM&&i+1===today.getDate()?'cur':''}" style="height:${Math.max(3,v/maxd*100)}%"></i>`).join('')}</div>
    <div class="dsp-l"><span>1日</span><span>${Math.round(days/2)}日</span><span>${days}日</span></div>
  </div>
  <div class="card">
    <h3>分类占比 <span class="more">${list.length} 类 · ${all.filter(t=>t.type===statsType).length} 笔</span></h3>
    ${list.length?`<div class="donut-wrap">
      <div class="donut"><svg width="112" height="112" viewBox="0 0 118 118" style="transform:rotate(-90deg)">
        <circle cx="59" cy="59" r="${R}" fill="none" stroke="#1a1a26" stroke-width="13"/>
        ${list.map(([k,v])=>{const c=catMap[k]||{c:'#8899aa'};const frac=v/tot;const dash=`${frac*C} ${C}`;
          const off=-acc*C;acc+=frac;return `<circle cx="59" cy="59" r="${R}" fill="none" stroke="${c.c}" stroke-width="13"
            stroke-dasharray="${dash}" stroke-dashoffset="${off}" style="transition:stroke-dasharray .5s"/>`}).join('')}
      </svg><div class="c"><div><b>${wan(tot)}</b><span>${statsType==='expense'?'期间支出':'期间收入'}</span></div></div></div>
      <div class="legend">${top.map(([k,v])=>{const c=catMap[k]||{n:'其他',c:'#8899aa'};
        return `<div class="li"><span class="dot" style="background:${c.c}"></span><span class="nm">${c.n}</span>
        <span class="am">${fmtN(v)}</span><span class="pc">${Math.round(v/tot*100)}%</span></div>`}).join('')}${rest.length?
        `<div class="li om"><span class="dot" style="background:#1a1a26"></span><span class="nm">其余 ${rest.length} 类</span>
        <span class="am">${fmtN(restSum)}</span><span class="pc">${Math.round(restSum/tot*100)}%</span></div>`:''}</div>
    </div>`:`<div class="empty"><div class="e">${ic('chart',34)}</div>本期无${statsType==='expense'?'支出':'收入'}记录</div>`}
  </div>
  <div class="tri">
    <div><b>${wan(exp)}</b><span>期间支出</span></div>
    <div><b>${wan(inc)}</b><span>期间收入</span></div>
    <div><b>${all.length}</b><span>记录笔数</span></div>
  </div>
  <div class="tri" style="margin-top:9px">
    <div><b>${yuan(exp/Math.max(1,denom))}</b><span>日均支出</span></div>
    <div><b>${biggest?money(biggest.amount):'—'}</b><span>最大单笔</span></div>
    <div><b>${wan(Math.max(0,inc-exp))}</b><span>累计结余</span></div>
  </div>
  <div class="card" style="margin-top:12px">
    <h3>分类明细</h3>
    ${list.map(([k,v])=>{const c=catMap[k]||{n:'其他',c:'#8899aa'};
      return `<div class="bline"><div class="tp"><span style="color:${c.c}">${ic(k,18)}</span>${c.n}
      <span class="am"><b>${money(v)}</b> · ${Math.round(v/tot*100)}%</span></div>
      <div class="track"><i style="${segBar(c.c,v/tot*100)}"></i></div></div>`}).join('')||'<div class="empty">暂无数据</div>'}
  </div>`;
  bindCommon();
}

function renderBudget(){
  const m=S.view, all=S.txns.filter(t=>inMonth(t,m)&&t.type==='expense');
  const by={};all.forEach(t=>by[t.cat]=(by[t.cat]||0)+t.amount);
  const exp=all.reduce((a,t)=>a+t.amount,0), bt=S.budget.total||0;
  const pct=bt?Math.min(100,exp/bt*100):0;
  const rows=CATS.expense.filter(c=>S.budget[c.id]||by[c.id]);
  const catSum=Object.entries(S.budget).filter(([k])=>k!=='total').reduce((a,[,v])=>a+(v||0),0);
  $('#pages').querySelector('[data-page=budget]').innerHTML=`
  <div class="head"><div><div class="title">预算管理</div><div class="sub">${m.replace('-','年')}月 // 点金额可修改</div></div>${monthNavHTML(m)}</div>
  <div class="hero">
    <div class="lbl">月度总预算 // Budget Cap</div>
    <div class="big">${money(bt)}</div>
    <div class="row"><div>已支出<b style="color:var(--red)">${money(exp)}</b></div><div>剩 余<b style="color:var(--green)">${money(Math.max(0,bt-exp))}</b></div>
    <div>执行率<b>${bt?Math.round(exp/bt*100):0}%</b></div></div>
    <div style="margin-top:14px;height:6px;background:#1a1a26;position:relative;z-index:1">
      <i style="display:block;height:100%;${segBar(pct>=100?'var(--red)':'var(--yellow)',pct)};transition:width .5s"></i></div>
    <div style="margin-top:12px;font-family:var(--mono);font-size:calc(10.5px*var(--fs));color:var(--cyan);position:relative;z-index:1;cursor:pointer;letter-spacing:1px" data-bedit="total">修改总预算 ›</div>
    ${bt&&catSum>bt?`<div class="hero-foot" style="color:var(--warn);position:relative;z-index:1">警告:分类预算合计 ${money(catSum)} ,超出总预算 ${money(catSum-bt)}</div>`:''}
  </div>
  <div class="card">
    <h3>分类预算 <span class="more" id="addCatBudget">＋ 添加</span></h3>
    ${rows.length?rows.map(c=>{const b=S.budget[c.id]||0,u=by[c.id]||0,p=b?Math.min(100,u/b*100):0,over=b>0&&u>b;
      return `<div class="bline"><div class="tp"><span style="color:${c.c}">${ic(c.id,18)}</span>${c.n}
      <span class="am"><b>${fmtN(u)}</b>${b?' / '+fmtN(b):' · 未设预算'}</span></div>
      <div class="track"><i style="${segBar(over?'var(--red)':c.c,p)}"></i></div>
      <div class="foot"><span>${b?(over?'超支 '+money(u-b):'剩余 '+money(b-u)):'设置后纳入监控'}</span>
      <span data-bedit="${c.id}">${b?'编辑':'设置'} ›</span></div></div>`}).join(''):'<div class="empty">尚未设置分类预算</div>'}
  </div>`;
  bindCommon();
}

function renderMe(){
  const all=S.txns, exp=sum(all,'expense');
  const days=new Set(all.map(t=>t.date)).size;
  const first=all.reduce((a,t)=>t.date<a?t.date:a,dkey(today));
  const streak=(()=>{let n=0;const set=new Set(all.map(t=>t.date));for(let i=0;i<400;i++){const d=new Date(today);d.setDate(d.getDate()-i);
    if(set.has(dkey(d)))n++;else if(i>0)break}return n})();
  $('#pages').querySelector('[data-page=me]').innerHTML=`
  <div class="head"><div><div class="title">我的</div><div class="sub">NEON LEDGER // PWA v1.0</div></div></div>
  <div class="card">
    <div class="me"><div class="avatar">V</div>
      <div><div class="n">V</div><div class="d">夜之城居民 · 连续记账 ${streak} 天 · 累计 ${days} 天有账</div>
        <div class="d">自 ${first.replace(/-/g,'/')} 起接入终端</div></div></div>
    <div class="tri">
      <div><b>${all.length}</b><span>总笔数</span></div>
      <div><b>${days}</b><span>记账天数</span></div>
      <div><b>${wan(exp)}</b><span>累计支出</span></div>
    </div>
  </div>
  ${isStandalone?'':`
  <div class="sec-label">应用 // Install</div>
  <div class="card" style="padding:2px 12px">
    <div class="row" data-act="install"><span class="g">${ic('install',19)}</span>安装到桌面<div class="r">离线可用 · 安装 ›</div></div>
  </div>`}
  <div class="sec-label">终端设置 // Config</div>
  <div class="card" style="padding:2px 12px">
    <div class="row" data-act="scan"><span class="g">${ic('scan',19)}</span>CRT 扫描线<div class="r"><div class="sw ${S.set.scan?'on':''}"></div></div></div>
    <div class="row" data-act="glitch"><span class="g">${ic('zap',19)}</span>故障特效<div class="r"><div class="sw ${S.set.glitch?'on':''}"></div></div></div>
    <div class="row" data-act="remind"><span class="g">${ic('remind',19)}</span>每日 21:00 提醒 · 应用内<div class="r"><div class="sw ${S.set.remind?'on':''}"></div></div></div>
    <div class="row" data-act="round"><span class="g">${ic('round',19)}</span>金额取整显示<div class="r"><div class="sw ${S.set.round?'on':''}"></div></div></div>
    <div class="row" data-act="font"><span class="g">${ic('font',19)}</span>字体大小<div class="r">${FONTS.find(f=>f.v===S.set.fontScale).n} ›</div></div>
  </div>
  <div class="sec-label">数据管理 // Data</div>
  <div class="card" style="padding:2px 12px">
    <div class="row" data-act="export"><span class="g">${ic('export',19)}</span>导出账单<div class="r">CSV ›</div></div>
    <div class="row" data-act="backup"><span class="g">${ic('export',19)}</span>备份数据<div class="r">JSON 完整备份 ›</div></div>
    <div class="row" data-act="import"><span class="g">${ic('import',19)}</span>恢复备份<div class="r">从备份文件 ›</div></div>
    <div class="row" data-act="cats"><span class="g">${ic('tag',19)}</span>分类管理<div class="r">${CATS.expense.length} 支出 · ${CATS.income.length} 收入 ›</div></div>
    <div class="row" data-act="recycle"><span class="g">${ic('trash',19)}</span>最近删除<div class="r">${(S.trash||[]).length} 条 ›</div></div>
    <div class="row" data-act="reset"><span class="g">${ic('reset',19)}</span>重置演示数据<div class="r">›</div></div>
    <div class="row danger" data-act="wipe"><span class="g">${ic('trash',19)}</span>清空所有数据<div class="r">正式启用 ›</div></div>
  </div>
  <div class="sec-label">关于 // About</div>
  <div class="card" style="padding:2px 12px">
    <div class="row" data-act="about"><span class="g">${ic('info',19)}</span>关于本应用<div class="r">›</div></div>
  </div>
  <div class="empty" style="font-size:calc(10px*var(--fs));padding:18px;letter-spacing:1px">PWA 完整预览版 · 数据仅存于本机浏览器 · 离线可用<br>不含服务端、账号与云同步;换机前请先备份</div>`;
  bindCommon();
}

/* ================= 记一笔面板 ================= */
function openSheet(opt={}){
  draft={type:opt.type||'expense',cat:opt.cat||null,expr:opt.expr===undefined?'':String(opt.expr),
    date:opt.date||dkey(today),note:opt.note||''};
  editingId=opt.id||null;
  $('#dateInput').max=dkey(today);
  $('#sheetTitle').textContent=editingId?'编辑记录 // EDIT':'记一笔 // ENTRY';
  $$('#sheet .type-seg div').forEach(d=>d.classList.toggle('on',d.dataset.type===draft.type));
  renderCats();syncSheet();
  $('#scrim').classList.add('show');$('#sheet').classList.add('show');
}
function closeSheet(){$('#sheet').classList.remove('show');$('#scrim').classList.remove('show');editingId=null}
function renderCats(){
  const list=CATS[draft.type];
  $('#catGrid').innerHTML=list.map(c=>`<div class="gc ${draft.cat===c.id?'on':''}" data-cat="${c.id}" style="color:${c.c}">
    <i>${ic(c.id,21)}</i><span>${c.n}</span></div>`).join('');
}
function syncSheet(){
  const v=calc(draft.expr);
  $('#amtVal').textContent=fmtN(v);
  $('#amtExp').textContent=draft.expr&&draft.expr!=='0'?draft.expr:'';
  $('#noteInput').value=draft.note||'';
  $('#dateInput').value=draft.date;
  $('#dateChip').textContent=dayLabel(draft.date).split(' · ')[0];
}
function key(k){
  if(k==='save')return commit();
  buzz(8);
  if(k==='del'){draft.expr=draft.expr.slice(0,-1);return syncSheet()}
  if(k==='+'||k==='-'){
    if(!draft.expr||/[-+]$/.test(draft.expr))return;
    draft.expr+=k;return syncSheet();
  }
  const last=draft.expr.split(/[-+]/).pop();
  if(k==='.'){if(last.includes('.'))return;draft.expr+=last===''?'0.':last==='0'?'.':'.';return syncSheet()}
  if(k==='00'){if(!draft.expr||/[-+]$/.test(draft.expr)||last==='0')return;draft.expr+='00';return syncSheet()}
  if(last==='0'&&k!=='0'){draft.expr=draft.expr.slice(0,-1)+k;return syncSheet()}
  if(draft.expr.length>=14)return;
  draft.expr+=k;syncSheet();
}
function commit(){
  const v=calc(draft.expr);
  if(v<=0)return toast('请输入大于 0 的金额','ban');
  if(!draft.cat)return toast('请先选择分类','ban');
  if(draft.date>dkey(today))return toast('不能记录未来日期','ban');
  if(editingId){
    const t=S.txns.find(x=>x.id===editingId);
    Object.assign(t,{type:draft.type,cat:draft.cat,amount:v,date:draft.date,note:draft.note});
    toast('记录已更新 // SYNCED','ok');
  }else{
    const now=new Date();
    S.txns.push({id:Date.now()%1e9+Math.floor(Math.random()*1000),type:draft.type,cat:draft.cat,amount:v,date:draft.date,
      note:draft.note,t:now.getHours()*3600+now.getMinutes()*60});
    const m=draft.date.slice(0,7); if(m!==S.view&&m<=dkey(today).slice(0,7)) S.view=m;
    const over=m===S.view&&S.budget.total&&sum(S.txns.filter(t=>inMonth(t,m)),'expense')>S.budget.total;
    toast(over?'警告:本月预算已超支':'写入成功 // '+money(v),over?'warn':'ok');
  }
  buzz(25);
  save();closeSheet();renderAll();jolt();
}
function jolt(){const vp=$('#vp');vp.classList.remove('jolt');void vp.offsetWidth;vp.classList.add('jolt');setTimeout(()=>vp.classList.remove('jolt'),300)}

/* ================= 预算编辑 ================= */
let bEdit=null,bVal='';
function openBudget(id){
  bEdit=id;bVal=String(S.budget[id]||0).replace(/\.00$/,'');
  $('#bTitle').textContent=id==='total'?'设置月度总预算':`${catMap[id].n} 预算`;
  $('#bsheet').classList.add('show');$('#scrim').classList.add('show');drawB();
}
function drawB(){$('#bVal').textContent=Number(bVal||0).toLocaleString('en-US')}
$('#bKeypad').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(!b)return;
  const k=b.dataset.b;
  if(k==='del')bVal=bVal.slice(0,-1);
  else if(k==='max')bVal=String((Number(bVal||0)+1000));
  else if(k==='ok'){S.budget[bEdit]=Number(bVal||0);save();closeAll();renderAll();toast('预算已更新 // SYNCED','ok');return}
  else if(bVal.length<7)bVal=(bVal==='0'?'':bVal)+k;
  drawB();
});

/* ================= 动作面板 ================= */
let actStore=[];
function actions(title,opts){
  actStore=opts.map(o=>o.act);
  $('#actions').innerHTML=`<div class="h">${title}</div>`+opts.map((o,i)=>`<div class="o ${o.d?'d':''} ${o.c?'c':''}" data-ao="${i}">${o.label}</div>`).join('');
  $('#actions').classList.add('show');$('#scrim').classList.add('show');
}
function detail(id){
  const t=S.txns.find(x=>x.id===id);if(!t)return;
  const c=catMap[t.cat]||{n:'其他'};
  actions(`${ic(t.cat,16)} ${c.n} · ${dayLabel(t.date)}`,[
    {label:`${t.type==='income'?'+':'−'}${money(t.amount)}${t.note?` · ${esc(t.note)}`:''}`,c:1},
    {label:`${ic('tag',16)} 编辑此笔`,act:()=>{closeAll();openSheet({type:t.type,cat:t.cat,expr:String(t.amount),date:t.date,note:t.note,id:t.id})}},
    {label:`${ic('trash',16)} 删除记录`,d:1,act:()=>{S.trash=S.trash||[];S.trash.unshift(t);S.trash=S.trash.slice(0,30);S.txns=S.txns.filter(x=>x.id!==id);save();closeAll();renderAll();toast('记录已删除 // 回收站可恢复','del')}},
    {label:'取消',c:1,act:closeAll}
  ]);
}

/* ================= 交互绑定 ================= */
function bindCommon(){
  $$('#pages [data-go]').forEach(el=>el.onclick=()=>go(el.dataset.go));
  $$('#pages [data-mv]').forEach(el=>el.onclick=()=>{const n=shift(S.view,+el.dataset.mv);
    if(n>dkey(today).slice(0,7))return toast('暂无未来月份账单','info');S.view=n;save();renderAll()});
  $$('#pages [data-quick]').forEach(el=>el.onclick=()=>openSheet({cat:el.dataset.quick}));
  $$('#pages [data-id]').forEach(el=>el.onclick=()=>detail(+el.dataset.id));
  $$('#pages [data-bar]').forEach(el=>el.onclick=()=>{S.view=el.dataset.bar;save();renderAll()});
  $$('#pages [data-st]').forEach(el=>el.onclick=()=>{statsType=el.dataset.st;renderStats()});
  $$('#pages [data-bedit]').forEach(el=>el.onclick=()=>openBudget(el.dataset.bedit));
  $$('#pages [data-mpick]').forEach(el=>el.onclick=()=>{
    const cur=dkey(today).slice(0,7);
    const opts=[...Array(12)].map((_,i)=>{const x=shift(cur,-i);const e=sum(S.txns.filter(t=>inMonth(t,x)),'expense');
      return {label:`${x.replace('-','年')}月 · 支出 ${wan(e)}${x===S.view?' ✓':''}`,act:()=>{S.view=x;save();closeAll();renderAll()}}});
    actions('跳转月份 // JUMP',opts.concat([{label:'取消',c:1,act:closeAll}]));
  });
  $$('#pages [data-act]').forEach(el=>el.onclick=()=>doAct(el.dataset.act,el));
  const ac=$('#addCatBudget');
  if(ac)ac.onclick=()=>{const free=CATS.expense.filter(c=>!S.budget[c.id]);
    if(!free.length)return toast('所有分类均已设置预算','info');
    actions('添加分类预算',[...free.slice(0,5).map(c=>({label:`${ic(c.id,16)} ${c.n}`,act:()=>{closeAll();openBudget(c.id)}})),{label:'取消',c:1,act:closeAll}])};
}
function doAct(a,el){
  if(a==='scan'){S.set.scan=!S.set.scan;applyFx();toast(S.set.scan?'扫描线已开启':'扫描线已关闭','info')}
  else if(a==='glitch'){S.set.glitch=!S.set.glitch;applyFx();toast(S.set.glitch?'故障特效已开启':'故障特效已关闭','info')}
  else if(a==='remind'){S.set.remind=!S.set.remind;toast(S.set.remind?'提醒已开启 // 21:00 后打开应用且未记账时提示':'提醒已关闭','info')}
  else if(a==='round'){S.set.round=!S.set.round;save();renderAll();toast(S.set.round?'列表金额已取整显示':'已恢复精确显示','ok')}
  else if(a==='font'){actions('字体大小 // FONT SIZE',[
    ...FONTS.map(f=>({label:`<span style="font-size:${(12.5*f.v).toFixed(2)}px">${f.n} · ${Math.round(f.v*100)}%${S.set.fontScale===f.v?' ✓':''}</span>`,
      act:()=>{S.set.fontScale=f.v;save();applyFont();closeAll();renderMe();toast('字体已调整为「'+f.n+'」','ok')}})),
    {label:'取消',c:1,act:closeAll}]);return}
  else if(a==='export'){save();const cq=f=>/[",\n]/.test(f)?'"'+f.replace(/"/g,'""')+'"':f;
    const csv='\ufeff日期,类型,分类,金额,摘要\n'+S.txns.map(t=>[t.date,t.type==='expense'?'支出':'收入',(catMap[t.cat]||{}).n||t.cat,t.amount,cq(t.note||'')].join(',')).join('\n');
    downloadBlob(csv,'霓虹记账账单.csv','text/csv;charset=utf-8');toast('已导出 CSV 文件','ok');return}
  else if(a==='backup'){save();
    downloadBlob(backupJSON(),'霓虹记账备份-'+dkey(today).replace(/-/g,'')+'.json','application/json');
    toast('完整备份已导出 // 请妥善保存','ok');return}
  else if(a==='import'){$('#importFile').click();return}
  else if(a==='wipe'){actions('清空所有数据',[
    {label:'将删除全部流水、预算与回收站,无法撤销',c:1},
    {label:'建议先导出备份',act:()=>{closeAll();doAct('backup')}},
    {label:'确认清空',d:1,act:()=>{S=emptyState();save();applyFx();applyFont();closeAll();renderAll();go('home');toast('数据已清空 // 从第一笔开始','ok')}},
    {label:'取消',c:1,act:closeAll}]);return}
  else if(a==='install'){installApp();return}
  else if(a==='cats'){actions('分类管理',[{label:`支出 ${CATS.expense.length} 类 · 收入 ${CATS.income.length} 类`,c:1},{label:'＋ 新增分类',act:()=>{closeAll();toast('自定义分类将在后续版本提供','info')}},{label:'完成',c:1,act:closeAll}]);return}
  else if(a==='recycle'){const tr=S.trash||[];
    actions('最近删除 // 点击恢复',[...tr.slice(0,8).map(t=>({label:`${t.date.slice(5).replace('-','/')} ${(catMap[t.cat]||{n:'其他'}).n} ${money(t.amount)} · 恢复`,act:()=>{S.txns.push(t);S.trash=S.trash.filter(x=>x.id!==t.id);save();closeAll();renderAll();toast('记录已恢复 // RESTORED','ok')}})),
      ...(tr.length?[{label:'清空回收站',d:1,act:()=>{S.trash=[];save();closeAll();renderAll();toast('回收站已清空 // PURGED','del')}}]:[{label:'回收站为空',c:1}]),
      {label:'返回',c:1,act:closeAll}]);return}
  else if(a==='reset'){actions('重置演示数据',[{label:'将恢复随机生成的示例账单',c:1},{label:'确认重置',d:1,act:()=>{S=fresh();save();applyFx();applyFont();closeAll();renderAll();go('home');toast('演示数据已重置','ok')}},{label:'取消',c:1,act:closeAll}]);return}
  else if(a==='about'){actions('关于本应用',[{label:'NEON LEDGER 霓虹记账终端 · PWA 完整预览版 v1.0',c:1},{label:'基于原型 v1.2;无后端、无账号;数据存本机浏览器,离线可用。',c:1},{label:'后续路线:原生 Kotlin 版、自定义分类、系统级提醒。',c:1},{label:'知道了',c:1,act:closeAll}]);return}
  save();renderMe();
}
function closeAll(){$$('.sheet,#actions').forEach(s=>s.classList.remove('show'));$('#scrim').classList.remove('show')}

const scrollMem={};
function go(p){
  const prev=document.querySelector('.page.active');
  if(prev&&prev.dataset.page!==p)scrollMem[prev.dataset.page]=prev.scrollTop;
  $$('.tab').forEach(t=>t.classList.toggle('on',t.dataset.go===p));
  $$('.page').forEach(s=>s.classList.toggle('active',s.dataset.page===p));
  const el=$(`.page[data-page=${p}]`); if(el){el.classList.remove('fade');void el.offsetWidth;el.classList.add('fade')}
  ({home:renderHome,stats:renderStats,budget:renderBudget,me:renderMe})[p]();
  if(el)el.scrollTop=scrollMem[p]||0;
}
function renderAll(){renderHome();renderStats();renderBudget();renderMe()}

/* ================= 全局事件 ================= */
const TABS={home:['house','首页'],stats:['chart','统计'],budget:['target','预算'],me:['user','我的']};
Object.entries(TABS).forEach(([k,[i,label]])=>{const t=$(`.tab[data-go=${k}]`);if(t)t.innerHTML=`${ic(i,21)}<span>${label}</span>`});
$('#fab').innerHTML=ic('plus',22);
$('#keypad [data-k=del]').innerHTML=ic('back',19);
$('#bKeypad [data-b=del]').innerHTML=ic('back',19);
$$('.tab').forEach(t=>t.onclick=()=>go(t.dataset.go));
$('#fab').onclick=()=>openSheet();
$('#scrim').onclick=closeAll;
$('#sheetClose').onclick=closeAll;
$('#bClose').onclick=closeAll;
$('#keypad').addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b)key(b.dataset.k)});
$('#actions').addEventListener('click',e=>{const o=e.target.closest('[data-ao]');if(!o)return;
  const i=+o.dataset.ao, fn=actStore[i];actStore=[];
  if(fn)fn();else closeAll();
});

$$('#sheet .type-seg div').forEach(d=>d.onclick=()=>{draft.type=d.dataset.type;draft.cat=null;
  $$('#sheet .type-seg div').forEach(x=>x.classList.toggle('on',x===d));renderCats()});
$('#catGrid').addEventListener('click',e=>{const g=e.target.closest('[data-cat]');if(g){draft.cat=g.dataset.cat;renderCats()}});
$('#noteInput').addEventListener('input',e=>draft.note=e.target.value);
$('#dateChip').onclick=openCal;
let dCalM='';
function openCal(){dCalM=draft.date.slice(0,7);drawCal();$('#dsheet').classList.add('show');$('#scrim').classList.add('show')}
function closeCal(){$('#dsheet').classList.remove('show')}
function drawCal(){
  const cur=dkey(today).slice(0,7);
  $('#dMonth').textContent=dCalM.replace('-','年')+'月';
  $('#dNext').classList.toggle('off',dCalM>=cur);
  const [y,mm]=dCalM.split('-').map(Number);
  const first=new Date(y,mm-1,1).getDay(), n=new Date(y,mm,0).getDate();
  let h=['日','一','二','三','四','五','六'].map(w=>`<span class="wd">${w}</span>`).join('');
  for(let i=0;i<first;i++)h+='<span class="d blank"></span>';
  for(let d=1;d<=n;d++){const k=`${dCalM}-${pad(d)}`;
    h+=`<span class="d ${k>dkey(today)?'off':''} ${k===dkey(today)?'today':''} ${k===draft.date?'on':''}" data-d="${k}">${d}</span>`}
  $('#calGrid').innerHTML=h;
}
$('#calGrid').addEventListener('click',e=>{const d=e.target.closest('[data-d]');if(!d)return;draft.date=d.dataset.d;syncSheet();closeCal()});
$('#dPrev').onclick=()=>{dCalM=shift(dCalM,-1);drawCal()};
$('#dNext').onclick=()=>{if(dCalM<dkey(today).slice(0,7)){dCalM=shift(dCalM,1);drawCal()}};
$('#dClose').onclick=closeCal;
$('#dateInput').addEventListener('change',e=>{if(e.target.value){draft.date=e.target.value;syncSheet()}});
$('#resetSide').onclick=()=>{S=fresh();save();applyFx();applyFont();renderAll();go('home');toast('演示数据已重置','ok')};

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeAll();return}
  if(!$('#sheet').classList.contains('show'))return;
  if(e.target&&e.target.tagName==='INPUT')return;
  if(/^[0-9]$/.test(e.key))key(e.key);
  if(e.key==='.'||e.key==='+'||e.key==='-')key(e.key);
  if(e.key==='Backspace')key('del');
  if(e.key==='Enter')key('save');
});

function tick(){$('#clock').textContent=new Date().getHours()+':'+pad(new Date().getMinutes())}
tick();setInterval(tick,20000);

/* ================= 恢复备份 ================= */
$('#importFile').addEventListener('change',async e=>{
  const f=e.target.files&&e.target.files[0];e.target.value='';
  if(!f)return;
  let text;try{text=await f.text()}catch(err){return toast('读取文件失败','ban')}
  const r=parseBackup(text);
  if(!r.ok)return toast('恢复失败:'+r.msg,'ban');
  actions('恢复备份',[
    {label:`备份包含 ${r.count} 笔记录`,c:1},
    {label:'恢复将覆盖当前全部数据',c:1},
    {label:'确认恢复',d:1,act:()=>{S=r.data;save();applyFx();applyFont();closeAll();renderAll();go('home');toast('备份已恢复 // '+r.count+' 笔','ok')}},
    {label:'取消',c:1,act:closeAll}]);
});

/* ================= 安装 / PWA ================= */
const isStandalone=window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
let deferredPrompt=null;
function isIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e});
function installApp(){
  if(isStandalone)return toast('已作为安装应用运行','info');
  if(deferredPrompt){
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(c=>{deferredPrompt=null;if(c.outcome==='accepted')toast('正在安装 // 请查看桌面','ok')});
    return;
  }
  if(isIOS()){actions('安装到主屏幕',[
    {label:'iPhone / iPad 安装步骤:',c:1},
    {label:'1. 点 Safari 底部「分享」按钮',c:1},
    {label:'2. 选择「添加到主屏幕」',c:1},
    {label:'知道了',c:1,act:closeAll}]);return}
  actions('安装应用',[
    {label:'当前浏览器暂未提供安装弹窗',c:1},
    {label:'请在浏览器菜单中找「安装应用」或「添加到主屏幕」',c:1},
    {label:'推荐使用 Chrome / Edge,体验最佳',c:1},
    {label:'知道了',c:1,act:closeAll}]);
}
const installSide=$('#installSide');
if(installSide){installSide.onclick=installApp;if(isStandalone)installSide.style.display='none'}

if('serviceWorker' in navigator && !location.search.includes('nosw')){
  const hadController=!!navigator.serviceWorker.controller;
  let refreshing=false;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(!hadController||refreshing)return;
    refreshing=true;location.reload();
  });
  window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{})});
}
if(navigator.storage&&navigator.storage.persist){navigator.storage.persist().catch(()=>{})}

/* ================= 应用内提醒 / 跨天刷新 ================= */
let lastRemindDay='';
function checkRemind(){
  if(!S.set.remind)return;
  const now=new Date();
  if(now.getHours()<21)return;
  const k=dkey(today);
  if(lastRemindDay===k)return;
  if(S.txns.some(t=>t.date===k))return;
  lastRemindDay=k;
  setTimeout(()=>toast('今天还没记账 // 点 ＋ 记一笔','info'),600);
}
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState!=='visible')return;
  if(refreshToday())renderAll();
  checkRemind();
});

/* ================= 启动 ================= */
applyFx();applyFont();
renderAll();go('home');
(function boot(){
  const b=$('#boot'),out=$('#bootLines'),bar=$('#bootBar');
  const lines=['NEON LEDGER BIOS v2.077 // NIGHT CITY','MEM CHECK ............ OK','LEDGER.SYS ........... LOADED','LOCAL VAULT .......... SYNCED','WELCOME BACK, V.','SELF-CHECK COMPLETE // AWAITING OPERATOR'];
  let i=0;
  const t=setInterval(()=>{
    if(i>=lines.length){clearInterval(t);b.classList.add('ready');return}
    out.textContent+=lines[i]+'\n';bar.style.width=((i+1)/lines.length*100)+'%';i++;
  },240);
  $('#bootEnter').onclick=()=>{clearInterval(t);b.classList.add('off');checkRemind()};
})();