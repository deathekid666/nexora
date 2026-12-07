"use client";

import {
  ChevronDown,
  RotateCcw,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  Truck,
} from "lucide-react";
import { useMemo, useState } from "react";
import {useManagedProductPrices} from "@/lib/use-managed-product-prices";
import FavoriteButton from "@/components/FavoriteButton";
import { ProductVisual } from "@/components/ProductVisual";
import { catalogProductSlug, productDetailSlugs, type CategoryProduct } from "@/lib/category-catalogs";

type QuickFilter="all"|"new"|"best"|"stock";
type PriceFilter="under2000"|"2000to5000"|"over5000";
type SortMode="relevance"|"price-asc"|"price-desc"|"rating-desc"|"name";

function numericPrice(price:string){
  return Number(price.replace(/[^0-9]/g,""))||0;
}

export default function CategoryCatalogClient({
  slug,
  products,
}:{
  slug:string;
  products:CategoryProduct[];
}){
  const [quick,setQuick]=useState<QuickFilter>("all");
  const [brands,setBrands]=useState<string[]>([]);
  const [prices,setPrices]=useState<PriceFilter[]>([]);
  const [variantStorage,setVariantStorage]=useState<string[]>([]);
  const [sort,setSort]=useState<SortMode>("relevance");
  const [showFilters,setShowFilters]=useState(false);
  const managedPrices=useManagedProductPrices();
  const priceFor=(product:CategoryProduct)=>managedPrices[productDetailSlugs[product.name]||catalogProductSlug({name:product.name,categorySlug:slug})];

  const availableBrands=useMemo(
    ()=>[...new Set(products.map(product=>product.brand))].sort((a,b)=>a.localeCompare(b)),
    [products]
  );

  const availableStorages=useMemo(
    ()=>[...new Set(products.flatMap(product=>(product.variants||[]).map(variant=>variant.storage.trim()).filter(Boolean)))].sort((a,b)=>a.localeCompare(b)),
    [products]
  );

  const filtered=useMemo(()=>{
    const result=products.filter(product=>{
      const badge=(product.badge||"").toLowerCase();
      const price=numericPrice(priceFor(product)?.price||product.price);
      const stock=product.stock!==false;

      if(quick==="new"&&!badge.includes("nouveau")) return false;
      if(quick==="best"&&!badge.includes("top vente")) return false;
      if(quick==="stock"&&!stock) return false;

      if(brands.length&&!brands.includes(product.brand)) return false;

      if(prices.length){
        const match=prices.some(filter=>{
          if(filter==="under2000") return price<2000;
          if(filter==="2000to5000") return price>=2000&&price<=5000;
          return price>5000;
        });
        if(!match) return false;
      }

      if(variantStorage.length&&!product.variants?.some(variant=>variantStorage.includes(variant.storage.trim()))) return false;

      return true;
    });

    if(sort==="price-asc") return [...result].sort((a,b)=>numericPrice(priceFor(a)?.price||a.price)-numericPrice(priceFor(b)?.price||b.price));
    if(sort==="price-desc") return [...result].sort((a,b)=>numericPrice(priceFor(b)?.price||b.price)-numericPrice(priceFor(a)?.price||a.price));
    if(sort==="rating-desc") return [...result].sort((a,b)=>Number(b.rating)-Number(a.rating));
    if(sort==="name") return [...result].sort((a,b)=>a.name.localeCompare(b.name));
    return result;
  },[products,quick,brands,prices,variantStorage,sort,managedPrices,slug]);

  const toggleBrand=(brand:string)=>{
    setBrands(current=>current.includes(brand)?current.filter(item=>item!==brand):[...current,brand]);
  };

  const togglePrice=(price:PriceFilter)=>{
    setPrices(current=>current.includes(price)?current.filter(item=>item!==price):[...current,price]);
  };

  const toggleStorage=(storage:string)=>{
    setVariantStorage(current=>current.includes(storage)?current.filter(item=>item!==storage):[...current,storage]);
  };

  const reset=()=>{
    setQuick("all");
    setBrands([]);
    setPrices([]);
    setVariantStorage([]);
    setSort("relevance");
  };

  const activeFilterCount=brands.length+prices.length+variantStorage.length+(quick==="all"?0:1);

  return (
    <>
      <section className="category-toolbar">
        <div className="category-filter-pills">
          <button type="button" className={quick==="all"?"active":""} onClick={()=>setQuick("all")}>Tous</button>
          <button type="button" className={quick==="new"?"active":""} onClick={()=>setQuick("new")}>Nouveautés</button>
          <button type="button" className={quick==="best"?"active":""} onClick={()=>setQuick("best")}>Meilleures ventes</button>
          <button type="button" className={quick==="stock"?"active":""} onClick={()=>setQuick("stock")}>En stock</button>
        </div>

        <div className="category-toolbar-right">
          <button
            type="button"
            className={showFilters||activeFilterCount?"category-filter-trigger active":""}
            onClick={()=>setShowFilters(value=>!value)}
          >
            <SlidersHorizontal size={15}/> Filtres
            {activeFilterCount>0&&<em>{activeFilterCount}</em>}
          </button>

          <label className="category-sort">
            <span>Trier :</span>
            <select value={sort} onChange={event=>setSort(event.target.value as SortMode)}>
              <option value="relevance">Pertinence</option>
              <option value="price-asc">Prix croissant</option>
              <option value="price-desc">Prix décroissant</option>
              <option value="rating-desc">Mieux notés</option>
              <option value="name">Nom A–Z</option>
            </select>
            <ChevronDown size={14}/>
          </label>
        </div>
      </section>

      <section className="category-catalog">
        <aside className={showFilters?"category-sidebar is-open":"category-sidebar"}>
          <div className="category-sidebar-head">
            <strong>Filtrer</strong>
            {activeFilterCount>0&&(
              <button type="button" onClick={reset}><RotateCcw size={13}/> Réinitialiser</button>
            )}
          </div>

          <div>
            <span>Marque</span>
            {availableBrands.map(brand=>(
              <label key={brand}>
                <input
                  type="checkbox"
                  checked={brands.includes(brand)}
                  onChange={()=>toggleBrand(brand)}
                />
                {brand}
              </label>
            ))}
          </div>

          <div>
            <span>Prix</span>
            <label>
              <input type="checkbox" checked={prices.includes("under2000")} onChange={()=>togglePrice("under2000")}/>
              Moins de 2 000 DH
            </label>
            <label>
              <input type="checkbox" checked={prices.includes("2000to5000")} onChange={()=>togglePrice("2000to5000")}/>
              2 000 – 5 000 DH
            </label>
            <label>
              <input type="checkbox" checked={prices.includes("over5000")} onChange={()=>togglePrice("over5000")}/>
              Plus de 5 000 DH
            </label>
          </div>

          {availableStorages.length>0&&<div>
            <span>Capacité / stockage</span>
            {availableStorages.map(storage=><label key={storage}><input type="checkbox" checked={variantStorage.includes(storage)} onChange={()=>toggleStorage(storage)}/>{storage}</label>)}
          </div>}

          <div>
            <span>Disponibilité</span>
            <label>
              <input
                type="checkbox"
                checked={quick==="stock"}
                onChange={()=>setQuick(current=>current==="stock"?"all":"stock")}
              />
              En stock
            </label>
            <label>
              <input
                type="checkbox"
                checked={quick==="new"}
                onChange={()=>setQuick(current=>current==="new"?"all":"new")}
              />
              Nouveautés
            </label>
          </div>
        </aside>

        <div className="category-results">
          <div className="category-results-summary">
            <span><b>{filtered.length}</b> produit{filtered.length!==1?"s":""}</span>
            {activeFilterCount>0&&<button type="button" onClick={reset}><RotateCcw size={13}/> Effacer les filtres</button>}
          </div>

          {filtered.length===0?(
            <div className="category-empty-state">
              <SlidersHorizontal size={28}/>
              <h2>Aucun produit ne correspond</h2>
              <p>Modifiez ou réinitialisez les filtres pour afficher d’autres produits.</p>
              <button type="button" onClick={reset}><RotateCcw size={14}/> Réinitialiser</button>
            </div>
          ):(
            <div className="category-grid">
              {filtered.map(product=>{
                const detailSlug=productDetailSlugs[product.name];
                const managed=priceFor(product);
                const detailHref=`/products/${catalogProductSlug({name:product.name,categorySlug:slug,detailSlug})}`;
                return (
                  <article className="category-product-card" key={product.name}>
                    {product.badge&&<span className="category-badge">{product.badge}</span>}
                    <FavoriteButton className="category-wish" slug={detailSlug||("catalog:"+slug+":"+product.brand+":"+product.name)} size={18} label={"Ajouter "+product.name+" aux favoris"}/>
                    <a href={detailHref} className="category-product-media"><ProductVisual src={product.image} alt={product.name}/></a>
                    <div className="category-product-body">
                      <small>{product.brand}</small>
                      <h2><a href={detailHref} className="product-name-link">{product.name}</a></h2>
                      <div className="category-rating"><Star size={13} fill="currentColor"/><b>{product.rating}</b><span>avis</span></div>
                      <ul>{product.specs.map(spec=><li key={spec}>{spec}</li>)}</ul>
                      {product.variants&&product.variants.length>0&&<div className="category-variant-summary"><span>Versions disponibles</span><div>{[...new Set(product.variants.map(variant=>variant.storage))].slice(0,3).map(storage=><small key={storage}>{storage}</small>)}</div></div>}
                      <div className="category-delivery"><Truck size={14}/> Livraison disponible</div>
                      <div className="category-price"><strong>{managed?.price||product.price}</strong>{(managed?.oldPrice||product.old)&&<del>{managed?.oldPrice||product.old}</del>}</div>
                      <div className="category-actions">
                        <a href={detailHref}><ShoppingCart size={15}/> Voir le produit</a>
                        {detailSlug?<a className="category-compare-link" href={`/compare?products=${detailSlug}`}>Comparer</a>:<button disabled title="Fiche technique complète requise">Comparer</button>}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
