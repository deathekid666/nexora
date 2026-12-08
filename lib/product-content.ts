// Product content shared by the shop and the admin: spec sections and photos per colour.
// Pure functions only (no database), so they are easy to test.
export type SpecRow={label:string;value:string};
export type SpecGroup={title:string;rows:SpecRow[]};
export const SPEC_LIMITS={groups:10,rows:16,title:40,label:40,value:120,flat:8};
export const DEFAULT_SPEC_TITLE="Caractéristiques";
export const COLOR_IMAGE_LIMITS={colors:30,images:8};

const text=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";

// Lenient cleaning used when saving: rows without a value are dropped, empty sections too.
export function cleanSpecGroups(value:unknown):SpecGroup[]{
 if(!Array.isArray(value))return [];
 const groups:SpecGroup[]=[];
 for(const raw of value){
  if(!raw||typeof raw!=="object")continue;
  const g=raw as Record<string,unknown>;
  const rows:SpecRow[]=[];
  if(Array.isArray(g.rows))for(const r of g.rows){
   if(!r||typeof r!=="object")continue;
   const row=r as Record<string,unknown>,value=text(row.value,SPEC_LIMITS.value);
   if(!value)continue;
   rows.push({label:text(row.label,SPEC_LIMITS.label),value});
   if(rows.length>=SPEC_LIMITS.rows)break;
  }
  if(!rows.length)continue;
  groups.push({title:text(g.title,SPEC_LIMITS.title)||DEFAULT_SPEC_TITLE,rows});
  if(groups.length>=SPEC_LIMITS.groups)break;
 }
 return groups;
}

// "Label : value" lines, as shown on cards and older products.
export function flattenSpecGroups(groups:SpecGroup[],max=SPEC_LIMITS.flat):string[]{
 return groups.flatMap(g=>g.rows.map(r=>(r.label?r.label+" : "+r.value:r.value).slice(0,100))).slice(0,max);
}
export function groupsFromFlat(lines:unknown):SpecGroup[]{
 if(!Array.isArray(lines))return [];
 const rows=lines.filter((l):l is string=>typeof l==="string").map(l=>l.trim()).filter(Boolean).map(line=>{const at=line.indexOf(" : ");return at>0?{label:line.slice(0,at),value:line.slice(at+3)}:{label:"",value:line}});
 return cleanSpecGroups(rows.length?[{title:DEFAULT_SPEC_TITLE,rows}]:[]);
}
export function sameSpecGroups(a:SpecGroup[],b:SpecGroup[]){return JSON.stringify(cleanSpecGroups(a))===JSON.stringify(cleanSpecGroups(b))}

export const colorKey=(color:string)=>color.trim().toLowerCase();

// Photos per colour: { "Bleu": ["https://…"] }. Only colours that exist on the product are kept; only https links.
export function cleanColorImages(value:unknown,colors?:string[]):Record<string,string[]>{
 if(!value||typeof value!=="object"||Array.isArray(value))return {};
 const allowed=colors?new Map(colors.map(c=>[colorKey(c),c.trim()])):null;
 const out:Record<string,string[]>={};
 for(const [rawKey,rawList] of Object.entries(value as Record<string,unknown>)){
  const key=text(rawKey,60);if(!key||!Array.isArray(rawList))continue;
  const name=allowed?allowed.get(colorKey(key)):key;
  if(!name||out[name])continue;
  const urls=rawList.map(u=>text(u,2000)).filter(u=>/^https:\/\//i.test(u)).slice(0,COLOR_IMAGE_LIMITS.images);
  if(urls.length)out[name]=urls;
  if(Object.keys(out).length>=COLOR_IMAGE_LIMITS.colors)break;
 }
 return out;
}
export function imagesForColor(colorImages:Record<string,string[]>|undefined,color:string,fallback:string[]):string[]{
 if(!colorImages)return fallback;
 const key=colorKey(color),hit=Object.entries(colorImages).find(([name])=>colorKey(name)===key);
 return hit&&hit[1].length?hit[1]:fallback;
}
export function allColorImageUrls(colorImages:unknown):string[]{
 if(!colorImages||typeof colorImages!=="object"||Array.isArray(colorImages))return [];
 return Object.values(colorImages as Record<string,unknown>).flatMap(list=>Array.isArray(list)?list.filter((u):u is string=>typeof u==="string"):[]);
}
