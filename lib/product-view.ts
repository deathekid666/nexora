// One shape for every product page: built-in products, catalogue products and products published from the admin all become a ProductView.
import type {StoreProduct} from "@/lib/store-products";
import type {AllCatalogProduct} from "@/lib/category-catalogs";
import {cleanSpecGroups,groupsFromFlat,type SpecGroup} from "@/lib/product-content";

export type ViewOption={storage:string;color:string;priceMad:number;compareAtPriceMad:number|null;stock:number|null;promoEnd?:string|null};
export type ProductView={
 cartSlug:string;favoriteSlug:string;name:string;brand:string;categoryTitle:string;categoryHref:string;badge?:string;
 shortDescription:string;longDescription:string;rating:string;reviewCount:string;availability:string;warranty:string;
 highlights:{label:string;value:string}[];
 images:string[];colorImages:Record<string,string[]>;options:ViewOption[];
 fallbackPrice:string;fallbackOld?:string;specGroups:SpecGroup[];compareHref:string|null;
 // Built-in products refresh their options and photos from /api/catalog-options so admin changes show immediately.
 liveSlug:string|null;
};
const num=(price:string)=>Number(price.replace(/[^0-9]/g,""))||0;
const CATEGORY_SLUGS:Record<string,string>={Smartphones:"smartphones",Tablettes:"tablettes",Gaming:"gaming"};

export function viewFromStoreProduct(p:StoreProduct,specGroups:SpecGroup[]|null):ProductView{
 const priceMad=num(p.price),old=num(p.oldPrice||"");
 return {
  cartSlug:p.slug,favoriteSlug:p.slug,name:p.name,brand:p.brand,categoryTitle:p.category,
  categoryHref:CATEGORY_SLUGS[p.category]?"/category/"+CATEGORY_SLUGS[p.category]:"/",badge:p.badge,
  shortDescription:p.shortDescription,longDescription:p.longDescription,rating:p.rating,reviewCount:p.reviewCount,
  availability:p.availability,warranty:p.warranty,highlights:p.highlights,
  images:p.gallery,colorImages:{},
  options:p.variants.flatMap(storage=>p.colors.map(color=>({storage,color,priceMad,compareAtPriceMad:old>priceMad?old:null,stock:null}))),
  fallbackPrice:p.price,fallbackOld:p.oldPrice,
  specGroups:specGroups&&specGroups.length?specGroups:cleanSpecGroups(p.specs),
  compareHref:"/compare?products="+p.slug,liveSlug:p.slug,
 };
}

export function viewFromCatalogProduct(p:AllCatalogProduct):ProductView{
 const specGroups=p.specGroups?.length?p.specGroups:groupsFromFlat(p.specs);
 const highlights=specGroups.flatMap(g=>g.rows).slice(0,4).map(r=>({label:r.label||"Détail",value:r.value}));
 return {
  cartSlug:p.productSlug,favoriteSlug:p.detailSlug||("catalog:"+p.categorySlug+":"+p.brand+":"+p.name),
  name:p.name,brand:p.brand,categoryTitle:p.categoryTitle,categoryHref:"/category/"+p.categorySlug,badge:p.badge,
  shortDescription:"Produit neuf, livré partout au Maroc. Paiement à la livraison.",longDescription:"",
  rating:p.rating,reviewCount:"",availability:p.stock===false?"Disponibilité à confirmer":"Disponible",
  warranty:"Garantie indiquée avant l’achat",highlights,
  images:p.images?.length?p.images:[p.image],colorImages:p.colorImages||{},
  options:(p.variants||[]).map(v=>({storage:v.storage,color:v.color,priceMad:v.priceMad,compareAtPriceMad:v.compareAtPriceMad??null,stock:v.stock,promoEnd:v.promoEnd})),
  fallbackPrice:p.price,fallbackOld:p.old,specGroups,compareHref:p.detailSlug?"/compare?products="+p.detailSlug:("createdAt" in p?"/compare?products="+p.productSlug:null),liveSlug:null,
 };
}

// Products published from the admin, in the shape the comparison page understands.
export function comparableFromCatalogProduct(p:AllCatalogProduct):StoreProduct{
 const specs=p.specGroups?.length?p.specGroups:groupsFromFlat(p.specs);
 const uniq=(list:string[])=>[...new Set(list.filter(Boolean))];
 return {
  slug:p.productSlug,brand:p.brand,name:p.name,category:p.categoryTitle,price:p.price,oldPrice:p.old,badge:p.badge||"",
  shortDescription:"",longDescription:"",rating:p.rating,reviewCount:"",
  availability:p.stock===false?"Disponibilité à confirmer":"Disponible",warranty:"Garantie indiquée avant l’achat",
  highlights:[],variants:uniq((p.variants||[]).map(v=>v.storage)),colors:uniq((p.variants||[]).map(v=>v.color)),
  gallery:p.images?.length?p.images:[p.image],specs,
 };
}
