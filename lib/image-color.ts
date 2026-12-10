import {colorSwatch} from "@/lib/color-swatch";

export type RGB=[number,number,number];
const cache=new Map<string,Promise<RGB|null>>();

// Main colour of a product photo: ignores the near-white background and transparent pixels,
// then takes the most common colour family (so a black camera ring does not outweigh an orange back).
export function dominantColor(url:string):Promise<RGB|null>{
 const hit=cache.get(url);if(hit)return hit;
 const job=new Promise<RGB|null>(resolve=>{
  const img=new Image();img.crossOrigin="anonymous";
  img.onload=()=>{
   try{
    const size=64,canvas=document.createElement("canvas");canvas.width=size;canvas.height=size;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)return resolve(null);
    const scale=Math.min(size/img.width,size/img.height),w=Math.max(1,Math.round(img.width*scale)),h=Math.max(1,Math.round(img.height*scale));
    ctx.clearRect(0,0,size,size);ctx.drawImage(img,(size-w)/2,(size-h)/2,w,h);
    const data=ctx.getImageData(0,0,size,size).data,bins=new Map<number,{n:number;r:number;g:number;b:number}>();
    for(let i=0;i<data.length;i+=4){
     const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
     if(a<200||(r>228&&g>228&&b>228))continue;
     const key=((r>>5)<<6)|((g>>5)<<3)|(b>>5),bin=bins.get(key)||{n:0,r:0,g:0,b:0};
     bin.n++;bin.r+=r;bin.g+=g;bin.b+=b;bins.set(key,bin);
    }
    let best:{n:number;r:number;g:number;b:number}|null=null;
    for(const bin of bins.values())if(!best||bin.n>best.n)best=bin;
    resolve(best&&best.n>20?[Math.round(best.r/best.n),Math.round(best.g/best.n),Math.round(best.b/best.n)]:null);
   }catch{resolve(null)}
  };
  img.onerror=()=>resolve(null);
  img.src=url;
 });
 cache.set(url,job);return job;
}

function lab([r,g,b]:RGB):RGB{
 const lin=(c:number)=>{c/=255;return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)};
 const R=lin(r),G=lin(g),B=lin(b);
 const x=(0.4124*R+0.3576*G+0.1805*B)/0.95047,y=0.2126*R+0.7152*G+0.0722*B,z=(0.0193*R+0.1192*G+0.9505*B)/1.08883;
 const f=(t:number)=>t>0.008856?Math.cbrt(t):7.787*t+16/116;
 return [116*f(y)-16,500*(f(x)-f(y)),200*(f(y)-f(z))];
}
const hexRgb=(hex:string):RGB=>{const n=parseInt(hex.slice(1),16);return [n>>16,(n>>8)&255,n&255]};

// Perceptual distance (about 0-100) between a photo's main colour and a colour name; null when the name has no known swatch.
export function colorDistance(tone:RGB,colorName:string):number|null{
 const hex=colorSwatch(colorName);if(!hex)return null;
 const a=lab(tone),b=lab(hexRgb(hex));
 return Math.hypot(a[0]-b[0],(a[1]-b[1])*1.4,(a[2]-b[2])*1.4);
}
export const MATCH_LIMIT=42;

// The colour (among the product's colours) that best matches this photo, or null when none is close enough.
export function bestColorFor(tone:RGB|null|undefined,colors:string[]):string|null{
 if(!tone)return null;
 let best:string|null=null,bestD=Infinity;
 for(const c of colors){const d=colorDistance(tone,c);if(d!==null&&d<bestD){bestD=d;best=c}}
 return best&&bestD<=MATCH_LIMIT?best:null;
}
