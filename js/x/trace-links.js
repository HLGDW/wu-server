// Public state is constructed from a finite list, never copied from the current address.
const names = new Set(['lyles','thompson','kerley','simbine','jacobs','tebogo','bednarek','seville']);
export const chapters = ['v3','paper','r1','market','open-r1','open'];
export function publicFrame({id,at,compare}) {
  if (id === 'deepseek') return {id, at:chapters.includes(at) ? at : 'v3', compare:[]};
  if (id !== 'paris') throw new TypeError('Unknown TRACE record');
  const distance = typeof at === 'string' && /^\d{1,3}(\.\d)?m$/.test(at) ? parseFloat(at) : NaN;
  const runners = [...new Set(Array.isArray(compare) ? compare : [])].filter(x => names.has(x)).slice(0,3);
  return {id,at:(distance <= 100 ? distance : 90)+'m',compare:runners.length >= 2 ? runners : ['lyles','thompson']};
}
export function traceRoute(input) {
  const {id, at, compare} = publicFrame(input);
  return '#/trace/'+id+'?at='+at+(compare.length ? '&compare='+compare.join(',') : '')+'&view=share';
}
export function traceKey(route) {
  const [id,query] = route.slice('#/trace/'.length).split('?');
  const frame = new URLSearchParams(query).get('at');
  if (id === 'paris') return 'trace-paris'+(['40m','90m','100m'].includes(frame) ? '-'+frame : '');
  if (id === 'deepseek') return 'trace-deepseek'+(frame === 'paper' ? '-paper' : '');
  return 'trace';
}
