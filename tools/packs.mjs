import {en as English} from '../src/en.js';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
export {English};
export const languages='en fr ar tr es de it pt nl pl ru uk hi bn id vi ja ko zh ur'.split(' ');
const slots=t=>(t.match(/\{\w+\}/g) || []).sort();
function compare(source,result,path){
 if(typeof source==='string'){
  assert.equal(typeof result,'string',path);
  assert(result.length||!source.length,path);
  assert(!/[⟦⟧\uFFFD]/.test(result),path);
  assert.deepEqual(slots(source),slots(result),path);
  assert.equal(source.split('\n').length,result.split('\n').length,path);
  return;
 }
 assert.equal(Array.isArray(result),Array.isArray(source),path);
 assert.deepEqual(Object.keys(source).sort(),Object.keys(result).sort(),path);
 for(const key of Object.keys(source))compare(source[key],result[key],path+'.'+key);
}
export async function loadPack(lang){
 assert(languages.includes(lang));
 if(lang==='en')return {lang,words:English,forms:{}};
 const pack=JSON.parse(await readFile(new URL('../locales/'+lang+'.json',import.meta.url)));
 assert.equal(pack.lang,lang);
 compare(English,pack.words,lang);
 // Proper names and shared terms such as German "Pause" are deliberate.
 const unchanged=new Set(['title','sample','missing','hallstatt','tokyo','berlin','creditMap','creditTiles','github','loadout','english','metres','seconds']);
 const {creditOSM,photoCredit}=pack.words;
 assert(creditOSM.includes('©')&&creditOSM.includes('OpenStreetMap'),lang+' missing map attribution');
 assert(!/\bcontributors\b/i.test(creditOSM),lang+' English map credit');
 assert.equal(photoCredit,'OpenFreeMap · OpenMapTiles · '+creditOSM,lang+' inconsistent saved picture credit');
 if(['de','fr'].includes(lang))unchanged.add('pause');
 if(['it','nl'].includes(lang))unchanged.add('privacy');
 for(const [key,text] of Object.entries(pack.words)){
   if(!unchanged.has(key))assert.notEqual(text,English[key],lang+' '+key+' still in English');
 }
 if(['uk','pl','ru'].includes(lang))assert(pack.forms?.recapOther?.few,lang+' missing few');
 for(const [key,forms] of Object.entries(pack.forms||{})){
   assert.equal(key,'recapOther');
   for(const [kind,text] of Object.entries(forms)){
     assert(new Intl.PluralRules(lang).resolvedOptions().pluralCategories.includes(kind));
     compare(English[key],text,lang+'.'+key+'.'+kind);
   }
 }
 return pack;
}
