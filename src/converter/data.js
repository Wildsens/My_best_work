import Papa from 'papaparse';
import { readOffice, writeOffice } from './office.js';

function jsonRows(text) {
  const data = JSON.parse(text);
  if (!Array.isArray(data)) throw new Error('For a table, use a JSON array of objects or rows.');
  if (data.every(Array.isArray)) return data;
  if (!data.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
    throw new Error('Use consistent rows in the JSON array.');
  }
  const keys = [...new Set(data.flatMap(Object.keys))];
  if (keys.length * data.length > 250000) throw new Error('Too many cells.');
  return [keys, ...data.map(row => keys.map(key => Object.hasOwn(row,key) ? row[key] : ''))];
}

export async function table(file, ext, format) {
  let rows;
  if (ext === 'xlsx') rows = await readOffice(file, ext);
  else if (ext === 'json') rows = jsonRows(await file.text());
  else {
    const text = (await file.text()).replace(/\r\n?/g, '\n');
    const result = Papa.parse(text, { delimiter: ext === 'tsv' ? '\t' : ',', skipEmptyLines: true });
    if (result.errors.length) throw new Error('Check the table for mismatched quotes.');
    rows = result.data;
  }
  if (!rows.length || !rows[0].length) throw new Error('No data found.');
  if (rows.reduce((n,r) => n + r.length, 0) > 250000) throw new Error('Use a table under 250,000 cells.');
  rows = rows.map(row => row.map(c => typeof c === 'object' && c !== null ? JSON.stringify(c) : c ?? ''));
  if (format === 'xlsx') return writeOffice(rows, format);
  if (format === 'json') {
    const [header,...values] = rows;
    const hasHeaders = header.every(Boolean) && new Set(header).size === header.length && values.every(r => r.length <= header.length);
    const data = hasHeaders ? values.map(row => Object.fromEntries(header.map((h,i) => [h,row[i] ?? '']))) : rows;
    return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  }
  const delimiter = format === 'tsv' ? '\t' : ',';
  const output = Papa.unparse(rows, { delimiter, escapeFormulae: true });
  return new Blob(['\uFEFF',output], { type: format === 'tsv' ? 'text/tab-separated-values' : 'text/csv' });
}
