"use client";
import {useEffect,useMemo,useState} from "react";
import {ArrowRight,Wallet} from "lucide-react";
import {ProductVisual} from "@/components/ProductVisual";
import styles from "./BudgetFinder.module.css";

type Item={slug:string;compareSlug:string|null;name:string;brand:string;category:string;categorySlug:string;price:number;image:string;specs:string[];badge:string};
const MIN=1000,MAX=20000,STEP=500,QUICK=[3000,5000,8000,12000];
const dh=(n:number)=>n.toLocaleString("fr-FR").replace(/ | /g," ")+" DH";

export default function BudgetFinder(){
 const [items,setItems]=useState<Item[]|null>(null),[failed,setFailed]=useState(false);
 const [budget,setBudget]=useState(6000),[category,setCategory]=useState("all");
 useEffect(()=>{
  let live=true;
  fetch("/api/budget-products").then(r=>r.ok?r.json():Promise.reject()).then(d=>{if(live)setItems(d.products)}).catch(()=>{if(live)setFailed(true)});
  return()=>{live=false};
 },[]);
 const categories=useMemo(()=>{
  const seen=new Map<string,string>();
  for(const p of items||[])if(!seen.has(p.categorySlug))seen.set(p.categorySlug,p.category);
  return [...seen.entries()];
 },[items]);
 const pool=useMemo(()=>(items||[]).filter(p=>category==="all"||p.categorySlug===category),[items,category]);
 const within=useMemo(()=>pool.filter(p=>p.price<=budget).sort((a,b)=>b.price-a.price),[pool,budget]);
 const stretch=useMemo(()=>pool.filter(p=>p.price>budget&&p.price<=budget*1.2).sort((a,b)=>a.price-b.price)[0],[pool,budget]);
 const cheapest=useMemo(()=>[...pool].sort((a,b)=>a.price-b.price)[0],[pool]);
 const shown=within.slice(0,3);
 const comparable=category!=="all"?within.filter(p=>p.compareSlug).slice(0,4):[];
 const setAmount=(raw:string)=>{const n=Number(raw.replace(/[^0-9]/g,""));setBudget(Math.min(100000,n))};

 return <section className={"exact-shell "+styles.wrap} id="budget" aria-labelledby="budget-title">
  <div className={styles.panel}>
   <div className={styles.ask}>
    <span className={styles.kicker}><Wallet size={16}/>Trouvez selon votre budget</span>
    <h2 id="budget-title">Combien voulez-vous dépenser ?</h2>
    <p>Indiquez votre budget, on vous montre ce que vous pouvez acheter.</p>
    <label className={styles.amount}>
     <span className={styles.sr}>Votre budget en dirhams</span>
     <input inputMode="numeric" value={budget?budget.toLocaleString("fr-FR").replace(/ | /g," "):""} onChange={e=>setAmount(e.target.value)} aria-describedby="budget-unit"/>
     <b id="budget-unit">DH</b>
    </label>
    <div className={styles.slider}>
     <input className={styles.range} type="range" min={MIN} max={MAX} step={STEP} value={Math.min(MAX,Math.max(MIN,budget))} onChange={e=>setBudget(Number(e.target.value))} aria-label="Ajuster le budget" style={{"--pct":((Math.min(MAX,Math.max(MIN,budget))-MIN)/(MAX-MIN)*100)+"%"} as React.CSSProperties}/>
     <div className={styles.scale} aria-hidden="true">{[1000,5000,10000,15000,20000].map(v=><span key={v} style={{left:"calc(13px + (100% - 26px) * "+((v-MIN)/(MAX-MIN))+")"}}>{v/1000}k</span>)}</div>
    </div>
    <div className={styles.quick}>{QUICK.map(v=><button type="button" key={v} data-on={budget===v} onClick={()=>setBudget(v)}>{dh(v)}</button>)}</div>
    {categories.length>1&&<div className={styles.cats} role="group" aria-label="Catégorie">
     <button type="button" data-on={category==="all"} onClick={()=>setCategory("all")}>Tout</button>
     {categories.map(([slug,title])=><button type="button" key={slug} data-on={category===slug} onClick={()=>setCategory(slug)}>{title}</button>)}
    </div>}
   </div>

   <div className={styles.results} aria-live="polite">
    {failed&&<p className={styles.note}>Les suggestions ne sont pas disponibles pour le moment. Parcourez les catégories ci-dessous.</p>}
    {!failed&&!items&&<div className={styles.skeleton} aria-hidden="true"><i/><i/><i/></div>}
    {items&&shown.length>0&&<>
     <p className={styles.count}><b>{within.length} produit{within.length>1?"s":""}</b> à moins de {dh(budget)}</p>
     <div className={styles.cards}>{shown.map((p,i)=>(
      <a key={p.slug} href={"/products/"+p.slug} className={styles.card} data-best={i===0}>
       {i===0&&<em>Le meilleur pour votre budget</em>}
       <span className={styles.photo}><ProductVisual src={p.image} alt={p.name}/></span>
       <span className={styles.info}>
        <small>{p.brand}</small><strong>{p.name}</strong>
        {p.specs.length>0&&<span className={styles.specs}>{p.specs.slice(0,2).join(" · ")}</span>}
        <span className={styles.priceRow}><b>{dh(p.price)}</b><i>{budget-p.price>0?"Il vous reste "+dh(budget-p.price):"Pile dans votre budget"}</i></span>
        <span className={styles.bar} role="img" aria-label={Math.round(p.price/budget*100)+" % du budget"}><u style={{width:Math.min(100,p.price/budget*100)+"%"}}/></span>
       </span>
      </a>
     ))}</div>
     {stretch&&<a className={styles.stretch} href={"/products/"+stretch.slug}>Pour {dh(stretch.price-budget)} de plus : <b>{stretch.name}</b> ({dh(stretch.price)}) <ArrowRight size={15}/></a>}
     {comparable.length>1&&<a className={styles.compare} href={"/compare?products="+comparable.map(p=>p.compareSlug).join(",")}>Comparer ces {comparable.length} produits <ArrowRight size={15}/></a>}
    </>}
    {items&&shown.length===0&&<div className={styles.empty}>
     <b>Rien à moins de {dh(budget)} pour l’instant.</b>
     {cheapest&&<p>Le moins cher commence à {dh(cheapest.price)}.</p>}
     {cheapest&&<button type="button" onClick={()=>setBudget(Math.min(100000,Math.ceil(cheapest.price/STEP)*STEP))}>Voir à partir de {dh(Math.ceil(cheapest.price/STEP)*STEP)}</button>}
    </div>}
   </div>
  </div>
 </section>;
}
