import {dashboardData} from './dashboardData';
import {buildItemInfo, computeStock} from './utils';
test('overview uses existing stock rules and excludes hidden items from stock KPIs',()=>{
  const products=['A','B','C','Hidden'];
  const defaults={A:{cost:10,minStock:2,category:'Filters'},B:{cost:2,minStock:3},C:{},Hidden:{hidden:true,cost:9}};
  const rows=[
    {id:'1',date:'2026-10-01',type:'in',status:'Received',qty:{A:20,B:2,Hidden:10}},
    {id:'2',date:'2026-12-01',type:'out',status:'Pending',qty:{A:5}},
    {id:'3',date:'2026-12-02',type:'out',purpose:'production',status:'Delivered',qty:{A:3}},
    {id:'4',date:'2026-12-03',type:'out',status:'Cancelled',qty:{A:99}}
  ];
  const info=buildItemInfo(products,defaults,computeStock(rows,products));
  const d=dashboardData(info,rows,products,[{status:'Draft'},{status:'Cancelled'}],3);
  expect(d.itemCount).toBe(3);expect(d.units).toBe(14);expect(d.value).toBe(124);
  expect(d.pending).toBe(1);expect(d.openOrders).toBe(1);expect(d.alerts.map(i=>i.name)).toEqual(['B']);
  expect(d.groups).toEqual({ok:1,low:1,out:0,over:0,inactive:1});
  expect(d.trend).toEqual([{month:'2026-10',incoming:32,outgoing:0,production:0},{month:'2026-11',incoming:0,outgoing:0,production:0},{month:'2026-12',incoming:0,outgoing:5,production:3}]);
});
test('empty data is safe',()=>{const d=dashboardData([],[],[],[],6);expect(d.trend).toEqual([]);expect(d.value).toBe(0);expect(d.alerts).toEqual([]);});
