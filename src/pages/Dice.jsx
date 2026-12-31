import { useRef, useState } from 'react';
import DiceScene from './DiceScene';
import { canMove } from '../motion';
import { Dices, Minus, Plus, RotateCcw } from 'lucide-react';

export default function Dice() {
  const [sides,setSides] = useState(20);
  const [count,setCount] = useState(1);
  const [modifier,setModifier] = useState(0);
  const [rolls,setRolls] = useState([]);
  const [preview,setPreview] = useState(true);
  const stage = useRef(null);
  const expression = count+'d'+sides+(modifier ? (modifier>0?' + ':' − ')+Math.abs(modifier) : '');
  function roll() {
    const values = Array.from({length:count},()=>Math.floor(Math.random()*sides)+1);
    const total = values.reduce((a,b)=>a+b,modifier);
    setPreview(false);
    setRolls(prev=>[{expression,values,total,sides,modifier,id:(prev[0]?.id||0)+1}, ...prev].slice(0,6));
    stage.current.scrollIntoView({block:'nearest', behavior:canMove() ? 'smooth' : 'instant'});
  }
  function stepper(label,value,update,min,max) {
    return <div className="dice-count">
      <span>{label}</span>
      <button type="button" aria-label={'Decrease '+label} disabled={value===min} onClick={()=>update(value-1)}><Minus size={15}/></button>
      <b>{value}</b>
      <button type="button" aria-label={'Increase '+label} disabled={value===max} onClick={()=>update(value+1)}><Plus size={15}/></button>
    </div>;
  }
  const current = preview ? null : rolls[0];
  return <section className="dice" id="roll" aria-label="Dice roller">
    <div>
      <h2>Roll the <em>dice</em></h2>
      <div className="dice-sides" aria-label="Die type" role="group">{[4,6,8,10,12,20,100].map(n=>
        <button key={n} type="button" aria-pressed={sides===n} onClick={()=>{if (n!==sides) setPreview(true); setSides(n);}}>d{n}</button>)}</div>
      {stepper('Dice',count,setCount,1,20)}
      {stepper('Modifier',modifier,setModifier,-20,20)}
      <button type="button" className="dice-go" onClick={roll}><Dices size={21}/>Roll {expression}</button>
    </div>
    <div className="dice-results">
      <div className="dice-stage" ref={stage}>
        <DiceScene roll={current} sides={sides}/>
        <div role="status" aria-atomic="true">
          {current ? <div className="roll-total" key={current.id}>
            <span>{current.expression}</span><strong>{current.total}</strong>
            {(current.values.length>1 || !!current.modifier) && <p>{current.values.join(' + ')}
              {current.modifier ? (current.modifier>0?' + ':' − ')+Math.abs(current.modifier) : ''}</p>}
          </div> : <span>{sides===100 ? 'Percentile dice · 00 + 0 = 100' : 'd'+sides+' · Ready to roll'}</span>}
        </div>
      </div>
      {!!rolls.length && <div className="roll-history"><button onClick={()=>{setRolls([]); setPreview(true);}} type="button"><RotateCcw size={15}/> Clear rolls</button>
        {rolls.slice(current ? 1 : 0).map(r=><p key={r.id}>{r.expression} <b>{r.total}</b></p>)}</div>}
    </div>
  </section>;
}
