import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {CustomerProfitChart,ProductProfitChart,MonthlyProfitChart} from './ProfitCharts';
import {FlatDonut,FlatLineChart} from './FlatCharts';

test('customer donut accounts for losses and switches to revenue',()=>{
  render(<CustomerProfitChart data={[{name:'A',profit:100,revenue:400},{name:'B',profit:-20,revenue:50}]}/>);
  expect(screen.getByText('AED -20')).toBeTruthy();
  expect(screen.getByText('AED 80')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Customer chart metric'),{target:{value:'revenue'}});
  expect(screen.getByText('AED 400')).toBeTruthy();
  expect(screen.getByText('AED 450')).toBeTruthy();
});
test('product donut counts positive profit only; losses reduce net',()=>{
  render(<ProductProfitChart data={[{name:'A',profit:100},{name:'B',profit:-20}]}/>);
  expect(screen.getByText('AED 80')).toBeTruthy();
  expect(screen.getByText('AED -20')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/A AED 100/}));
  expect(screen.getAllByText('100.0%').length).toBeGreaterThan(0);
});
test('all positive components appear in scrollable legend and slices are selectable',()=>{
  const {container}=render(<FlatDonut label="Profit" data={Array.from({length:9},(_,i)=>({key:String(i),name:'Item '+i,value:i+1}))}/>);
  expect(container.querySelectorAll('.flat-slice path')).toHaveLength(9);
  expect(screen.getAllByRole('button')).toHaveLength(9);
  fireEvent.click(container.querySelector('[data-slice="8"]'));
  expect(screen.getByRole('button',{name:/Item 8/}).getAttribute('aria-pressed')).toBe('true');
  expect(container.querySelector('.flat-donut-center strong').textContent).toBe('20.0%');
});
test('monthly line chart supports date range, negative values and selection',()=>{
  const data=Array.from({length:8},(_,i)=>({month:`2026-0${i+1}`,revenue:100+i,cost:150,profit:100+i-150}));
  const {container}=render(<MonthlyProfitChart data={data}/>);
  expect(screen.getAllByRole('button')).toHaveLength(6);
  expect(container.querySelectorAll('polyline')).toHaveLength(3);
  expect(container.querySelector('.flat-zero-line')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Monthly chart period'),{target:{value:'3'}});
  expect(screen.getAllByRole('button')).toHaveLength(3);
  fireEvent.click(screen.getAllByRole('button')[0]);
  expect(screen.getAllByRole('button')[0].getAttribute('aria-pressed')).toBe('true');
});
test('all zero series use finite line coordinates',()=>{
  const {container}=render(<FlatLineChart data={[{month:'2026-01',profit:0}]} series={[['profit','Profit','#0a9']]} onSelect={()=>{}}/>);
  expect(container.querySelector('polyline').getAttribute('points')).toBe('50,100');
});
