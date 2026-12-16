import { createHash } from 'node:crypto';
export const sampleBrief = `Show the heading "Website design".
The link "Request a quote" should open #contact.
The page must have no horizontal overflow at 390px mobile width.
The "Email" field must reject an empty value.
Quote requests must arrive in the owner's inbox.`;

// Explicit, narrow baseline; NOT a language model. All proposals require review.
export function planBrief(brief) {
  if (typeof brief !== 'string' || !brief.trim() || brief.length > 6000) throw new Error('Enter a brief of 1–6000 characters.');
  const lines = brief.split('\n').map(s => s.trim()).filter(Boolean);
  if (lines.length > 5) throw new Error('Use at most five requirements, one per line.');
  return lines.map(source => {
    let type = 'unverified', value = '', expected = '';
    let m = source.match(/^Show the heading "([^"]+)"\.?$/i);
    if (m) { type = 'heading'; value = m[1]; }
    m = source.match(/^The link "([^"]+)" should open (#[\w-]+)\.?$/i);
    if (m) { type = 'anchor'; value = m[1]; expected = m[2]; }
    if (/^The page must have no horizontal overflow at 390px mobile width\.?$/i.test(source)) type = 'mobile';
    m = source.match(/^The "([^"]+)" field must reject an empty value\.?$/i);
    if (m) { type = 'required'; value = m[1]; }
    return {source, type, value, expected};
  });
}
export function validateChecks(checks) {
  if (!Array.isArray(checks) || !checks.length || checks.length > 5) throw new Error('Confirm one to five requirements.');
  return checks.map(c => {
    if (!c || !['heading','anchor','mobile','required','unverified'].includes(c.type)) throw new Error('Unknown check type.');
    for (const k of ['source','value','expected']) if (typeof c[k] !== 'string' || c[k].length > 1500) throw new Error('Invalid requirement text.');
    if (!c.source.trim()) throw new Error('Every check needs its original requirement.');
    if (['heading','anchor','required'].includes(c.type) && !c.value.trim()) throw new Error('Enter a heading, link label or field label.');
    if (c.type === 'anchor' && !/^#[\w-]+$/.test(c.expected)) throw new Error('This prototype checks same-page anchors such as #contact.');
    return {source:c.source,type:c.type,value:['heading','anchor','required'].includes(c.type)?c.value:'',expected:c.type==='anchor'?c.expected:''};
  });
}
export function scopeHash(checks) { return createHash('sha256').update(JSON.stringify(checks)).digest('hex'); }
export function compareReports(previous, current) {
  if((previous.version==='external'||current.version==='external')&&previous.target!==current.target)return {comparable:false,reason:'Website changed. Review this as a new baseline.',changes:[]};
  if (previous.scopeHash !== current.scopeHash) return {comparable:false, reason:'Requirements changed. Review this as a new baseline.',changes:[]};
  return {comparable:true, changes:current.results.map((r,i) => ({requirement:r.source, before:previous.results[i].status, after:r.status})).filter(r => r.before !== r.after)};
}
