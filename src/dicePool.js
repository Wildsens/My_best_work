import { diceFor } from './diceGeometry.js';

export const types = [4,6,8,10,12,20,100];
export const maxDice = 20;
export const initialPool = [{sides:20,count:1}];
export const mixedPool = [...initialPool,{sides:6,count:2}];
export const hue = {4:354,6:209,8:164,10:32,12:314,20:262,100:54};

export function countDice(pool) {
  return pool.reduce((total,g)=>total+g.count,0);
}

export function nextType(pool) {
  return [6,8,12,4,10,20,100].find(n=>!pool.some(g=>g.sides===n));
}

export function notation(pool,modifier=0) {
  return pool.map(g=>g.count+'d'+g.sides).join(' + ')+
    (modifier ? (modifier>0?' + ':' − ')+Math.abs(modifier) : '');
}

export function physicalDice(pool) {
  return pool.flatMap(({sides,count})=>diceFor(sides,Array(count).fill(sides)));
}

export function canChooseD20(pool) {
  return countDice(pool)<maxDice && pool.some(g=>g.sides===20 && g.count===1);
}

export function withD20Pair(pool,mode) {
  if (!mode || !canChooseD20(pool)) return pool;
  return pool.map(g=>g.sides===20 ? {...g,count:2} : g);
}

export function scoreRoll(roll,values) {
  let offset = 0;
  let total = roll.modifier;
  const groups = roll.pool.map(({sides,count})=>{
    const dice = values.slice(offset,offset+count);
    offset += count;
    if (sides===20 && count===2 && roll.mode) {
      const kept = roll.mode==='advantage' ? Math.max(...dice) : Math.min(...dice);
      total += kept;
      return {sides,values:dice,kept};
    }
    total += dice.reduce((sum,n)=>sum+n,0);
    return {sides,values:dice};
  });
  return {...roll,groups,total};
}
