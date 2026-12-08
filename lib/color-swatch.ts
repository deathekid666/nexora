// Colour name (French or English) → swatch colour for the product page. Unknown names return null and show as a text chip.
const BASE:[RegExp,string][]=[
 [/noir|black|onyx|obsidian|minuit|midnight/,"#1c1d21"],
 [/blanc|white|ivoire|ivory|perle|pearl/,"#f3f3f0"],
 [/argent|silver/,"#cfd3d9"],
 [/gris|gray|grey|graphite|titane|titanium|anthracite|cosmic/,"#868b94"],
 [/bleu|blue|marine|navy|azur/,"#2f63d6"],
 [/vert|green|menthe|mint|olive|sauge|sage/,"#3e8a5f"],
 [/rouge|red|bordeaux|corail|coral/,"#cb3a35"],
 [/rose|pink/,"#f1a6bd"],
 [/violet|purple|lavande|lavender|lilas|mauve/,"#7e5fd1"],
 [/orange/,"#f27a1f"],
 [/jaune|yellow|citron|lemon/,"#f4cf3a"],
 [/doré|dore|gold|champagne|beige|sable|sand|crème|creme|cream/,"#d9c08f"],
 [/marron|brown|bronze|cuivre|copper/,"#8a5a3a"],
 [/turquoise|cyan|teal/,"#2bb3b1"],
];
function shade(hex:string,amount:number){
 const n=parseInt(hex.slice(1),16),f=(c:number)=>Math.max(0,Math.min(255,Math.round(amount<0?c*(1+amount):c+(255-c)*amount)));
 const r=f(n>>16),g=f((n>>8)&255),b=f(n&255);
 return "#"+[r,g,b].map(x=>x.toString(16).padStart(2,"0")).join("");
}
export function colorSwatch(name:string):string|null{
 const lower=name.toLowerCase();
 let best:{index:number;hex:string}|null=null;
 for(const [re,hex] of BASE){const m=re.exec(lower);if(m&&(!best||m.index<best.index))best={index:m.index,hex}}
 if(!best)return null;
 if(/profond|fonc|dark|deep|nuit/.test(lower))return shade(best.hex,-0.35);
 if(/clair|light|ciel|sky|pastel/.test(lower))return shade(best.hex,0.45);
 return best.hex;
}
