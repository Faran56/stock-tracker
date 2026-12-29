import React, { useMemo, useState, useRef } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import { CustomerProfitChart, ProductProfitChart, MonthlyProfitChart } from './ProfitCharts';
import {
  Download, FileText, TrendingUp, TrendingDown, DollarSign,
  Crown, ArrowUp, ArrowDown, Loader2,
} from 'lucide-react';

const fmt = (n) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const money = (n) => `AED ${fmt(n)}`;
const pct = (n) => `${Number(n || 0).toFixed(1)}%`;
const DEFAULT_CATEGORY = 'General';
const today = () => new Date().toISOString().slice(0, 10);

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function monthLabel(m) {
  if (!m) return '';
  const [y, mo] = m.split('-');
  return `${MONTH_NAMES[Number(mo) - 1]} ${y}`;
}
function prevMonthOf(m) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 2, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function rowProfit(r, products, itemDefaults) {
  let revenue = 0, cost = 0, qtyTotal = 0;
  products.forEach(p => {
    const qty = Number(r.qty?.[p] || 0);
    let price = Number(r.price?.[p] || 0);
    let unitCost = Number(r.cost?.[p] || 0);
    if (!price) price = Number(itemDefaults?.[p]?.price) || 0;
    if (!unitCost) unitCost = Number(itemDefaults?.[p]?.cost) || 0;
    revenue += qty * price;
    cost += qty * unitCost;
    qtyTotal += qty;
  });
  return { revenue, cost, profit: revenue - cost, qtyTotal };
}

function aggregate(saleRows, products, itemDefaults) {
  const byCustomer = {};
  const byProduct = {};
  const byCategory = {};
  products.forEach(p => (byProduct[p] = { name: p, revenue: 0, cost: 0, profit: 0, qty: 0 }));

  saleRows.forEach(r => {
    const key = r.customer || 'Unknown';
    const { revenue, cost, profit, qtyTotal } = rowProfit(r, products, itemDefaults);
    if (!byCustomer[key]) byCustomer[key] = { name: key, revenue: 0, cost: 0, profit: 0, orders: 0, qty: 0 };
    byCustomer[key].revenue += revenue;
    byCustomer[key].cost += cost;
    byCustomer[key].profit += profit;
    byCustomer[key].orders += 1;
    byCustomer[key].qty += qtyTotal;

    products.forEach(p => {
      const qty = Number(r.qty?.[p] || 0);
      if (!qty) return;
      let price = Number(r.price?.[p] || 0) || Number(itemDefaults?.[p]?.price) || 0;
      let unitCost = Number(r.cost?.[p] || 0) || Number(itemDefaults?.[p]?.cost) || 0;
      byProduct[p].revenue += qty * price;
      byProduct[p].cost += qty * unitCost;
      byProduct[p].profit += qty * (price - unitCost);
      byProduct[p].qty += qty;

      const cat = itemDefaults?.[p]?.category || DEFAULT_CATEGORY;
      if (!byCategory[cat]) byCategory[cat] = { name: cat, revenue: 0, cost: 0, profit: 0, qty: 0 };
      byCategory[cat].revenue += qty * price;
      byCategory[cat].cost += qty * unitCost;
      byCategory[cat].profit += qty * (price - unitCost);
      byCategory[cat].qty += qty;
    });
  });

  const custList = Object.values(byCustomer).sort((a, b) => b.profit - a.profit);
  const prodList = Object.values(byProduct).sort((a, b) => b.profit - a.profit);
  const catList = Object.values(byCategory).sort((a, b) => b.profit - a.profit);
  const totals = saleRows.reduce((acc, r) => {
    const { revenue, cost, profit } = rowProfit(r, products, itemDefaults);
    acc.revenue += revenue; acc.cost += cost; acc.profit += profit;
    return acc;
  }, { revenue: 0, cost: 0, profit: 0 });

  return { byCustomer: custList, byProduct: prodList, byCategory: catList, totals };
}

export default function Reports({ rows, products: allProducts, itemDefaults, categories }) {
  // Items flagged "production material" are consumed, not sold: they have no
  // sales price, so counting them would make every order look like a loss.
  const products = useMemo(
    () => allProducts.filter(p => !itemDefaults?.[p]?.internal),
    [allProducts, itemDefaults]
  );

  const [exportNote, setExportNote] = useState(null);
  const [exporting, setExporting] = useState(false);

  const custChartRef = useRef(null);
  const prodChartRef = useRef(null);
  const trendChartRef = useRef(null);

  const allSaleRows = useMemo(
    () => rows.filter(r => r.type === 'out' && r.status !== 'Cancelled' && r.purpose !== 'production' && products.some(p => Number(r.qty?.[p]) > 0)),
    [rows, products]
  );

  const availableMonths = useMemo(
    () => [...new Set(rows.map(r => (r.date || '').slice(0, 7)).filter(Boolean))].sort((a, b) => b.localeCompare(a)),
    [rows]
  );
  const [selectedMonth, setSelectedMonth] = useState(() => availableMonths[0] || 'All');

  const saleRows = useMemo(() => {
    if (selectedMonth === 'All') return allSaleRows;
    return allSaleRows.filter(r => (r.date || '').slice(0, 7) === selectedMonth);
  }, [allSaleRows, selectedMonth]);

  const prevSaleRows = useMemo(() => {
    if (selectedMonth === 'All') return [];
    const prevKey = prevMonthOf(selectedMonth);
    return allSaleRows.filter(r => (r.date || '').slice(0, 7) === prevKey);
  }, [allSaleRows, selectedMonth]);

  const { byCustomer, byProduct, byCategory, totals } = useMemo(
    () => aggregate(saleRows, products, itemDefaults),
    [saleRows, products, itemDefaults]
  );
  const { totals: prevTotals } = useMemo(
    () => aggregate(prevSaleRows, products, itemDefaults),
    [prevSaleRows, products, itemDefaults]
  );
  const hasPrev = selectedMonth !== 'All' && prevSaleRows.length > 0;
  const profitMargin = totals.revenue > 0 ? (totals.profit / totals.revenue) * 100 : 0;
  const profitDelta = hasPrev && prevTotals.profit !== 0
    ? ((totals.profit - prevTotals.profit) / Math.abs(prevTotals.profit)) * 100
    : null;

  const jobs = useMemo(() => saleRows.map(r => {
    const { revenue, cost, profit, qtyTotal } = rowProfit(r, products, itemDefaults);
    return { id: r.id, date: r.date, customer: r.customer || 'Unknown', description: r.description, invoiceNo: r.invoiceNo, qty: qtyTotal, revenue, cost, profit };
  }), [saleRows, products, itemDefaults]);
  const topJobs = jobs.filter(j=>j.profit>0).sort((a,b)=>b.profit-a.profit).slice(0,6);
  const weakJobs = jobs.filter(j=>j.profit<0).sort((a,b)=>a.profit-b.profit).slice(0,6);

  const monthlyTrend = useMemo(() => {
    const map = {};
    allSaleRows.forEach(r => {
      const m = (r.date || '').slice(0, 7);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) return;
      const { revenue, cost, profit } = rowProfit(r, products, itemDefaults);
      if (!map[m]) map[m] = { month: m, revenue: 0, cost: 0, profit: 0 };
      map[m].revenue += revenue; map[m].cost += cost; map[m].profit += profit;
    });
    const keys=Object.keys(map).sort();
    if (!keys.length) return [];
    const [year,mo]=keys[keys.length-1].split('-').map(Number);
    return Array.from({length:12},(_,i)=>{
      const date=new Date(year,mo-12+i,1);
      const key=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}`;
      return map[key]||{month:key,revenue:0,cost:0,profit:0};
    });
  }, [allSaleRows, products, itemDefaults]);

  const topProducts = byProduct.filter(p => p.qty > 0 && p.profit > 0).slice(0, 3);

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    const custSheet = XLSX.utils.json_to_sheet(byCustomer.map(c => ({
      Customer: c.name, Orders: c.orders, 'Qty Sold': c.qty,
      'Revenue (AED)': c.revenue, 'Cost (AED)': c.cost, 'Profit (AED)': c.profit,
      'Margin %': c.revenue > 0 ? ((c.profit / c.revenue) * 100).toFixed(1) : 0,
    })));
    const prodSheet = XLSX.utils.json_to_sheet(byProduct.map(p => ({
      Product: p.name, 'Qty Sold': p.qty, 'Revenue (AED)': p.revenue, 'Cost (AED)': p.cost, 'Profit (AED)': p.profit,
      'Margin %': p.revenue > 0 ? ((p.profit / p.revenue) * 100).toFixed(1) : 0,
    })));
    const catSheet = XLSX.utils.json_to_sheet(byCategory.map(c => ({
      Category: c.name, 'Qty Sold': c.qty, 'Revenue (AED)': c.revenue, 'Cost (AED)': c.cost, 'Profit (AED)': c.profit,
      'Margin %': c.revenue > 0 ? ((c.profit / c.revenue) * 100).toFixed(1) : 0,
    })));
    const jobSheet = XLSX.utils.json_to_sheet(jobs.map(j => ({
      Date: j.date, Customer: j.customer, Description: j.description, 'Invoice #': j.invoiceNo || '',
      Qty: j.qty, 'Revenue (AED)': j.revenue, 'Cost (AED)': j.cost, 'Profit (AED)': j.profit,
    })));
    XLSX.utils.book_append_sheet(wb, custSheet, 'By Customer');
    XLSX.utils.book_append_sheet(wb, prodSheet, 'By Product');
    XLSX.utils.book_append_sheet(wb, catSheet, 'By Category');
    XLSX.utils.book_append_sheet(wb, jobSheet, 'By Job');
    const summarySheet=XLSX.utils.json_to_sheet([{Period:selectedMonth==='All'?'All time':monthLabel(selectedMonth),'Revenue (AED)':totals.revenue,'Cost (AED)':totals.cost,'Gross Profit (AED)':totals.profit,'Gross Margin %':profitMargin,'Sales transactions':jobs.length}]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');
    XLSX.writeFile(wb, `profit_report_${selectedMonth === 'All' ? 'all' : selectedMonth}_${today()}.xlsx`);
    showNote('Exported to Excel');
  }

  async function captureChart(ref) {
    if (!ref.current) return null;
    const canvas = await html2canvas(ref.current, { backgroundColor: getComputedStyle(ref.current).backgroundColor, scale: 2 });
    return canvas;
  }

  async function exportPDF() {
    setExporting(true);
    try {
      const doc = new jsPDF({ compress: true });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 14;

      doc.setFillColor(15, 17, 23);
      doc.rect(0, 0, pageW, 32, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.text('Profit Report', margin, 15);
      doc.setFontSize(10);
      doc.setTextColor(160, 170, 200);
      doc.text(`${selectedMonth === 'All' ? 'All time' : monthLabel(selectedMonth)}  -  Generated ${today()}`, margin, 23);

      const kpis = [
        { label: 'Revenue', value: money(totals.revenue), color: [79, 125, 255] },
        { label: 'Cost', value: money(totals.cost), color: [239, 68, 68] },
        { label: 'Profit', value: money(totals.profit), color: [34, 197, 94] },
        { label: 'Margin', value: pct(profitMargin), color: [245, 158, 11] },
      ];
      const boxW = (pageW - margin * 2 - 3 * 6) / 4;
      let bx = margin;
      const boxY = 40;
      kpis.forEach(k => {
        doc.setFillColor(245, 246, 250);
        doc.roundedRect(bx, boxY, boxW, 22, 2, 2, 'F');
        doc.setFillColor(k.color[0], k.color[1], k.color[2]);
        doc.roundedRect(bx, boxY, 3, 22, 1, 1, 'F');
        doc.setTextColor(100, 100, 100);
        doc.setFontSize(8);
        doc.text(k.label.toUpperCase(), bx + 7, boxY + 8);
        doc.setTextColor(30, 30, 30);
        doc.setFontSize(12);
        doc.text(String(k.value), bx + 7, boxY + 17);
        bx += boxW + 6;
      });

      let y = boxY + 30;

      if (profitDelta !== null) {
        doc.setFontSize(9);
        const up = profitDelta >= 0;
        doc.setTextColor(up ? 34 : 200, up ? 150 : 60, up ? 90 : 60);
        doc.text(`${up ? 'UP' : 'DOWN'} ${pct(Math.abs(profitDelta))} vs previous month (${money(prevTotals.profit)})`, margin, y);
        y += 8;
      }

      doc.setFontSize(9);
      doc.setTextColor(80);
      doc.text('Recorded sales, including pending; excludes cancelled and production consumption.', margin, y);
      y += 8;

      const [custCanvas, prodCanvas, trendCanvas] = await Promise.all([
        captureChart(custChartRef), captureChart(prodChartRef), captureChart(trendChartRef),
      ]);

      // Ensure charts remain readable and never overlap in PDF exports, even
      // when captured from a tall mobile layout.
      const addCanvasImg = canvas => {
        if (!canvas) return;
        const maxW=pageW-margin*2;
        const ratio=canvas.height/canvas.width;
        const w=Math.min(maxW,135/ratio), h=w*ratio;
        if(y+h>280){doc.addPage();y=16;}
        doc.addImage(canvas.toDataURL('image/jpeg',0.91),'JPEG',margin+(maxW-w)/2,y,w,h);
        y+=h+8;
      };
      addCanvasImg(trendCanvas);
      addCanvasImg(custCanvas);
      addCanvasImg(prodCanvas);

      doc.addPage();
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(13);
      doc.text('Profit by Customer (Job)', margin, 18);
      autoTable(doc, {
        head: [['Customer', 'Orders', 'Qty', 'Revenue', 'Cost', 'Profit', 'Margin']],
        body: byCustomer.map(c => [
          c.name, c.orders, fmt(c.qty), money(c.revenue), money(c.cost), money(c.profit),
          c.revenue > 0 ? pct((c.profit / c.revenue) * 100) : '-',
        ]),
        startY: 24,
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [79, 125, 255] },
      });

      let y2 = doc.lastAutoTable.finalY + 12;
      doc.setFontSize(13);
      doc.text('Profit by Product', margin, y2);
      autoTable(doc, {
        head: [['Product', 'Qty Sold', 'Revenue', 'Cost', 'Profit', 'Margin']],
        body: byProduct.map((p, i) => [
          i < 3 && p.profit > 0 ? `${p.name}  * High Profit` : p.name,
          fmt(p.qty), money(p.revenue), money(p.cost), money(p.profit),
          p.revenue > 0 ? pct((p.profit / p.revenue) * 100) : '-',
        ]),
        startY: y2 + 6,
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [34, 197, 94] },
      });

      let yc = doc.lastAutoTable.finalY + 12;
      if (yc > 250) { doc.addPage(); yc = 16; }
      doc.setFontSize(13);
      doc.text('Profit by Category', margin, yc);
      autoTable(doc, {
        head: [['Category', 'Qty Sold', 'Revenue', 'Cost', 'Profit', 'Margin']],
        body: byCategory.map(c => [
          c.name, fmt(c.qty), money(c.revenue), money(c.cost), money(c.profit),
          c.revenue > 0 ? pct((c.profit / c.revenue) * 100) : '-',
        ]),
        startY: yc + 6,
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [139, 92, 246] },
      });

      let y3 = doc.lastAutoTable.finalY + 12;
      if (y3 > 250) { doc.addPage(); y3 = 16; }
      doc.setFontSize(13);
      doc.text('Top Jobs', margin, y3);
      autoTable(doc, {
        head: [['Date', 'Customer', 'Description', 'Qty', 'Profit']],
        body: topJobs.map(j => [j.date, j.customer, j.description || '-', fmt(j.qty), money(j.profit)]),
        startY: y3 + 6,
        styles: { fontSize: 8, cellPadding: 3 },
        headStyles: { fillColor: [34, 197, 94] },
      });

      let y4 = doc.lastAutoTable.finalY + 12;
      if (weakJobs.length > 0) {
        if (y4 > 250) { doc.addPage(); y4 = 16; }
        doc.setFontSize(13);
        doc.text('Loss-making Jobs', margin, y4);
        autoTable(doc, {
          head: [['Date', 'Customer', 'Description', 'Qty', 'Profit']],
          body: weakJobs.map(j => [j.date, j.customer, j.description || '-', fmt(j.qty), money(j.profit)]),
          startY: y4 + 6,
          styles: { fontSize: 8, cellPadding: 3 },
          headStyles: { fillColor: [239, 68, 68] },
          bodyStyles: { textColor: [150, 30, 30] },
        });
      }

      doc.save(`profit_report_${selectedMonth === 'All' ? 'all' : selectedMonth}_${today()}.pdf`);
      showNote('Exported to PDF');
    } finally {
      setExporting(false);
    }
  }

  function showNote(msg) {
    setExportNote(msg);
    setTimeout(() => setExportNote(null), 3000);
  }

  return (
    <div className="reports-wrap">
      <div className="reports-header">
        <div>
          <h2>Profit Reporting</h2>
          <div className="reports-sub">{selectedMonth === 'All' ? 'All-time overview' : `Report for ${monthLabel(selectedMonth)}`}</div>
        </div>
        <div className="reports-actions">
          <select aria-label="Report month" className="month-select" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}>
            <option value="All">All time</option>
            {availableMonths.map(m => <option key={m} value={m}>{monthLabel(m)}</option>)}
          </select>
          <button className="btn btn-ghost" onClick={exportExcel}><Download size={15} /> Excel</button>
          <button className="btn btn-ghost" onClick={exportPDF} disabled={exporting}>
            {exporting ? <Loader2 size={15} className="spin" /> : <FileText size={15} />} PDF
          </button>
        </div>
      </div>

      <div className="kpi-strip">
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--accent"><DollarSign size={18} /></div>
          <div>
            <div className="kpi-label">Revenue</div>
            <div className="kpi-value">{money(totals.revenue)}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--red"><TrendingDown size={18} /></div>
          <div>
            <div className="kpi-label">Cost</div>
            <div className="kpi-value">{money(totals.cost)}</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--green"><TrendingUp size={18} /></div>
          <div>
            <div className="kpi-label">Gross Profit</div>
            <div className={`kpi-value ${totals.profit<0?'neg-text':'kpi-value--green'}`}>{money(totals.profit)}</div>
            {profitDelta !== null && (
              <div className={`kpi-delta ${profitDelta >= 0 ? 'up' : 'down'}`}>
                {profitDelta >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />} {pct(Math.abs(profitDelta))} vs last month
              </div>
            )}
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon kpi-icon--accent"><TrendingUp size={18} /></div>
          <div>
            <div className="kpi-label">Gross Margin</div>
            <div className={`kpi-value ${profitMargin<0?'neg-text':''}`}>{profitMargin.toFixed(1)}%</div>
          </div>
        </div>
      </div>

      <div className="profit-scope"><span><b>{fmt(jobs.length)}</b> sales transactions</span><span><b>{fmt(byCustomer.length)}</b> customers</span><span>Recorded sales · excludes cancelled and production consumption · includes pending</span></div>

      <div className="chart-card chart-card--wide profit-chart-card profit-month-card" ref={trendChartRef}>
        <MonthlyProfitChart data={monthlyTrend} />
      </div>
      <div className="charts-grid profit-charts-grid">
        <div className="chart-card profit-chart-card" ref={custChartRef}><CustomerProfitChart data={byCustomer}/></div>
        <div className="chart-card profit-chart-card" ref={prodChartRef}><ProductProfitChart data={byProduct}/></div>
      </div>

      {topProducts.length > 0 && (
        <div className="highlight-strip">
          {topProducts.map((p, i) => (
            <div key={p.name} className="highlight-card">
              <div className="highlight-rank"><Crown size={14} /> #{i + 1} High Profit Product</div>
              <div className="highlight-name">{p.name}</div>
              <div className="highlight-profit">{money(p.profit)}</div>
              <div className="highlight-sub">{p.revenue > 0 ? pct((p.profit / p.revenue) * 100) : '—'} margin · {fmt(p.qty)} units sold</div>
            </div>
          ))}
        </div>
      )}

      <div className="tables-grid">
        <div className="report-table-card">
          <h3>Top Jobs</h3>
          <table className="report-table">
            <thead>
              <tr><th>Customer</th><th>Date</th><th className="num-col">Qty</th><th className="num-col">Profit</th></tr>
            </thead>
            <tbody>
              {topJobs.length === 0 && <tr><td colSpan={4} className="empty-state">No data yet</td></tr>}
              {topJobs.map(j => (
                <tr key={j.id}>
                  <td>{j.customer}<div className="memo-cell">{j.description}</div></td>
                  <td className="mono-cell">{j.date}</td>
                  <td className="num-col">{fmt(j.qty)}</td>
                  <td className="num-col profit-text">{money(j.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="report-table-card">
          <h3>Loss-making Jobs</h3>
          <table className="report-table">
            <thead>
              <tr><th>Customer</th><th>Date</th><th className="num-col">Qty</th><th className="num-col">Profit</th></tr>
            </thead>
            <tbody>
              {weakJobs.length === 0 && <tr><td colSpan={4} className="empty-state">No loss-making jobs in this period</td></tr>}
              {weakJobs.map(j => (
                <tr key={j.id} className={j.profit < 0 ? 'row-loss' : ''}>
                  <td>{j.customer}<div className="memo-cell">{j.description}</div></td>
                  <td className="mono-cell">{j.date}</td>
                  <td className="num-col">{fmt(j.qty)}</td>
                  <td className={`num-col ${j.profit < 0 ? 'neg-text' : ''}`}>{money(j.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tables-grid">
        <div className="report-table-card">
          <h3>Customer Breakdown</h3>
          <table className="report-table">
            <thead>
              <tr><th>Customer</th><th className="num-col">Orders</th><th className="num-col">Revenue</th><th className="num-col">Cost</th><th className="num-col">Profit</th><th className="num-col">Margin</th></tr>
            </thead>
            <tbody>
              {byCustomer.length === 0 && <tr><td colSpan={6} className="empty-state">No data yet</td></tr>}
              {byCustomer.map(c => (
                <tr key={c.name}>
                  <td>{c.name}</td>
                  <td className="num-col">{c.orders}</td>
                  <td className="num-col">{money(c.revenue)}</td>
                  <td className="num-col">{money(c.cost)}</td>
                  <td className={`num-col ${c.profit < 0 ? 'neg-text' : 'profit-text'}`}>{money(c.profit)}</td>
                  <td className="num-col">{c.revenue > 0 ? pct((c.profit / c.revenue) * 100) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="report-table-card">
          <h3>Product Breakdown</h3>
          <table className="report-table">
            <thead>
              <tr><th>Product</th><th className="num-col">Qty Sold</th><th className="num-col">Revenue</th><th className="num-col">Cost</th><th className="num-col">Profit</th><th className="num-col">Margin</th></tr>
            </thead>
            <tbody>
              {byProduct.map((p, i) => (
                <tr key={p.name}>
                  <td>{p.name}{i < 3 && p.profit > 0 && <span className="crown-badge"><Crown size={11} /> High</span>}</td>
                  <td className="num-col">{fmt(p.qty)}</td>
                  <td className="num-col">{money(p.revenue)}</td>
                  <td className="num-col">{money(p.cost)}</td>
                  <td className={`num-col ${p.profit < 0 ? 'neg-text' : 'profit-text'}`}>{money(p.profit)}</td>
                  <td className="num-col">{p.revenue > 0 ? pct((p.profit / p.revenue) * 100) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {byCategory.length > 1 && (
        <div className="tables-grid">
          <div className="report-table-card" style={{ gridColumn: '1 / -1' }}>
            <h3>Category Breakdown</h3>
            <table className="report-table">
              <thead>
                <tr><th>Category</th><th className="num-col">Qty Sold</th><th className="num-col">Revenue</th><th className="num-col">Cost</th><th className="num-col">Profit</th><th className="num-col">Margin</th></tr>
              </thead>
              <tbody>
                {byCategory.length === 0 && <tr><td colSpan={6} className="empty-state">No data yet</td></tr>}
                {byCategory.map(c => (
                  <tr key={c.name}>
                    <td><span className="category-badge">{c.name}</span></td>
                    <td className="num-col">{fmt(c.qty)}</td>
                    <td className="num-col">{money(c.revenue)}</td>
                    <td className="num-col">{money(c.cost)}</td>
                    <td className={`num-col ${c.profit < 0 ? 'neg-text' : 'profit-text'}`}>{money(c.profit)}</td>
                    <td className="num-col">{c.revenue > 0 ? pct((c.profit / c.revenue) * 100) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {exportNote && <div className="toast">{exportNote}</div>}
    </div>
  );
}

