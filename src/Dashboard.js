import React, {useMemo,useState} from 'react';
import {Package, Layers, Clock, AlertCircle, Plus, ArrowUpRight, BarChart3, ClipboardList, ArrowDown, ArrowUp} from 'lucide-react';
import {fmt, prettyDate} from './utils';
import {dashboardData} from './dashboardData';
import {FlatDonut,FlatLineChart,chartNumber,chartMonth,compact} from './FlatCharts';
const HEALTH = [
  ['ok','Healthy','var(--green)'],['low','Low stock','var(--amber)'],['out','Out of stock','var(--red)'],
  ['over','Negative balance','var(--steel)'],['inactive','Not yet active','var(--text-muted)']
];
const SERIES = [['incoming','Stock in','#10c6b0'],['outgoing','Sales out','#80a7f7'],['production','Production use','#ffc17e']];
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
  const healthData=HEALTH.map(([key,name,color])=>({key,name,color,value:data.groups[key]}));
  const categoryData=data.categories.map(c=>({key:c.name,name:c.name,value:c.value}));
  const latest=data.trend.length?data.trend[data.trend.length-1].month:null;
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
        {latest?<><FlatLineChart data={data.trend} series={SERIES} activeMonth={selectedTrendMonth} onSelect={setSelectedTrendMonth} format={chartNumber} description="Monthly stock movements"/><p className="dash-note">Latest recorded month: {chartMonth(latest)}. Includes pending movements, consistent with the existing stock tracker.</p></>:<div className="dash-empty">No recorded movements yet. Add a transaction to start tracking trends.</div>}
      </section>
      <section className="panel dash-health">
        <div className="dash-panel-head"><div><h3>Stock health</h3><p>Visible inventory · current balances</p></div><button className="link-btn" onClick={()=>onItems('All')}>Items <ArrowUpRight size={13}/></button></div>
        <FlatDonut data={healthData} label="Healthy items" centerValue={`${healthyPercent}%`} centerUnit={`${fmt(data.itemCount)} items`} format={v=>`${fmt(v)} items`} compactLayout empty="No visible items."/>
        <div className="dash-health-bottom"><span>Items requiring attention</span><button className="link-btn" onClick={()=>onItems('alert')}>{data.alerts.length} alerts <ArrowUpRight size={13}/></button></div>
      </section>
      <section className="panel">
        <div className="dash-panel-head"><div><h3>Inventory value</h3><p>Positive stock × current item cost</p></div><button className="link-btn" onClick={()=>onItems('All')}>Items <ArrowUpRight size={13}/></button></div>
        <FlatDonut data={categoryData} label="Inventory value" centerValue={compact(data.value)} compactLayout empty="No positive inventory value."/>
        <p className="dash-note">Estimated value, not an audited inventory valuation.</p>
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
