import { useState } from 'react';
import { Dices, Minus, Plus, RotateCcw } from 'lucide-react';

export default function Dice() {
  const [sides,setSides] = useState(20);
  const [count,setCount] = useState(1);
  const [modifier,setModifier] = useState(0);
  const [rolls,setRolls] = useState([]);
  const expression = count+'d'+sides+(modifier ? (modifier>0?' + ':' − ')+Math.abs(modifier) : '');
  function roll() {
    const values = Array.from({length:count},()=>Math.floor(Math.random()*sides)+1);
    const total = values.reduce((a,b)=>a+b,modifier);
    setRolls(prev=>[{expression,values,total,id:(prev[0]?.id||0)+1}, ...prev].slice(0,6));
  }
  function stepper(label,value,update,min,max) {
    return <div className="dice-count">
      <span>{label}</span>
      <button type="button" aria-label={'Decrease '+label} disabled={value===min} onClick={()=>update(value-1)}><Minus size={15}/></button>
      <b>{value}</b>
      <button type="button" aria-label={'Increase '+label} disabled={value===max} onClick={()=>update(value+1)}><Plus size={15}/></button>
    </div>;
  }
  const current = rolls[0];
  return <section className="dice" aria-label="Dice roller">
    <div>
      <h2>Roll the <em>dice</em></h2>
      <div className="dice-sides" aria-label="Die type" role="group">{[4,6,8,10,12,20,100].map(n=>
        <button key={n} type="button" aria-pressed={sides===n} onClick={()=>setSides(n)}>d{n}</button>)}</div>
      {stepper('Dice',count,setCount,1,20)}
      {stepper('Modifier',modifier,setModifier,-20,20)}
      <button type="button" className="dice-go" onClick={roll}><Dices size={21}/>Roll {expression}</button>
    </div>
    <div className="dice-results">
      <div role="status" aria-atomic="true">
        <span>{current ? current.expression : 'Result'}</span>
        <strong key={current?.id}>{current?.total ?? '—'}</strong>
        <p>{current ? 'Dice · '+current.values.join(' + ') : 'Choose a die to start.'}</p>
      </div>
      {!!current && <div><button onClick={()=>setRolls([])} type="button"><RotateCcw size={15}/> Clear rolls</button>
        {rolls.slice(1).map(r=><p key={r.id}>{r.expression} <b>{r.total}</b></p>)}</div>}
    </div>
  </section>;
}
