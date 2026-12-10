"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import StoreHeader from "@/components/StoreHeader";
import SiteMotion from "@/components/SiteMotion";
import { ProductVisual } from "@/components/ProductVisual";
import { storeProducts, type StoreProduct } from "@/lib/store-products";

function normalizeSection(title:string){
  const t=title.toLowerCase();
  if(t.includes("écran")) return "Écran";
  if(t.includes("performance")||t.includes("mémoire")) return "Performances & mémoire";
  if(t.includes("photo")||t.includes("caméra")||t.includes("appareil")) return "Appareil photo";
  if(t.includes("batterie")||t.includes("dimension")||t.includes("design")||t.includes("résistance")) return "Batterie, design & dimensions";
  if(t.includes("connect")) return "Connectivité";
  if(t.includes("stockage")) return "Stockage";
  if(t.includes("expérience")) return "Expérience";
  return title;
}

function ratingText(p:StoreProduct){
  if(!/^\d/.test(p.rating)) return p.rating||"—";
  return p.rating+"/5"+(p.reviewCount?" · "+p.reviewCount:"");
}

function productRows(product:StoreProduct){
  const map=new Map<string,Map<string,string>>();
  for(const group of product.specs){
    const section=normalizeSection(group.title);
    if(!map.has(section)) map.set(section,new Map());
    const rows=map.get(section)!;
    for(const row of group.rows) rows.set(row.label,row.value);
  }
  return map;
}

function productsForCategory(all:Record<string,StoreProduct>,category:string,exclude?:string){
  return Object.values(all)
    .filter(p=>p.category===category && p.slug!==exclude)
    .sort((a,b)=>a.brand.localeCompare(b.brand)||a.name.localeCompare(b.name));
}

const MAX_COMPARE=4;

export default function ComparePageClient({initialSlugs,extraProducts=[]}:{initialSlugs:string[];extraProducts?:StoreProduct[]}){
  const router=useRouter();
  const allProducts=useMemo<Record<string,StoreProduct>>(()=>({...Object.fromEntries(extraProducts.map(p=>[p.slug,p])),...storeProducts}),[extraProducts]);
  const initialProducts=initialSlugs.map(s=>allProducts[s]).filter(Boolean);
  const initialCategory=initialProducts[0]?.category || "Smartphones";

  const [slugs,setSlugs]=useState<string[]>(()=>{
    const list=initialProducts.filter(p=>p.category===initialCategory).map(p=>p.slug);
    const unique=[...new Set(list)].slice(0,MAX_COMPARE);
    return unique.length?unique:[productsForCategory(allProducts,initialCategory)[0]?.slug].filter(Boolean) as string[];
  });
  const [differencesOnly,setDifferencesOnly]=useState(false);

  const products=slugs.map(s=>allProducts[s]).filter(Boolean);
  const category=products[0]?.category || initialCategory;
  const sameCategoryProducts=useMemo(()=>productsForCategory(allProducts,category),[allProducts,category]);

  useEffect(()=>{
    const query=slugs.length?"?products="+slugs.join(","):"";
    router.replace("/compare"+query,{scroll:false});
  },[slugs,router]);

  const rowsByProduct=useMemo(()=>products.map(productRows),[slugs,allProducts]);

  const sections=useMemo(()=>{
    const set=new Set<string>();
    for(const rows of rowsByProduct) for(const key of rows.keys()) set.add(key);
    return [...set];
  },[rowsByProduct]);

  // Replacing the first product with one from another category starts a new comparison.
  const setAt=(index:number,slug:string)=>{
    const next=allProducts[slug];
    if(!next) return;
    setSlugs(current=>{
      if(index===0&&current[0]&&allProducts[current[0]]?.category!==next.category) return [slug];
      if(current.includes(slug)&&current[index]!==slug) return current;
      const copy=[...current];
      copy[index]=slug;
      return copy;
    });
  };
  const removeAt=(index:number)=>setSlugs(current=>current.filter((_,i)=>i!==index));

  const slots=Math.min(MAX_COMPARE,Math.max(2,slugs.length+(slugs.length<MAX_COMPARE?1:0)));
  const ready=products.length>=2;
  const n=products.length;
  const allSame=(values:string[])=>values.every(v=>v===values[0]);

  const summaryRows:[string,string[]][]=[
    ["Prix",products.map(p=>p.price)],
    ["Note",products.map(ratingText)],
    ["Disponibilité",products.map(p=>p.availability)],
    ["Garantie",products.map(p=>p.warranty)],
  ];

  return (
    <main className="exact-page compare-page">
      <SiteMotion/>
      <StoreHeader/>

      <section className="compare-head exact-shell">
        <div>
          <span>COMPARAISON TECHNIQUE</span>
          <h1>Comparer {category.toLowerCase()}</h1>
          <p>Choisissez de 2 à {MAX_COMPARE} produits de la même catégorie et comparez leurs caractéristiques ligne par ligne.</p>
          <small className="compare-selection-status" aria-live="polite">{n} produit{n>1?"s":""} sélectionné{n>1?"s":""}{n<2?" · ajoutez-en un second":n<MAX_COMPARE?" · vous pouvez en ajouter jusqu’à "+MAX_COMPARE:" · maximum atteint"}</small>
        </div>
        {ready&&(
          <label className="compare-diff-toggle">
            <input type="checkbox" checked={differencesOnly} onChange={e=>setDifferencesOnly(e.target.checked)}/>
            <span><Check size={13}/>Différences uniquement</span>
          </label>
        )}
      </section>

      <section className="compare-gsm-picker compare-multi-picker exact-shell" style={{"--slots":slots} as React.CSSProperties}>
        {Array.from({length:slots},(_,i)=>{
          const product=products[i];
          return <CompareProductPicker
            key={product?.slug||"empty-"+i}
            product={product}
            options={sameCategoryProducts.filter(p=>!slugs.includes(p.slug)||p.slug===product?.slug)}
            onChange={slug=>setAt(i,slug)}
            onClear={product&&slugs.length>(i<2?1:0)?()=>removeAt(i):undefined}
            title={"Produit "+(i+1)}
            prompt={i===0?"Choisir le premier produit":"Ajouter un produit"}
            lockedCategory={category}
            empty={!product}
          />;
        })}
      </section>

      {!ready&&(
        <section className="compare-awaiting exact-shell">
          <div>
            <Plus size={24}/>
            <h2>Ajoutez un deuxième produit</h2>
            <p>Seuls les produits de la catégorie <b>{category}</b> sont proposés, pour garder une comparaison cohérente.</p>
          </div>
        </section>
      )}

      {ready&&(
        <section className={"compare-table-wrap exact-shell "+(n>2?"compare-many":"")} style={{"--n":n} as React.CSSProperties}>
          <div className="compare-scroll">
          <div className="compare-sticky-products">
            <div className="compare-label-cell">Spécifications</div>
            {products.map(p=>(
              <a href={"/products/"+p.slug} key={p.slug}>
                <ProductVisual src={p.gallery[0]} alt={p.name}/>
                <span>{p.brand}</span>
                <b>{p.name}</b>
                <strong>{p.price}</strong>
              </a>
            ))}
          </div>

          <div className="compare-table">
            <div className="compare-section compare-summary-section">
              <h2>Général</h2>
              {summaryRows.filter(([,values])=>!differencesOnly||!allSame(values)).map(([label,values])=>(
                <div className={"compare-row "+(allSame(values)?"same":"different")} key={label}>
                  <span>{label}</span>{values.map((v,i)=><strong key={i}>{v}</strong>)}
                </div>
              ))}
            </div>

            {sections.map(section=>{
              const maps=rowsByProduct.map(rows=>rows.get(section)||new Map<string,string>());
              const labels=[...new Set(maps.flatMap(m=>[...m.keys()]))];
              const visibleLabels=differencesOnly
                ? labels.filter(label=>!allSame(maps.map(m=>m.get(label)||"—")))
                : labels;
              if(!visibleLabels.length) return null;

              return (
                <div className="compare-section" key={section}>
                  <h2>{section}</h2>
                  {visibleLabels.map(label=>{
                    const values=maps.map(m=>m.get(label)||"—");
                    return (
                      <div className={"compare-row "+(allSame(values)?"same":"different")} key={label}>
                        <span>{label}</span>
                        {values.map((v,i)=><strong key={i}>{v}</strong>)}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          </div>
        </section>
      )}
    </main>
  );
}

function CompareProductPicker({
  product,
  options,
  onChange,
  onClear,
  title,
  prompt,
  lockedCategory,
  empty=false,
}:{
  product?:StoreProduct;
  options:StoreProduct[];
  onChange:(slug:string)=>void;
  onClear?:()=>void;
  title:string;
  prompt:string;
  lockedCategory:string;
  empty?:boolean;
}){
  const [query,setQuery]=useState("");
  const [open,setOpen]=useState(empty);

  useEffect(()=>{
    if(empty) setOpen(true);
  },[empty]);

  const filtered=useMemo(()=>{
    const q=query.trim().toLowerCase();
    if(!q) return options;
    return options.filter(p=>
      p.name.toLowerCase().includes(q)||
      p.brand.toLowerCase().includes(q)
    );
  },[options,query]);

  const pick=(slug:string)=>{
    onChange(slug);
    setQuery("");
    setOpen(false);
  };

  return (
    <article className={"compare-gsm-card "+(empty?"is-empty":"")}>
      <div className="compare-gsm-card-head">
        <div><small>{title}</small><span>{lockedCategory}</span></div>
        {onClear&&<button onClick={onClear} aria-label="Retirer le produit"><X size={16}/></button>}
      </div>

      {product ? (
        <div className="compare-gsm-selected">
          <ProductVisual src={product.gallery[0]} alt={product.name}/>
          <div>
            <span>{product.brand}</span>
            <h2>{product.name}</h2>
            <b>{product.price}</b>
          </div>
        </div>
      ) : (
        <div className="compare-gsm-placeholder">
          <Plus size={25}/>
          <strong>{prompt}</strong>
          <span>{lockedCategory} uniquement</span>
        </div>
      )}

      <button className="compare-search-trigger" onClick={()=>setOpen(v=>!v)}>
        <Search size={15}/>
        <span>{product?"Changer de produit":prompt}</span>
      </button>

      {open&&(
        <div className="compare-search-panel">
          <label>
            <Search size={15}/>
            <input
              autoFocus
              value={query}
              onChange={e=>setQuery(e.target.value)}
              placeholder={"Rechercher dans "+lockedCategory.toLowerCase()+"..."}
            />
            {query&&<button onClick={()=>setQuery("")} aria-label="Effacer"><X size={14}/></button>}
          </label>

          <div className="compare-search-results">
            {filtered.length ? filtered.map(p=>(
              <button
                type="button"
                key={p.slug}
                onClick={()=>pick(p.slug)}
                className="compare-result-link"
              >
                <ProductVisual src={p.gallery[0]} alt={p.name}/>
                <span><small>{p.brand}</small><b>{p.name}</b><em>{p.price}</em></span>
              </button>
            )) : (
              <div className="compare-no-results">Aucun produit correspondant.</div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
