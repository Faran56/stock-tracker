import React,{useMemo,useState} from 'react';
import {FlatDonut,FlatLineChart,chartMoney} from './FlatCharts';

const trendSeries=[['revenue','Revenue','#80a7f7'],['cost','Cost','#ffc17e'],['profit','Gross profit','#10c6b0']];
const segmentsFor=(data,metric)=>data.filter(d=>d[metric]>0).sort((a,b)=>b[metric]-a[metric]).map(d=>({key:d.name,name:d.name,value:d[metric]}));

function ProfitSummary({positive,negative,entity}) {
  const total=positive.reduce((s,p)=>s+p.value,0),loss=negative.reduce((s,p)=>s+p.profit,0);
  return <><div className="profit-product-summary">
    <div><span>Net gross profit</span><b className={total+loss<0?'neg-text':'profit-text'}>{chartMoney(total+loss)}</b></div>
    <div><span>Loss-making {entity} ({negative.length})</span><b className={loss<0?'neg-text':''}>{chartMoney(loss)}</b></div>
  </div>{negative.length>0&&<p className="profit-caption">Losses are included in net profit, not in the positive-profit donut. See the breakdown below for each amount.</p>}</>;
}

export function CustomerProfitChart({data}) {
  const [metric,setMetric]=useState('profit');
  const positive=useMemo(()=>segmentsFor(data,metric),[metric,data]);
  const negative=data.filter(c=>c.profit<0);
  const credits=data.filter(c=>c.revenue<0);
  const creditsTotal=credits.reduce((s,c)=>s+c.revenue,0);
  const revenueTotal=data.reduce((s,c)=>s+c.revenue,0);
  return <>
    <div className="profit-panel-head"><div><h3>Customer performance</h3><p>{metric==='profit'?'Share of positive gross profit':'Share of positive sales revenue'}</p></div>
    <select aria-label="Customer chart metric" className="profit-chart-select" value={metric} onChange={e=>setMetric(e.target.value)}><option value="profit">Profit</option><option value="revenue">Revenue</option></select></div>
    <FlatDonut key={metric} data={positive} label={metric==='profit'?'Positive profit':'Positive revenue'} empty={metric==='profit'?'No positive customer profit in this period.':'No positive sales revenue in this period.'}/>
    {metric==='profit'?<ProfitSummary positive={positive} negative={negative} entity="customers"/>:<div className="profit-product-summary"><div><span>Net revenue</span><b>{chartMoney(revenueTotal)}</b></div>{credits.length>0&&<div><span>Negative revenue ({credits.length})</span><b className="neg-text">{chartMoney(creditsTotal)}</b></div>}</div>}
  </>;
}

export function ProductProfitChart({data}) {
  const positive=useMemo(()=>segmentsFor(data,'profit'),[data]);
  const negative=data.filter(p=>p.profit<0);
  return <>
    <div className="profit-panel-head"><div><h3>Product profit contribution</h3><p>Share of positive gross profit</p></div><span className="profit-count">{positive.length} profitable</span></div>
    <FlatDonut data={positive} label="Positive profit" empty="No positive product profit in this period."/>
    <ProfitSummary positive={positive} negative={negative} entity="products"/>
  </>;
}

export function MonthlyProfitChart({data}) {
  const [period,setPeriod]=useState(6);
  const [chosen,setChosen]=useState(null);
  return <>
    <div className="profit-panel-head"><div><h3>Monthly performance</h3><p>Revenue, cost and gross profit · latest calendar months · AED</p></div>
    <select className="profit-chart-select" aria-label="Monthly chart period" value={period} onChange={e=>{setPeriod(Number(e.target.value));setChosen(null);}}><option value={3}>3 months</option><option value={6}>6 months</option><option value={12}>12 months</option></select></div>
    <FlatLineChart data={data.slice(-period)} series={trendSeries} activeMonth={chosen} onSelect={setChosen} description="Monthly profitability"/>
  </>;
}
