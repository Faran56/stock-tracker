import React,{useEffect,useState} from 'react';
import {Moon, Sun} from 'lucide-react';
import {Modal} from './ui';
const palettes={
  Obsidian:['#d11f35','#e12d43','#ff9da9','#b5172c','#777980','#35363c'],
  Ocean:['#4269b5','#527bc5','#a8c6ff','#31589e','#a8c6ff','#c9b8f4'],
  Rose:['#a34570','#b65080','#f4b7d0','#8c315b','#f4b7d0','#e0c1f1'],
  Emerald:['#21765e','#24866a','#a2e4cd','#17664d','#a2e4cd','#c5e2e7'],
  Violet:['#7251b5','#805ec5','#c5b4ff','#6943a9','#c5b4ff','#f0c4e9'],
  Graphite:['#536b88','#5b7595','#c3d1e4','#445e7b','#c3d1e4','#a9b5cb']
};
export function useAppearance(){
  const [prefs,setPrefs]=useState(()=>{
    try {const p=JSON.parse(localStorage.getItem('stock_appearance_v1')||'{}');return {mode:p.mode==='light'?'light':'dark',palette:Object.prototype.hasOwnProperty.call(palettes,p.palette)?p.palette:'Obsidian',compact:!!p.compact,motion:p.motion!==false};}
    catch{return {mode:'dark',palette:'Obsidian',compact:false,motion:true};}
  });
  useEffect(()=>{
    const root=document.documentElement;
    root.dataset.stockMode=prefs.mode;root.dataset.stockPalette=prefs.palette;root.dataset.stockMotion=prefs.motion?'on':'off';
    const [brand,bright,tint,light,mesh,mesh2]=palettes[prefs.palette];
    for(const [k,v] of Object.entries({'--brand':brand,'--brand-bright':bright,'--accent-dim':brand+'26','--accent':prefs.mode==='light'?light:tint,'--mesh':mesh,'--mesh2':mesh2}))root.style.setProperty(k,v);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',prefs.mode==='light'?'#f2f3f5':'#141518');
    try{localStorage.setItem('stock_appearance_v1',JSON.stringify(prefs));}catch{}
  },[prefs]);
  return [prefs,(patch)=>setPrefs(p=>({...p,...patch}))];
}
export default function Appearance({prefs,update,onClose}){
  useEffect(()=>{const listener=e=>{if(e.key==='Escape')onClose();};document.addEventListener('keydown',listener);return()=>document.removeEventListener('keydown',listener);},[onClose]);
  return <Modal title="Appearance" onClose={onClose}>
    <div className="appearance-section"><label>Colour mode</label><div className="appearance-modes"><button className="btn btn-ghost" aria-pressed={prefs.mode==='dark'} onClick={()=>update({mode:'dark'})}><Moon size={16}/> Dark</button><button className="btn btn-ghost" aria-pressed={prefs.mode==='light'} onClick={()=>update({mode:'light'})}><Sun size={16}/> Light</button></div></div>
    <div className="appearance-section"><label>Theme</label><div className="appearance-grid">{Object.entries(palettes).map(([name,p])=><button className="appearance-swatch" key={name} aria-pressed={prefs.palette===name} onClick={()=>update({palette:name})}><span style={{background:`linear-gradient(145deg,${p[4]},${p[5]})`}}><i style={{background:p[0]}}/></span>{name}</button>)}</div></div>
    <label className="appearance-check"><span>Compact desktop navigation</span><input type="checkbox" checked={prefs.compact} onChange={e=>update({compact:e.target.checked})}/></label>
    <label className="appearance-check"><span>Background animation</span><input type="checkbox" checked={prefs.motion} onChange={e=>update({motion:e.target.checked})}/></label>
  </Modal>;
}
