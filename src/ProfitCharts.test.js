import React from 'react';
import {render,screen,fireEvent} from '@testing-library/react';
import {CustomerProfitChart,ProductProfitChart,MonthlyProfitChart} from './ProfitCharts';
test('customer chart includes losses and switches metric',()=>{
  render(<CustomerProfitChart data={[{name:'A',profit:100,revenue:400},{name:'B',profit:-20,revenue:50}]}/>);
  expect(screen.getByText('AED -20')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Customer chart metric'),{target:{value:'revenue'}});
  expect(screen.getByText('AED 400')).toBeTruthy();
});
test('product ring counts positive profit only; losses reduce net',()=>{
  render(<ProductProfitChart data={[{name:'A',profit:100},{name:'B',profit:-20}]}/>);
  expect(screen.getByText('AED 80')).toBeTruthy();
  expect(screen.getByText('AED -20')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:/A AED 100/}));
  expect(screen.getAllByText('100.0%').length).toBeGreaterThan(0);
});
test('monthly chart supports date range and selection',()=>{
  const data=Array.from({length:8},(_,i)=>({month:`2026-0${i+1}`,revenue:100+i,cost:50,profit:50+i}));
  render(<MonthlyProfitChart data={data}/>);
  expect(screen.getAllByRole('button')).toHaveLength(6);
  fireEvent.change(screen.getByLabelText('Monthly chart period'),{target:{value:'3'}});
  expect(screen.getAllByRole('button')).toHaveLength(3);
  fireEvent.click(screen.getAllByRole('button')[0]);
  expect(screen.getAllByRole('button')[0].getAttribute('aria-pressed')).toBe('true');
});
