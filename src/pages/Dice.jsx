import { t } from '../i18n';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Dices, Maximize, Minimize, Minus, MousePointer2, Plus, RotateCcw,
  SlidersHorizontal, Volume2, VolumeX, X } from 'lucide-react';
import DiceScene from './DiceScene';
import { useTableScreen } from './useTableScreen';
import { diceAudio } from '../diceAudio';
import { canChooseD20, countDice, hue, initialPool, maxDice, mixedPool, nextType, notation, scoreRoll, types, withD20Pair } from '../dicePool';
import { canMove } from '../motion';
import './Dice.css';

function Dot({sides}) {
  return <i className="die-dot" style={{'--die-hue':hue[sides]}} aria-hidden="true"/>;
}

function Stepper({name,value,min,max,change}) {
  return <div className="pool-step">
    <button type="button" aria-label={t("Decrease") + ' '+name} disabled={value<=min} onClick={()=>change(value-1)}><Minus size={15}/></button>
    <b>{value}</b>
    <button type="button" aria-label={t("Increase") + ' '+name} disabled={value>=max} onClick={()=>change(value+1)}><Plus size={15}/></button>
  </div>;
}

function describe({pool,modifier,mode}) {
  return notation(pool,modifier)+(mode ? ' · '+t(mode) : '');
}

function Breakdown({roll}) {
  return <div className="roll-total">
    <span>{describe(roll)}</span><strong>{roll.total}</strong>
    {(roll.groups.length>1 || roll.groups[0].values.length>1 || !!roll.modifier) &&
      <div className="roll-groups">
        {roll.groups.map(({sides,values,kept})=><span key={sides}>
          <Dot sides={sides}/><b>d{sides}</b>
          {kept != null ? values.join(' / ')+' ' + t("→ kept") + ' '+kept : values.join(' + ')}
        </span>)}
        {!!roll.modifier && <span>{t("Modifier")} {roll.modifier>0?'+':''}{roll.modifier}</span>}
      </div>}
  </div>;
}

export default function Dice() {
  const [pool,setPool] = useState(initialPool);
  const [modifier,setModifier] = useState(0);
  const [mode,setMode] = useState('');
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
  const {table,expanded,toggle,editing,setEditing} = useTableScreen();
  const stage = useRef(null);
  const dice = useMemo(()=>withD20Pair(pool,mode),[pool,mode]);
  const expression = describe({pool:dice,modifier,mode});
  const count = countDice(dice);
  const next = nextType(pool);

  function changePool(updated,bonus=modifier,choice=mode) {
    if (rolling || !updated.length || countDice(updated)>maxDice) return;
    setAttempt(null);
    setPool(updated);
    setModifier(bonus);
    setMode(canChooseD20(updated) ? choice : '');
  }
  function editGroup(index,patch) {
    changePool(pool.map((group,i)=>i===index ? {...group,...patch} : group));
  }
  function roll(manual=false) {
    if (rolling) return;
    setEditing(false);
    if (sound && !audio.enable()) setUnavailable(true);
    setPower(null);
    setAttempt({id:(rolls[0]?.id||0)+1, pool:dice, mode, modifier, manual});
    if (!manual && !expanded) stage.current.scrollIntoView({block:'nearest', behavior:canMove() ? 'smooth' : 'instant'});
  }
  const landed = useCallback((roll,values)=>{
    setRolls(prev=>prev[0]?.id===roll.id ? prev : [scoreRoll(roll,values),...prev].slice(0,6));
  },[]);
  function toggleSound() {
    if (sound) audio.mute();
    else if (!audio.enable()) { setUnavailable(true); return; }
    setSound(!sound);
    try { localStorage.setItem('wildsen-dice-muted',sound ? 'yes' : 'no'); } catch { /* session only */ }
  }
  const screenLabel = expanded ? t('Exit full screen') : t('Full screen');
  return <section ref={table} className={'dice'+(expanded?' table-full':'')} aria-labelledby="dice-title"
    data-aiming={power!==null} role={expanded?'dialog':undefined} aria-modal={expanded || undefined}>
    <div className="dice-controls">
      <header className="dice-header">
        <h2 id="dice-title">{t("Roll the")} <em>{t("dice")}</em></h2>
        <button className="screen-toggle" type="button" onClick={toggle} aria-label={screenLabel} title={screenLabel}>
          {expanded ? <Minimize size={19}/> : <Maximize size={18}/>}<span>{screenLabel}</span>
        </button>
      </header>
      {expanded && <button type="button" className="pool-toggle" disabled={rolling}
        onClick={()=>setEditing(!editing)} aria-label={t("Edit dice")} aria-controls="pool-panel" aria-expanded={editing}>
        <SlidersHorizontal size={18}/><span>{t("Edit dice")}</span>
      </button>}
      <fieldset id="pool-panel" className={'pool-panel'+(editing?' is-open':'')} disabled={rolling}>
        <legend className="sr-only">{t("Choose dice for this roll")}</legend>
        <div className="pool-config">
          <span>{count} / {maxDice} {t("dice count")}</span>
          <button type="button" onClick={()=>changePool(mixedPool,0,'')} aria-label={t("Use 1d20 + 2d6 preset")}>
            <Dices size={16}/>1d20 + 2d6
          </button>
          <button type="button" onClick={()=>changePool(initialPool,0,'')} aria-label={t("Reset dice")} title={t("Reset dice")}><RotateCcw size={16}/></button>
        </div>
        {pool.map(({sides,count:n},i)=><div className="pool-row" key={i}>
          <label className="die-select">
            <Dot sides={sides}/>
            <select aria-label={t("Die type") + ' '+(i+1)} value={sides} onChange={e=>editGroup(i,{sides:Number(e.target.value)})}>
              {types.map(t=><option key={t} value={t} disabled={t!==sides && pool.some(g=>g.sides===t)}>d{t}</option>)}
            </select>
            <ChevronDown size={16}/>
          </label>
          <Stepper name={'d'+sides} min={1} max={maxDice-count+n} value={n} change={value=>editGroup(i,{count:value})}/>
          <button className="pool-remove" type="button" aria-label={t("Remove d")+sides} disabled={pool.length===1}
            onClick={()=>changePool(pool.filter(g=>g.sides!==sides))}><X size={17}/></button>
        </div>)}
        {canChooseD20(pool) && <div className="d20-choice" role="group" aria-label={t("d20 roll mode")}>
          {[['','Normal'],['advantage','Advantage'],['disadvantage','Disadvantage']].map(([value,label])=>
            <button type="button" key={value} aria-pressed={mode===value}
              onClick={()=>changePool(pool,modifier,value)}>{t(label)}</button>)}
        </div>}
        <div className="pool-row pool-extras">
          <button type="button" disabled={!next || count>=maxDice} className="add-die"
            onClick={()=>changePool([...pool,{sides:next,count:1}])}><Plus size={16}/>{t("Add die")}</button>
          <span>{t("Modifier")}</span>
          <Stepper name={t("Modifier")} value={modifier} min={-20} max={20} change={value=>changePool(pool,value)}/>
        </div>
        {expanded && <button type="button" className="pool-done" onClick={()=>setEditing(false)}>{t("Done")}</button>}
      </fieldset>
      <div className="throw-actions">
        <button type="button" className="dice-go" disabled={rolling} aria-describedby="throw-help" onClick={()=>roll()}>
          <Dices size={21}/><span>{rolling ? t("Rolling…") : t("Roll") + ' '+expression}</span>
        </button>
        <button type="button" className="throw-sound" disabled={unavailable} onClick={toggleSound}
          aria-label={t("Dice sound")} aria-pressed={sound && !unavailable}
          title={unavailable ? t("Sound unavailable") : sound ? t("Mute dice") : t("Enable dice sound")}>
          {sound && !unavailable ? <Volume2 size={18}/> : <VolumeX size={18}/>}
          <span>{unavailable ? t("No audio") : sound ? t("Sound on") : t("Sound off")}</span>
        </button>
      </div>
    </div>
    <div className="dice-results">
      <div className="dice-stage" ref={stage} data-rolling={rolling} data-aiming={power!==null}>
        <DiceScene roll={attempt} pool={dice} onLand={landed} onImpact={audio.hit}
          onPower={setPower} onThrow={()=>roll(true)}/>
        <div role="status" aria-atomic="true">
          {power!==null ? <div className="throw-meter" aria-hidden="true">
            <span>{t("Throw power")}</span><i><b style={{transform:'scaleX('+power+')'}}/></i>
            <span>{Math.round(power*100)}%</span>
          </div> : rolling ? <span>{t("Rolling")} {describe(attempt)}…</span> : current ? <Breakdown roll={current} key={current.id}/> :
          <div className="throw-ready">
            <span>{expression}{pool.some(g=>g.sides===100) ? ' · 00 + 0 = 100' : ' ' + t("· Ready to roll")}</span>
            <span><MousePointer2 size={15} aria-hidden="true"/>{t("Swipe or drag across the table to throw")}</span>
          </div>}
        </div>
        <span className="sr-only" id="throw-help">{t("Drag on the table and release. A faster swipe throws harder. Use Roll for an automatic throw.")}</span>
      </div>
      {!!rolls.length && <div className="roll-history"><button disabled={rolling} onClick={()=>{setRolls([]); setAttempt(null);}} type="button"><RotateCcw size={15}/> {t("Clear rolls")}</button>
        {rolls.slice(current ? 1 : 0).map(r=><p key={r.id}>{describe(r)} <b>{r.total}</b></p>)}</div>}
    </div>
  </section>;
}
