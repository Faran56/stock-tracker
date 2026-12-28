import React, {useMemo,useState} from 'react';
import {Package, Layers, Clock, AlertCircle, Plus, ArrowUpRight, BarChart3, ClipboardList, ArrowDown, ArrowUp} from 'lucide-react';
import {fmt, money, prettyDate} from './utils';
import {dashboardData} from './dashboardData';
const HEALTH = [
  ['ok','Healthy','var(--green)'],['low','Low stock','var(--amber)'],['out','Out of stock','var(--red)'],
  ['over','Negative balance','var(--steel)'],['inactive','Not yet active','var(--text-muted)']
];
const SERIES = [['incoming','Stock in','var(--green)'],['outgoing','Sales out','var(--brand)'],['production','Production use','var(--amber)']];
const niceMonth = m => new Date(Number(m.slice(0,4)),Number(m.slice(5))-1,1).toLocaleDateString('en-GB',{month:'short',year:'2-digit'});
const nfmt = n => Number(n).toLocaleString(undefined,{maximumFractionDigits:2});
function KPI({label,value,sub,Icon,tone,onClick}) {
  return <button type="button" className={`stat-card stat-card--btn dash-kpi dash-${tone}`} onClick={onClick}>
    <span className="dash-kpi-head"><span>{label}</span><span className="dash-icon"><Icon size={19}/></span></span>
    <strong className="dash-number">{value}</strong><span className="dash-kpi-foot">{sub}<ArrowUpRight size={14}/></span>
  </button>;
}
export default function Dashboard({rows,products,itemInfo,orders,onItems,onPending,onTracker,onOrders,onAdd,onReports}) {
  const [period,setPeriod]=useState(6);
  const [selectedTrendMonth,setSelectedTrendMonth]=useState(null);
  const data=useMemo(()=>dashboardData(itemInfo,rows,products,orders,period),[itemInfo,rows,products,orders,period]);
  const healthyPercent=data.itemCount ? Math.round(100*data.groups.ok/data.itemCount):0;
  let start=0;
  const segments=HEALTH.map(([key,,color])=>{
    const from=start; start+=data.itemCount?data.groups[key]/data.itemCount*100:0;
    return `${color} ${from}% ${start}%`;
  });
  const values=data.trend.flatMap(d=>SERIES.map(([key])=>d[key]));
  const max=Math.max(1,...values), min=Math.min(0,...values), range=max-min;
  const maxCategory=Math.max(1,...data.categories.map(c=>c.value));
  const latest=data.trend.length?data.trend[data.trend.length-1].month:null;
  const selectedTrend=data.trend.find(d=>d.month===selectedTrendMonth)||data.trend[data.trend.length-1];
  return <div className="page dashboard-page">
    <div className="page-head dash-intro">
      <div><h2>Inventory overview</h2><p className="page-sub">Stock balances, movement and operational priorities</p></div>
      <div className="page-head-actions"><button className="btn btn-ghost" onClick={onReports}><BarChart3 size={16}/> Profitability</button><button className="btn btn-accent" onClick={onAdd}><Plus size={16}/> Add transaction</button></div>
    </div>
    <div className="stat-grid dash-kpis">
      <KPI label="Tracked items" value={fmt(data.itemCount)} sub={`${data.categories.length} categories`} Icon={Package} tone="accent" onClick={()=>onItems('All')}/>
      <KPI label="Stock units" value={nfmt(data.units)} sub="Positive balances · all time" Icon={Layers} tone="green" onClick={()=>onItems('All')}/>
      <KPI label="Pending transactions" value={fmt(data.pending)} sub="Review awaiting movements" Icon={Clock} tone="amber" onClick={onPending}/>
      <KPI label="Stock alerts" value={fmt(data.alerts.length)} sub="Low, out or negative balance" Icon={AlertCircle} tone="red" onClick={()=>onItems('alert')}/>
    </div>
    <div className="dash-grid">
      <section className="panel dash-movement">
        <div className="dash-panel-head"><div><h3>Stock movement</h3><p>Non-cancelled transactions · recorded quantities</p></div><label className="dash-period"><span className="sr-only">Movement chart period</span><select value={period} onChange={e=>setPeriod(Number(e.target.value))}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></label></div>
        {latest ? <><div className="dash-chart-legend">{SERIES.map(([key,label,color])=><span key={key}><i style={{background:color}}/>{label}</span>)}</div>
          <div className={`dash-chart ${period===12?'dash-chart-long':''}`} role="group" aria-label="Monthly stock movements">
            <div className="dash-axis" aria-hidden="true"><span>{nfmt(max)}</span><span>{nfmt((max+min)/2)}</span><span>{nfmt(min)}</span></div>
            {data.trend.map(d=><button type="button" aria-pressed={selectedTrend?.month===d.month} className="dash-month" key={d.month} onClick={()=>setSelectedTrendMonth(d.month)}>
              <div className="dash-bars">{SERIES.map(([key,label,color])=><div key={key} className="dash-bar-slot" title={`${niceMonth(d.month)} · ${label}: ${nfmt(d[key])}`}><span className="dash-bar" style={{height:`${Math.abs(d[key])/range*100}%`,bottom:`${(-min+Math.min(0,d[key]))/range*100}%`,background:color}}/><span className="sr-only">{label}: {nfmt(d[key])}</span></div>)}</div>
              <span className="dash-month-label">{niceMonth(d.month)}</span>
            </button>)}
          </div><div className="dash-month-details"><b>{niceMonth(selectedTrend.month)}</b>{SERIES.map(([key,label,color])=><span key={key}><i style={{background:color}}/>{label} <strong>{nfmt(selectedTrend[key])}</strong></span>)}</div><p className="dash-note">Latest recorded month: {niceMonth(latest)}. Includes pending movements, consistent with the existing stock tracker.</p></> : <div className="dash-empty">No recorded movements yet. Add a transaction to start tracking trends.</div>}
      </section>
      <section className="panel dash-health">
        <div className="dash-panel-head"><div><h3>Stock health</h3><p>Visible inventory · current balances</p></div><button className="link-btn" onClick={()=>onItems('All')}>Items <ArrowUpRight size={13}/></button></div>
        <div className="dash-health-content"><div className="dash-ring" style={{background:data.itemCount?`conic-gradient(${segments.join(',')})`:'var(--border)'}}><div><strong>{healthyPercent}%</strong><span>healthy</span></div></div>
          <div className="dash-health-legend">{HEALTH.map(([key,label,color])=><div key={key}><span><i style={{background:color}}/>{label}</span><b>{data.groups[key]}</b></div>)}</div>
        </div>
        <div className="dash-health-bottom"><span>Items requiring attention</span><button className="link-btn" onClick={()=>onItems('alert')}>{data.alerts.length} alerts <ArrowUpRight size={13}/></button></div>
      </section>
      <section className="panel">
        <div className="dash-panel-head"><div><h3>Inventory value</h3><p>Positive stock × current item cost</p></div><button className="link-btn" onClick={()=>onItems('All')}>Items <ArrowUpRight size={13}/></button></div>
        <div className="dash-total">{money(data.value)}</div>
        <div className="dash-categories">{data.categories.slice(0,5).map(c=><div key={c.name} className="dash-category"><div><span>{c.name}</span><b>{money(c.value)}</b></div><div className="dash-track"><span style={{width:`${c.value/maxCategory*100}%`}}/></div><small>{c.items} items · {nfmt(c.units)} units</small></div>)}</div>
        {data.categories.length===0&&<div className="dash-empty">No visible items.</div>}
        <p className="dash-note">Estimated value, not an audited inventory valuation.{data.categories.length>5?' Showing top 5 categories.':''}</p>
      </section>
      <section className="panel">
        <div className="dash-panel-head"><div><h3>Attention required</h3><p>Stock alerts and open sales orders</p></div><button className="link-btn" onClick={()=>onItems('alert')}>All alerts <ArrowUpRight size={13}/></button></div>
        <button className="dash-order" onClick={onOrders}><span className="dash-icon"><ClipboardList size={19}/></span><span><b>{data.openOrders} open sales orders</b><small>Draft or confirmed</small></span><ArrowUpRight size={16}/></button>
        <div className="dash-list">{data.alerts.slice(0,5).map(i=><div className="dash-list-row" key={i.name}><div><b>{i.name}</b><small>{i.category} · Min {nfmt(i.min)}</small></div><div><b>{nfmt(i.bal)}</b><small className={`dash-alert-${i.status}`}>{HEALTH.find(h=>h[0]===i.status)?.[1]}</small></div></div>)}</div>
        {!data.alerts.length&&<p className="dash-note">No active low-stock or negative-balance alerts.</p>}
      </section>
    </div>
    <section className="panel dash-recent"><div className="dash-panel-head"><div><h3>Recent transactions</h3><p>Latest five recorded movements</p></div><button className="btn btn-ghost btn-sm" onClick={onTracker}>View tracker <ArrowUpRight size={14}/></button></div>
      {data.recent.length?<div className="dash-recent-list">{data.recent.map(r=><div className="dash-recent-row" key={r.id}><span className={`dash-icon dash-${r.type==='in'?'green':'accent'}`}>{r.type==='in'?<ArrowDown size={18}/>:<ArrowUp size={18}/>}</span><div><b>{r.type==='in'?(r.supplier||'Stock in'):r.purpose==='production'?'Production use':(r.customer||'Stock out')}</b><small>{prettyDate(r.date)} · {r.description||'Movement'}</small></div><div><b>{nfmt(data.quantity(r))} units</b><small>{r.status||'—'}</small></div></div>)}</div>:<p className="dash-note">Transactions will appear here as they are recorded.</p>}
    </section>
  </div>;
}
