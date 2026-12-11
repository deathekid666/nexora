"use client";
import {useEffect,useMemo,useState} from "react";
import {ArrowRight,Check} from "lucide-react";
import {ProductVisual} from "@/components/ProductVisual";
import styles from "./BudgetFinder.module.css";

type Item={slug:string;compareSlug:string|null;name:string;brand:string;category:string;categorySlug:string;price:number;image:string;specs:string[];badge:string};
type Tier={id:string;label:string;hint:string;min:number;max:number};
const TIERS:Tier[]=[
 {id:"t1",label:"Moins de 3 000 DH",hint:"Les petits prix",min:0,max:3000},
 {id:"t2",label:"3 000 – 5 000 DH",hint:"Le bon rapport qualité-prix",min:3000,max:5000},
 {id:"t3",label:"5 000 – 8 000 DH",hint:"Milieu de gamme",min:5000,max:8000},
 {id:"t4",label:"8 000 – 12 000 DH",hint:"Haut de gamme",min:8000,max:12000},
 {id:"t5",label:"12 000 DH et plus",hint:"Premium",min:12000,max:Infinity},
];
const dh=(n:number)=>n.toLocaleString("fr-FR").replace(/ | /g," ")+" DH";

export default function BudgetFinder(){
 const [items,setItems]=useState<Item[]|null>(null),[failed,setFailed]=useState(false);
 const [tierId,setTierId]=useState("t2"),[custom,setCustom]=useState(""),[category,setCategory]=useState("all"),[all,setAll]=useState(false);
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
 const customAmount=Number(custom.replace(/[^0-9]/g,""))||0;
 const range=tierId==="custom"?{min:0,max:customAmount||0}:TIERS.find(t=>t.id===tierId)!;
 const pool=useMemo(()=>(items||[]).filter(p=>category==="all"||p.categorySlug===category),[items,category]);
 const matches=useMemo(()=>pool.filter(p=>p.price>=range.min&&(range.max===Infinity||p.price<=range.max)&&(tierId!=="custom"||customAmount>0)).sort((a,b)=>b.price-a.price),[pool,range.min,range.max,tierId,customAmount]);
 const counts=useMemo(()=>Object.fromEntries(TIERS.map(t=>[t.id,pool.filter(p=>p.price>=t.min&&(t.max===Infinity||p.price<=t.max)).length])),[pool]);
 const shown=all?matches:matches.slice(0,4);
 const comparable=category!=="all"?matches.filter(p=>p.compareSlug).slice(0,4):[];
 const pick=(id:string)=>{setTierId(id);setAll(false)};

 return <section className={"exact-shell "+styles.wrap} id="budget" aria-labelledby="budget-title">
  <div className={styles.head}>
   <div><h2 id="budget-title">Quel est votre budget ?</h2><p>Choisissez une fourchette de prix : on vous montre ce qui est disponible.</p></div>
   {categories.length>1&&<div className={styles.cats} role="group" aria-label="Catégorie">
    <button type="button" aria-pressed={category==="all"} onClick={()=>{setCategory("all");setAll(false)}}>Tout</button>
    {categories.map(([slug,title])=><button type="button" key={slug} aria-pressed={category===slug} onClick={()=>{setCategory(slug);setAll(false)}}>{title}</button>)}
   </div>}
  </div>

  <div className={styles.tiers} role="radiogroup" aria-label="Fourchette de prix">
   {TIERS.map(t=><button type="button" role="radio" aria-checked={tierId===t.id} key={t.id} className={styles.tier} onClick={()=>pick(t.id)}>
    <b>{t.label}</b><span>{t.hint}</span>
    {items&&<small>{counts[t.id]} produit{counts[t.id]>1?"s":""}</small>}
    {tierId===t.id&&<i aria-hidden="true"><Check size={14}/></i>}
   </button>)}
   <div className={styles.tier+" "+styles.custom} data-on={tierId==="custom"} onClick={()=>pick("custom")}>
    <b>Autre budget</b>
    <label><span className={styles.sr}>Votre budget maximum en dirhams</span>
     <input inputMode="numeric" placeholder="Ex. 4 500" value={custom} onFocus={()=>pick("custom")} onChange={e=>{setCustom(e.target.value.replace(/[^0-9 ]/g,""));pick("custom")}}/>
     <em>DH max</em></label>
   </div>
  </div>

  <div className={styles.results} aria-live="polite">
   {failed&&<p className={styles.note}>Les suggestions ne sont pas disponibles pour le moment. Parcourez les catégories ci-dessous.</p>}
   {!failed&&!items&&<div className={styles.skeleton} aria-hidden="true"><i/><i/><i/><i/></div>}
   {items&&shown.length>0&&<>
    <div className={styles.grid}>{shown.map(p=>(
     <a key={p.slug} href={"/products/"+p.slug} className={styles.card}>
      <span className={styles.photo}><ProductVisual src={p.image} alt={p.name}/>{p.badge&&<em>{p.badge}</em>}</span>
      <small>{p.brand}</small>
      <strong>{p.name}</strong>
      {p.specs.length>0&&<span className={styles.specs}>{p.specs.slice(0,2).join(" · ")}</span>}
      <b>{dh(p.price)}</b>
     </a>
    ))}</div>
    <div className={styles.foot}>
     {matches.length>4&&<button type="button" onClick={()=>setAll(v=>!v)}>{all?"Voir moins":"Voir les "+matches.length+" produits"}</button>}
     {comparable.length>1&&<a href={"/compare?products="+comparable.map(p=>p.compareSlug).join(",")}>Comparer ces {comparable.length} produits <ArrowRight size={15}/></a>}
    </div>
   </>}
   {items&&shown.length===0&&<p className={styles.empty}>{tierId==="custom"&&!customAmount?"Saisissez un montant pour voir les produits.":"Aucun produit dans cette fourchette"+(category!=="all"?" pour cette catégorie":"")+". Essayez une autre fourchette."}</p>}
  </div>
 </section>;
}
