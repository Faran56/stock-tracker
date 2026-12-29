import React, {useMemo,useState,useId} from 'react';

const COLORS=['var(--brand)','#7094d2','#56bc92','#d3a14d','#a78ce3','#62b6c5','#e091ad','#9297a5'];
const fmt=n=>Number(n||0).toLocaleString('en-AE',{maximumFractionDigits:2});
const money=n=>`AED ${fmt(n)}`;
const compact=n=>Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n);
const percent=n=>`${Number(n||0).toFixed(1)}%`;
const monthName=m=>new Date(Number(m.slice(0,4)),Number(m.slice(5))-1,1).toLocaleDateString('en-GB',{month:'short',year:'2-digit'});
const trendSeries=[['revenue','Revenue','var(--brand)'],['cost','Cost','var(--amber)'],['profit','Gross profit','var(--green)']];

export function CustomerProfitChart({data}) {
  const [metric,setMetric]=useState('profit');
  const ranking=useMemo(()=>{
    const ordered=[...data].sort((a,b)=>b[metric]-a[metric]);
    const shown=ordered.slice(0,6);
    const worst=ordered[ordered.length-1];
    if(metric==='profit'&&worst?.profit<0&&!shown.includes(worst)) shown.push(worst);
    return shown;
  },[data,metric]);
  const min=Math.min(0,...ranking.map(c=>c[metric])), max=Math.max(0,...ranking.map(c=>c[metric]));
  const domain=max-min||1, zero=-min/domain*100;
  const label=metric==='profit'?'Gross profit':'Revenue';
  return <>
    <div className="profit-panel-head"><div><h3>Customer performance</h3><p>{ranking.length<data.length?'Top 6'+(ranking.length===7?' + largest loss':''):'All customers'} · {label} in AED</p></div>
      <select aria-label="Customer chart metric" className="profit-chart-select" value={metric} onChange={e=>setMetric(e.target.value)}><option value="profit">Profit</option><option value="revenue">Revenue</option></select>
    </div>
    {ranking.length===0?<div className="profit-empty">No sales recorded for this period.</div>:<>
      <div className="profit-ranking-axis"><span>{compact(min)}</span><span>{compact(max)}</span></div>
      <div className="profit-ranking">
        {ranking.map(c=>{
          const value=c[metric], width=Math.abs(value)/domain*100, tone=value<0?'loss':metric==='revenue'?'revenue':'profit';
          return <div className="profit-rank" key={c.name}>
            <div className="profit-rank-label"><span title={c.name}>{c.name}</span><b className={value<0?'neg-text':''}>{money(value)}</b></div>
            <div className="profit-rank-track" role="img" aria-label={`${c.name} ${label}: ${money(value)}`}>
              <div className="profit-zero" style={{left:`${zero}%`}}/>
              <div className={`profit-prism horizontal ${tone}`} style={{left:`${value<0?(value-min)/domain*100:zero}%`,width:`${width}%`}}/>
            </div>
          </div>;
        })}
      </div>
      <div className="profit-chart-footer"><span><i className="profit-dot" style={{background:metric==='profit'?'var(--green)':'var(--brand)'}}/>{label}</span>{metric==='profit'&&<span><i className="profit-dot" style={{background:'var(--red)'}}/>Loss</span>}</div>
    </>}
  </>;
}
export function ProductProfitChart({data}) {
  const positives=useMemo(()=>data.filter(p=>p.profit>0).sort((a,b)=>b.profit-a.profit),[data]);
  const negative=data.filter(p=>p.profit<0), losses=negative.reduce((s,p)=>s+p.profit,0);
  const total=positives.reduce((s,p)=>s+p.profit,0);
  const segments=useMemo(()=>{
    const first=positives.slice(0,5);
    if(positives.length>5)first.push({name:'Other products',profit:positives.slice(5).reduce((s,p)=>s+p.profit,0),grouped:true});
    return first.map((p,i)=>({...p,color:COLORS[i],key:p.grouped?'other':`product:${p.name}`}));
  },[positives]);
  const [chosen,setChosen]=useState(null);
  const selected=segments.find(p=>p.key===chosen)||null;
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,'');
  const radius=75, circumference=2*Math.PI*radius;
  let start=0;
  const arcs=segments.map(p=>{const len=total?p.profit/total*circumference:0;const offset=start;start+=len;return {...p,len,offset};});
  return <>
    <div className="profit-panel-head"><div><h3>Product profit contribution</h3><p>Share of positive gross profit</p></div><span className="profit-count">{positives.length} profitable</span></div>
    {total>0?<div className="profit-donut-area">
      <div className="profit-donut-visual">
        <svg viewBox="0 0 220 224" role="img" aria-label={`Positive gross profit: ${money(total)}`} className="profit-donut-svg">
          <defs>
            <linearGradient id={`shine-${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffffff" stopOpacity=".30"/><stop offset="50%" stopColor="#ffffff" stopOpacity="0"/><stop offset="100%" stopColor="#000000" stopOpacity=".23"/></linearGradient>
          </defs>
          <ellipse cx="110" cy="201" rx="88" ry="11" fill="#000" opacity=".16"/>
          <g transform="translate(0 9) rotate(-90 110 106)">
            {arcs.map(p=><circle key={p.key} cx="110" cy="106" r={radius} fill="none" stroke={p.color} strokeWidth="36" strokeDasharray={`${p.len} ${circumference-p.len}`} strokeDashoffset={-p.offset} opacity=".68"/>)}
            <circle cx="110" cy="106" r={radius} fill="none" stroke="#000" strokeWidth="36" opacity=".29"/>
          </g>
          <g transform="rotate(-90 110 106)">
            {arcs.map(p=><circle key={p.key} cx="110" cy="106" r={radius} fill="none" stroke={p.color} strokeWidth={selected?.key===p.key?40:36} strokeDasharray={`${p.len} ${circumference-p.len}`} strokeDashoffset={-p.offset} opacity={selected && selected.key!==p.key?0.58:1}/>)}
          </g>
          <circle cx="110" cy="106" r={radius} fill="none" stroke={`url(#shine-${id})`} strokeWidth="36" pointerEvents="none"/>
          <circle cx="110" cy="106" r="93" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="1"/>
        </svg>
        <div className="profit-donut-center"><small>{selected?selected.name:'Positive profit'}</small><strong>{selected?percent(selected.profit/total*100):compact(total)}</strong><span>{selected?money(selected.profit):'AED'}</span></div>
      </div>
      <div className="profit-donut-legend" aria-label="Product contributions">
        {segments.map(p=><button key={p.key} type="button" aria-pressed={selected?.key===p.key} onClick={()=>setChosen(v=>v===p.key?null:p.key)}><i style={{background:p.color}}/><span title={p.name}>{p.name}<small>{money(p.profit)}</small></span><b>{percent(p.profit/total*100)}</b></button>)}
      </div>
    </div>:<div className="profit-empty">{negative.length?'No positive product profit in this period.':'No positive profit recorded for this period.'}</div>}
    <div className="profit-product-summary"><div><span>Net gross profit</span><b className={total+losses<0?'neg-text':'profit-text'}>{money(total+losses)}</b></div><div><span>Loss-making products ({negative.length})</span><b className={losses<0?'neg-text':''}>{money(losses)}</b></div></div>
    {negative.length>0&&<p className="profit-caption">Losses are included in net profit, not in the positive-profit ring. Individual amounts are in Product Breakdown below.</p>}
  </>;
}

export function MonthlyProfitChart({data}) {
  const [period,setPeriod]=useState(6);
  const [chosen,setChosen]=useState(null);
  const visible=data.slice(-period);
  const active=visible.find(d=>d.month===chosen)||visible[visible.length-1];
  const values=visible.flatMap(d=>trendSeries.map(([key])=>d[key]));
  const max=Math.max(0,...values),min=Math.min(0,...values),range=max-min||1;
  return <>
    <div className="profit-panel-head"><div><h3>Monthly performance</h3><p>Revenue, cost and gross profit · latest calendar months · AED</p></div>
      <select className="profit-chart-select" aria-label="Monthly chart period" value={period} onChange={e=>{setPeriod(Number(e.target.value));setChosen(null);}}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select>
    </div>
    {!active?<div className="profit-empty">No sales history available.</div>:<>
      <div className="profit-chart-legend">{trendSeries.map(([key,label,color])=><span key={key}><i className="profit-dot" style={{background:color}}/>{label}</span>)}</div>
      <div className="profit-trend-viewport">
        <div className="profit-trend-axis"><span>{compact(max)}</span><span>{compact((max+min)/2)}</span><span>{compact(min)}</span></div>
        <div className={`profit-trend-bars ${period===12?'long':''}`} aria-label="Monthly measures">
          {visible.map(d=><button key={d.month} type="button" aria-pressed={d.month===active.month} aria-label={`${monthName(d.month)}: revenue ${money(d.revenue)}, cost ${money(d.cost)}, gross profit ${money(d.profit)}`} className="profit-trend-month" onClick={()=>setChosen(d.month)}>
            <div className="profit-trend-plot">
              <div className="profit-baseline" style={{bottom:`${-min/range*100}%`}}/>
              {trendSeries.map(([key])=>{const v=d[key];return <span className="profit-trend-slot" key={key}><span className={`profit-prism vertical ${v<0?'loss':key}`} style={{height:`${Math.abs(v)/range*100}%`,bottom:`${(-min+Math.min(v,0))/range*100}%`}}/></span>;})}
            </div><span className="profit-month-label">{monthName(d.month)}</span>
          </button>)}
        </div>
      </div>
      <div className="profit-month-details"><strong>{monthName(active.month)}</strong>{trendSeries.map(([key,label,color])=><span key={key}><i className="profit-dot" style={{background:color}}/><span>{label}<b className={active[key]<0?'neg-text':''}>{money(active[key])}</b></span></span>)}</div>
    </>}
  </>;
}
