import React,{useState} from 'react';
import {Sector} from 'recharts';

// Flat segmented rings and line plots. No perspective, bevels or simulated depth.
export const CHART_COLORS=['#fa455f','#80a7f7','#10c6b0','#ac91e5','#ffc17e','#69c7d5','#e49bb8','#99a9ba','#ef967a','#79c7a1','#c3a6e9','#e5cf7d'];
export const compact=n=>Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n);
export const chartNumber=n=>Number(n||0).toLocaleString('en-AE',{maximumFractionDigits:2});
export const chartMoney=n=>`AED ${chartNumber(n)}`;
export const chartPercent=n=>`${Number(n||0).toFixed(1)}%`;
export const chartMonth=m=>new Date(Number(m.slice(0,4)),Number(m.slice(5))-1,1).toLocaleDateString('en-GB',{month:'short',year:'2-digit'});

export function FlatDonut({data, label='Total', centerValue, centerUnit='AED', format=chartMoney, compactLayout=false, empty='No data for this period.'}) {
  const [chosen,setChosen]=useState(null);
  const segments=data.filter(d=>Number.isFinite(d.value)&&d.value>0);
  const total=segments.reduce((s,d)=>s+d.value,0);
  const selected=segments.find(d=>d.key===chosen);
  const toggle=key=>setChosen(prev=>prev===key?null:key);
  let angle=90;
  return total>0?<div className={`flat-donut-layout ${compactLayout?'flat-donut-compact':''}`}>
    <div className="flat-donut-visual">
      <svg viewBox="0 0 256 256" className="flat-donut-svg" aria-label={`${label}: ${format(total)}`} role="img">
        {segments.map((s,i)=>{
          const sweep=s.value/total*360, gap=segments.length===1?0:Math.min(1.6,sweep*.28);
          const start=angle-gap/2, end=angle-sweep+gap/2;angle-=sweep;
          return <g className={`flat-slice ${selected&&selected.key!==s.key?'flat-slice-muted':''}`} key={s.key} onClick={()=>toggle(s.key)} data-slice={s.key}>
            <title>{s.name}: {format(s.value)} ({chartPercent(s.value/total*100)})</title>
            <Sector cx={128} cy={128} innerRadius={76} outerRadius={111} startAngle={start} endAngle={end} cornerRadius={segments.length===1?0:5} fill={s.color||CHART_COLORS[i%CHART_COLORS.length]}/>
          </g>;
        })}
      </svg>
      <div className="flat-donut-center" aria-live="polite">
        <small title={selected?.name||label}>{selected?.name||label}</small>
        <strong>{selected?chartPercent(selected.value/total*100):centerValue??compact(total)}</strong>
        <span>{selected?format(selected.value):centerUnit}</span>
      </div>
    </div>
    <div className="flat-donut-legend" aria-label={`${label} breakdown`}>
      {segments.map((s,i)=><button className="flat-legend-row" type="button" key={s.key} aria-pressed={selected?.key===s.key} onClick={()=>toggle(s.key)}>
        <i className="flat-legend-dot" style={{background:s.color||CHART_COLORS[i%CHART_COLORS.length]}}/>
        <span className="flat-legend-name" title={s.name}>{s.name}<small>{format(s.value)}</small></span>
        <b>{chartPercent(s.value/total*100)}</b>
      </button>)}
    </div>
  </div>:<div className="profit-empty">{empty}</div>;
}

export function FlatLineChart({data,series,activeMonth,onSelect,format=chartMoney,description='Monthly measures'}) {
  if(!data.length)return <div className="profit-empty">No recorded movements for this period.</div>;
  const active=data.find(d=>d.month===activeMonth)||data[data.length-1];
  const all=data.flatMap(d=>series.map(([key])=>Number(d[key])||0));
  const min=Math.min(0,...all),max=Math.max(0,...all),high=max===min?max+1:max,range=high-min;
  const x=i=>(i+.5)*100/data.length,y=v=>(high-(Number(v)||0))/range*100;
  const activeIndex=data.indexOf(active);
  const tick=[high,high-range/4,high-range/2,high-range*3/4,min];
  return <>
    <div className="flat-chart-legend">{series.map(([key,label,color])=><span key={key}><i style={{background:color}}/>{label}</span>)}</div>
    <div className="flat-line-layout">
      <div className="flat-y-axis" aria-hidden="true">{tick.map((v,i)=><span key={i}>{compact(v)}</span>)}</div>
      <div className="flat-line-chart" role="group" aria-label={description}>
        <div className="flat-line-plot">
          {tick.map((v,i)=><i key={i} className="flat-gridline" style={{top:`${y(v)}%`}}/>)}
          {min<0&&max>0&&<i className="flat-zero-line" style={{top:`${y(0)}%`}}/>}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {series.map(([key,,color])=><polyline key={key} points={data.map((d,i)=>`${x(i)},${y(d[key])}`).join(' ')} fill="none" stroke={color} strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>)}
          </svg>
          <div className="flat-active-line" style={{left:`${x(activeIndex)}%`}}/>
          {series.map(([key,,color])=><i key={key} className="flat-active-point" style={{left:`${x(activeIndex)}%`,top:`${y(active[key])}%`,background:color}}/>)}
          <div className="flat-line-hitboxes" style={{gridTemplateColumns:`repeat(${data.length},minmax(0,1fr))`}}>
            {data.map(d=><button type="button" className="flat-month-hit" key={d.month} aria-pressed={active.month===d.month} aria-label={`${chartMonth(d.month)}: ${series.map(([k,l])=>`${l} ${format(d[k])}`).join(', ')}`} onClick={()=>onSelect(d.month)} />)}
          </div>
        </div>
        <div className={`flat-x-axis ${data.length>6?'flat-x-long':''}`} style={{gridTemplateColumns:`repeat(${data.length},minmax(0,1fr))`}} aria-hidden="true">
          {data.map(d=><span key={d.month} className={active.month===d.month?'flat-month-current':''}>{chartMonth(d.month)}</span>)}
        </div>
      </div>
    </div>
    <div className="flat-month-readout"><strong>{chartMonth(active.month)}</strong>{series.map(([key,label,color])=><span key={key}><i style={{background:color}}/><span>{label}<b className={active[key]<0?'neg-text':''}>{format(active[key])}</b></span></span>)}</div>
  </>;
}
