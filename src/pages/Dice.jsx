import { useCallback, useEffect, useRef, useState } from 'react';
import DiceScene from './DiceScene';
import { diceAudio } from '../diceAudio';
import { canMove } from '../motion';
import { Dices, Minus, MousePointer2, Plus, RotateCcw, Volume2, VolumeX } from 'lucide-react';

export default function Dice() {
  const [sides,setSides] = useState(20);
  const [count,setCount] = useState(1);
  const [modifier,setModifier] = useState(0);
  const [rolls,setRolls] = useState([]);
  const [attempt,setAttempt] = useState(null);
  const [power,setPower] = useState(null);
  const [sound,setSound] = useState(()=>{
    try { return localStorage.getItem('wildsen-dice-muted') !== 'yes'; } catch { return true; }
  });
  const [audio] = useState(diceAudio);
  const [unavailable,setUnavailable] = useState(false);
  useEffect(()=>()=>audio.dispose(),[audio]);
  const rolling = !!attempt && attempt.id !== rolls[0]?.id;
  const current = attempt && !rolling ? rolls[0] : null;
  const stage = useRef(null);
  const expression = count+'d'+sides+(modifier ? (modifier>0?' + ':' − ')+Math.abs(modifier) : '');

  function roll(manual=false) {
    if (rolling) return;
    if (sound && !audio.enable()) setUnavailable(true);
    setPower(null);
    setAttempt({id:(rolls[0]?.id||0)+1, count, sides, modifier, expression, manual});
    if (!manual) stage.current.scrollIntoView({block:'nearest', behavior:canMove() ? 'smooth' : 'instant'});
  }
  const landed = useCallback((roll,values)=>{
    const total = values.reduce((sum,n)=>sum+n,roll.modifier);
    setRolls(prev=>prev[0]?.id===roll.id ? prev : [{...roll,values,total}, ...prev].slice(0,6));
  },[]);
  function toggleSound() {
    if (sound) audio.mute();
    else if (!audio.enable()) { setUnavailable(true); return; }
    setSound(!sound);
    try { localStorage.setItem('wildsen-dice-muted',sound ? 'yes' : 'no'); } catch { /* session only */ }
  }
  function stepper(label,value,update,min,max) {
    return <div className="dice-count">
      <span>{label}</span>
      <button type="button" aria-label={'Decrease '+label} disabled={rolling || value===min} onClick={()=>{setAttempt(null); update(value-1);}}><Minus size={15}/></button>
      <b>{value}</b>
      <button type="button" aria-label={'Increase '+label} disabled={rolling || value===max} onClick={()=>{setAttempt(null); update(value+1);}}><Plus size={15}/></button>
    </div>;
  }
  return <section className="dice" aria-label="Dice roller">
    <div>
      <h2>Roll the <em>dice</em></h2>
      <div className="dice-sides" aria-label="Die type" role="group">{[4,6,8,10,12,20,100].map(n=>
        <button key={n} type="button" disabled={rolling} aria-pressed={sides===n} onClick={()=>{if (n!==sides) setAttempt(null); setSides(n);}}>d{n}</button>)}</div>
      {stepper('Dice',count,setCount,1,20)}
      {stepper('Modifier',modifier,setModifier,-20,20)}
      <div className="throw-actions">
        <button type="button" className="dice-go" disabled={rolling} aria-describedby="throw-help" onClick={()=>roll()}><Dices size={21}/>{rolling ? 'Rolling…' : 'Roll '+expression}</button>
        <button type="button" className="throw-sound" disabled={unavailable} onClick={toggleSound}
          aria-label="Dice sound" aria-pressed={sound && !unavailable}
          title={unavailable ? 'Sound unavailable' : sound ? 'Mute dice' : 'Enable dice sound'}>
          {sound && !unavailable ? <Volume2 size={18}/> : <VolumeX size={18}/>}
          {unavailable ? 'No audio' : sound ? 'Sound on' : 'Sound off'}
        </button>
      </div>
    </div>
    <div className="dice-results">
      <div className="dice-stage" ref={stage} data-rolling={rolling} data-aiming={power!==null}>
        <DiceScene roll={attempt} sides={sides} count={count} onLand={landed} onImpact={audio.hit}
          onPower={setPower} onThrow={()=>roll(true)}/>
        <div role="status" aria-atomic="true">
          {power!==null ? <div className="throw-meter" aria-hidden="true">
            <span>Throw power</span><i><b style={{transform:'scaleX('+power+')'}}/></i>
            <span>{Math.round(power*100)}%</span>
          </div> : rolling ? <span>Rolling {attempt.expression}…</span> : current ? <div className="roll-total" key={current.id}>
            <span>{current.expression}</span><strong>{current.total}</strong>
            {(current.values.length>1 || !!current.modifier) && <p>{current.values.join(' + ')}
              {current.modifier ? (current.modifier>0?' + ':' − ')+Math.abs(current.modifier) : ''}</p>}
          </div> : <div className="throw-ready">
            <span>{sides===100 ? 'Percentile dice · 00 + 0 = 100' : expression+' · Ready to roll'}</span>
            <span><MousePointer2 size={15} aria-hidden="true"/>Swipe or drag across the table to throw</span>
          </div>}
        </div>
        <span className="sr-only" id="throw-help">Drag on the table and release. A faster swipe throws harder. Use Roll for an automatic throw.</span>
      </div>
      {!!rolls.length && <div className="roll-history"><button disabled={rolling} onClick={()=>{setRolls([]); setAttempt(null);}} type="button"><RotateCcw size={15}/> Clear rolls</button>
        {rolls.slice(current ? 1 : 0).map(r=><p key={r.id}>{r.expression} <b>{r.total}</b></p>)}</div>}
    </div>
  </section>;
}
