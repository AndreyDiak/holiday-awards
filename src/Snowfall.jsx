import {useEffect,useState} from 'react';
import './snowfall.css';

// Fixed variation avoids changing particle positions on photo or ballot updates.
const flakes=Array.from({length:34},(_,index)=>({
 left:((index*47+13)%101)+'%',
 size:(.3+(index*7%11)*.055)+'rem',
 duration:(17+index*11%19)+'s',
 delay:-(index*13%36)+'s',
 sway:(3.5+index%5*.7)+'s',
 drift:((index%2?-1:1)*(.5+index%4*.45))+'rem',
 opacity:.18+(index*3%7)*.055,
}));
export function Snowfall(){
 const [paused,setPaused]=useState(()=>document.hidden);
 useEffect(()=>{const changed=()=>setPaused(document.hidden);document.addEventListener('visibilitychange',changed);return()=>document.removeEventListener('visibilitychange',changed);},[]);
 return <div className="snowfall" aria-hidden="true" data-paused={paused}>{flakes.map((flake,index)=><span className="snowfall-particle" key={index} style={{left:flake.left,'--snow-size':flake.size,'--snow-duration':flake.duration,'--snow-delay':flake.delay,'--snow-sway':flake.sway,'--snow-drift':flake.drift,'--snow-opacity':flake.opacity}}><span className="snowfall-drift"><svg viewBox="0 0 24 24" fill="none"><path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M8.5 4.5 12 8l3.5-3.5M8.5 19.5 12 16l3.5 3.5M3.8 11.3 8.6 10l-1.3-4.8M20.2 12.7 15.4 14l1.3 4.8M3.8 12.7 8.6 14l-1.3 4.8M20.2 11.3 15.4 10l1.3-4.8"/></svg></span></span>)}</div>;
}
