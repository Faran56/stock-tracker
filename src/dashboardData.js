// Read-only inventory overview. Keep balances consistent with the existing tracker.
export function dashboardData(itemInfo, rows, products, orders, period = 6) {
  const items = itemInfo.filter(i => !i.hidden);
  const alerts = items.filter(i => i.alert).sort((a,b) => a.bal - b.bal);
  const groups = { ok: 0, low: 0, out: 0, over: 0, inactive: 0 };
  items.forEach(i => { groups[i.alert || i.status === 'ok' ? i.status : 'inactive']++; });
  const categories = new Map();
  items.forEach(i => {
    const entry = categories.get(i.category) || { name:i.category, items:0, value:0, units:0 };
    entry.items++;
    entry.value += i.value;
    entry.units += Math.max(i.bal, 0);
    categories.set(i.category, entry);
  });
  const movements = new Map();
  const quantity = r => products.reduce((total,p) => total + (Number(r.qty?.[p]) || 0), 0);
  rows.forEach(r => {
    const month = (r.date || '').slice(0,7);
    if (r.status === 'Cancelled' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return;
    const entry = movements.get(month) || { month, incoming:0, outgoing:0, production:0 };
    const n = quantity(r);
    if (r.type === 'in') entry.incoming += n;
    else if (r.purpose === 'production') entry.production += n;
    else entry.outgoing += n;
    movements.set(month, entry);
  });
  // Anchor to the most recent recorded month (useful for archived data).
  const months = [...movements.keys()].sort();
  const trend = [];
  if (months.length) {
    const [y,m] = months[months.length-1].split('-').map(Number);
    for (let n = period-1; n >= 0; n--) {
      const d = new Date(y, m-1-n, 1);
      const month = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
      trend.push(movements.get(month) || {month,incoming:0,outgoing:0,production:0});
    }
  }
  return {
    itemCount: items.length, units: items.reduce((s,i)=>s+Math.max(i.bal,0),0),
    value: items.reduce((s,i)=>s+i.value,0),
    pending: rows.filter(r=>r.status==='Pending').length,
    openOrders: orders.filter(o=>o.status==='Draft'||o.status==='Confirmed').length,
    alerts, groups, categories:[...categories.values()].sort((a,b)=>b.value-a.value || a.name.localeCompare(b.name)),
    trend, recent:[...rows].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,5), quantity
  };
}
