// Archive filtering is intentionally a presentation rule only. Keep all legacy
// records intact for v1–v4 backup validation, export, and rollback to V2.
import { isGood } from './catalog.js';
const retired = /^#\/(?:lab(?:\/(?!intelligence(?:[/?]|$))|[?]|$)|studio(?:\/(?!(?:posters|collection)(?:[/?]|$))|[?]|$)|(?:labs|ai-assistant|real-test|ai\/(?:real-test|bench)|lab\/intelligence\/(?:workflows|benchmark)|field-notes|workflows|press)(?:[/?]|$))/;
const retiredTerms = /计时链路|电子计时器|示波与信号|示波器|数字逻辑|信号电路|电子工程|工程题库|工程实验|创作台|海报模板|模板创作/;
export const liveKind = kind => !['工作流','AI 实测','模板'].includes(kind);
export const liveQuery = text => !retiredTerms.test(text);
export const displayRecord = row => row.title?.includes('百米实验室')
  ? {...row,title:row.title.replaceAll('百米实验室','百米模拟')} : row;
export function liveRecord(row) {
  const item = row.href?.match(/^#\/(?:store|studio\/collection|collection)\/([a-z0-9-]+)(?:[?]|$)/);
  return !/^#\/(?:journal\/)?features\/verilog-carry(?:[?]|$)/.test(row.href) && (!item || isGood(item[1])) &&
    liveKind(row.kind) && !retired.test(row.href) && liveQuery(row.title);
}
