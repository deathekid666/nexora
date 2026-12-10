"use client";

import {useEffect,useMemo,useState} from "react";
import {useRouter} from "next/navigation";
import {ArrowLeft,BadgeCheck,Banknote,Check,ChevronRight,MessageCircle,PackageCheck,ShieldCheck,ShoppingCart,Star,Truck} from "lucide-react";
import StoreHeader from "@/components/StoreHeader";
import SiteMotion from "@/components/SiteMotion";
import FavoriteButton from "@/components/FavoriteButton";
import {ProductVisual} from "@/components/ProductVisual";
import {addToCart} from "@/lib/cart-client";
import {formatMad} from "@/lib/format-mad";
import {discountPercent,formatPromoDate} from "@/lib/promo";
import {colorKey,imagesForColor} from "@/lib/product-content";
import {colorSwatch} from "@/lib/color-swatch";
import type {ProductView,ViewOption} from "@/lib/product-view";
import styles from "./ProductDetail.module.css";

const unique=(list:string[])=>[...new Set(list)];

// The single product page: storage cards, colour chips that switch the photos, then the spec sections.
export type RelatedProduct={href:string;name:string;price:string;image:string};

export default function ProductDetail({view,related=[]}:{view:ProductView;related?:RelatedProduct[]}){
  const router=useRouter();
  const [options,setOptions]=useState<ViewOption[]>(view.options);
  const [images,setImages]=useState(view.images);
  const [colorImages,setColorImages]=useState(view.colorImages);
  const [storage,setStorage]=useState(view.options[0]?.storage||"");
  const [color,setColor]=useState(view.options[0]?.color||"");
  const [imageIndex,setImageIndex]=useState(0);

  useEffect(()=>{
    if(!view.liveSlug)return;
    let live=true;
    fetch("/api/catalog-options?slug="+encodeURIComponent(view.liveSlug),{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{
      if(!live||!d)return;
      if(Array.isArray(d.variants)&&d.variants.length)setOptions(d.variants.map((v:ViewOption&{stock:number})=>({storage:v.storage,color:v.color,priceMad:v.priceMad,compareAtPriceMad:v.compareAtPriceMad??null,stock:v.stock,promoEnd:v.promoEnd})));
      if(Array.isArray(d.images)&&d.images.length)setImages(d.images);
      if(d.colorImages&&typeof d.colorImages==="object")setColorImages(d.colorImages);
    }).catch(()=>{});
    return()=>{live=false};
  },[view.liveSlug]);

  const storages=useMemo(()=>unique(options.map(o=>o.storage)),[options]);
  const colorsFor=(st:string)=>unique(options.filter(o=>o.storage===st).map(o=>o.color));
  const colors=colorsFor(storage);
  const optionOf=(st:string,col:string)=>options.find(o=>o.storage===st&&colorKey(o.color)===colorKey(col));
  const selected=optionOf(storage,color);
  const out=(o?:ViewOption)=>Boolean(o&&o.stock!==null&&o.stock<1);

  // Keep the selection valid when options change (admin edit, storage switch).
  useEffect(()=>{
    if(!options.length)return;
    if(!optionOf(storage,color)){
      const first=options.find(o=>o.storage===storage&&!out(o))||options.find(o=>o.storage===storage)||options.find(o=>!out(o))||options[0];
      setStorage(first.storage);setColor(first.color);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[options,storage,color]);

  // Photos not yet assigned to a colour belong to the product's first colour (its default photos).
  const firstColor=view.options[0]?.color||"";
  const linked=useMemo(()=>{
    const any=Object.values(colorImages||{}).some(list=>list.length>0);
    return any||!firstColor||!images.length?colorImages:{[firstColor]:images};
  },[colorImages,images,firstColor]);
  const ownPhotos=imagesForColor(linked,color,[]).length>0;
  const linkedColors=Object.keys(linked).filter(name=>linked[name].length>0);
  const gallery=imagesForColor(linked,color,images);
  const selectedImage=gallery[imageIndex]||gallery[0];
  const chooseStorage=(st:string)=>{
    setStorage(st);
    if(!optionOf(st,color)){
      const next=options.find(o=>o.storage===st&&!out(o))||options.find(o=>o.storage===st);
      if(next)setColor(next.color);
    }
  };
  const chooseColor=(col:string)=>{setColor(col);setImageIndex(0)};

  const price=selected?formatMad(selected.priceMad):view.fallbackPrice;
  const compareAt=selected?(selected.compareAtPriceMad&&selected.compareAtPriceMad>selected.priceMad?formatMad(selected.compareAtPriceMad):undefined):view.fallbackOld;
  const discount=selected?discountPercent(selected.priceMad,selected.compareAtPriceMad):0;
  const soldOut=out(selected);
  const stockText=selected&&selected.stock!==null?(selected.stock<1?"Indisponible":selected.stock<=5?"Plus que "+selected.stock+" en stock":selected.stock+" en stock"):null;
  const stockTone=selected&&selected.stock!==null?(selected.stock<1?"out":selected.stock<=5?"low":"ok"):"ok";

  const saved=selected&&selected.compareAtPriceMad&&selected.compareAtPriceMad>selected.priceMad?selected.compareAtPriceMad-selected.priceMad:0;
  const orderOnWhatsApp=()=>{
    const lines=["Bonjour LHAWTA, je souhaite commander :","• "+view.brand+" "+view.name];
    if(storage)lines.push("• Stockage : "+storage);
    if(color)lines.push("• Couleur : "+color);
    lines.push("• Prix : "+price,"• Lien : "+window.location.href);
    window.open("https://wa.me/212703730086?text="+encodeURIComponent(lines.join("\n")),"_blank","noopener,noreferrer");
  };

  const addAndGoToCart=()=>{
    addToCart({slug:view.cartSlug,name:view.name,brand:view.brand,price,variant:storage||"Standard",color:color||"Standard",qty:1,image:gallery[0]});
    router.push("/cart");
  };

  return (
    <main className="exact-page product-detail-page">
      <SiteMotion/>
      <StoreHeader/>

      <div className="pdetail-breadcrumb exact-shell">
        <a href="/"><ArrowLeft size={15}/> Accueil</a>
        <ChevronRight size={13}/>
        <a href={view.categoryHref}>{view.categoryTitle}</a>
        <ChevronRight size={13}/>
        <span>{view.name}</span>
      </div>

      <section className="pdetail-hero exact-shell">
        <div className="pdetail-gallery">
          <div className="pdetail-main-image">
            {view.badge&&<span className="pdetail-badge">{view.badge}</span>}
            <FavoriteButton className="pdetail-heart" slug={view.favoriteSlug} size={19} label={"Ajouter "+view.name+" aux favoris"}/>
            <div key={selectedImage} className={styles.fade} style={{display:"contents"}}><ProductVisual src={selectedImage} alt={view.name+(color?" "+color:"")}/></div>
          </div>
          {!ownPhotos&&color&&linkedColors.length>0&&<p className={styles.photoNote}>Photos {linkedColors.join(", ")} affichées pour l’instant : les photos {color} arrivent bientôt.</p>}
          {gallery.length>1&&<div className="pdetail-thumbs">{gallery.map((src,index)=>(
            <button key={src} type="button" className={(index===imageIndex?"active ":"")+styles.thumb} onClick={()=>setImageIndex(index)} aria-label={"Afficher l’image "+(index+1)}><ProductVisual src={src} alt={view.name+" vue "+(index+1)}/></button>
          ))}</div>}
        </div>

        <aside className="pdetail-buy">
          <div className="pdetail-title">
            <div className="pdetail-brand-row"><span>{view.brand.toUpperCase()}</span>{view.badge&&<b>{view.badge}</b>}</div>
            <h1>{view.name}</h1>
            <p>{view.shortDescription}</p>
            <div className="pdetail-rating"><Star size={14} fill="currentColor"/><strong>{view.rating}{/^[0-9.]+$/.test(view.rating)?"/5":""}</strong>{view.reviewCount&&<span>{view.reviewCount}</span>}<span>·</span><span>{view.categoryTitle}</span></div>
          </div>

          <div className="pdetail-price">
            <strong>{price}</strong>
            {compareAt&&<del>{compareAt}</del>}
            {discount>0&&<span className="catalog-sale-pill">-{discount}%</span>}
            {discount>0&&selected?.promoEnd&&<small className="catalog-option-stock">Promotion jusqu’au {formatPromoDate(selected.promoEnd)} inclus</small>}
            {saved>0&&<em className={styles.saving}>Vous économisez {formatMad(saved)}</em>}
            <p className={styles.payline}><Banknote size={16}/>Paiement à la livraison · livraison partout au Maroc</p>
          </div>

          {view.highlights.length>0&&<div className="pdetail-highlight-grid">{view.highlights.map(item=>(
            <div key={item.label+item.value}><small>{item.label}</small><strong>{item.value}</strong></div>
          ))}</div>}

          {storages.length>0&&<div className={styles.block}>
            <div className={styles.head}><span>Stockage</span><strong>{storage}</strong></div>
            <div className={styles.storageGrid} role="radiogroup" aria-label="Stockage">{storages.map(st=>{
              const mine=options.filter(o=>o.storage===st),shown=optionOf(st,color)||mine[0],allOut=mine.every(o=>out(o));
              return <button key={st} type="button" role="radio" aria-checked={st===storage} data-out={allOut} className={styles.storage} onClick={()=>chooseStorage(st)}>
                <b>{st}</b><small>{allOut?"Épuisé":formatMad(shown.priceMad)}</small>
              </button>;
            })}</div>
          </div>}

          {colors.length>0&&<div className={styles.block}>
            <div className={styles.head}><span>Couleur</span><strong>{color}</strong></div>
            <div className={styles.colors} role="radiogroup" aria-label="Couleur">{colors.map(col=>{
              const swatch=colorSwatch(col),o=optionOf(storage,col);
              return <button key={col} type="button" role="radio" aria-checked={colorKey(col)===colorKey(color)} data-out={out(o)} className={styles.chip} onClick={()=>chooseColor(col)}>
                {swatch&&<span className={styles.dot} style={{background:swatch}} aria-hidden="true"/>}{col}{out(o)?" · Épuisé":""}
              </button>;
            })}</div>
            {stockText&&<span className={styles.stock} data-tone={stockTone}>{stockText}</span>}
          </div>}

          <div className="pdetail-assurance">
            <div><Check size={17}/><span><b>{view.availability}</b><small>Disponibilité affichée avant commande</small></span></div>
            <div><ShieldCheck size={18}/><span><b>{view.warranty}</b><small>Conditions visibles avant achat</small></span></div>
            <div><Truck size={18}/><span><b>Livraison partout au Maroc</b><small>Délai confirmé avant validation</small></span></div>
          </div>

          <div className="pdetail-actions">
            <button className="primary" type="button" disabled={soldOut} onClick={addAndGoToCart}><ShoppingCart size={17}/>{soldOut?"Indisponible":"Ajouter au panier"}</button>
            {view.compareHref?<a className="secondary compare-action" href={view.compareHref}>Comparer</a>:<a className="secondary" href={view.categoryHref}>Voir d’autres {view.categoryTitle.toLowerCase()}</a>}
          </div>
          <button type="button" className={styles.whatsapp} onClick={orderOnWhatsApp}><MessageCircle size={18}/>Commander sur WhatsApp</button>
        </aside>
      </section>

      {view.longDescription&&<section className="pdetail-description exact-shell">
        <div className="pdetail-description-copy">
          <span>DESCRIPTION DU PRODUIT</span>
          <h2>Tout ce qu’il faut savoir avant d’acheter.</h2>
          <p>{view.longDescription}</p>
        </div>
        <div className="pdetail-benefits">
          <article><BadgeCheck size={23}/><b>Produit neuf</b><span>État et garantie clairement indiqués.</span></article>
          <article><PackageCheck size={23}/><b>Configuration visible</b><span>Stockage et couleur affichés avant la commande.</span></article>
          <article><Truck size={23}/><b>Livraison Maroc</b><span>Informations de livraison présentées avant paiement.</span></article>
        </div>
      </section>}

      {view.specGroups.length>0&&<section className="pdetail-specs exact-shell">
        <div className="pdetail-section-head">
          <span>FICHE TECHNIQUE</span>
          <h2>Caractéristiques</h2>
        </div>
        <div className="pdetail-spec-groups">
          {view.specGroups.map((group,gi)=>(
            <article className="pdetail-spec-card" key={group.title+gi}>
              <h3>{group.title}</h3>
              <div>{group.rows.map((row,ri)=>(
                <p key={ri}>{row.label?<span>{row.label}</span>:null}<strong style={row.label?undefined:{gridColumn:"1 / -1"}}>{row.value}</strong></p>
              ))}</div>
            </article>
          ))}
        </div>
      </section>}

      {related.length>0&&<section className={"exact-shell "+styles.related}>
        <h2>Produits similaires</h2>
        <div className={styles.relatedGrid}>{related.map(r=>(
          <a key={r.href} href={r.href} className={styles.relatedCard}>
            <span className={styles.relatedImg}><ProductVisual src={r.image} alt={r.name}/></span>
            <b>{r.name}</b><small>{r.price}</small>
          </a>
        ))}</div>
      </section>}

      <section className="pdetail-bottom exact-shell">
        <div>
          <span>Besoin d’aide pour choisir ?</span>
          <h2>Comparez ou découvrez d’autres produits.</h2>
        </div>
        <div className="pdetail-bottom-actions">
          {view.compareHref&&<a href={view.compareHref}>Comparer ce produit</a>}
          <a href={view.categoryHref}>Voir {view.categoryTitle.toLowerCase()}</a>
          <a href="/products" className="dark">Tous les produits</a>
        </div>
      </section>
    </main>
  );
}
