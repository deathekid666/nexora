import {cache} from "react";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import ProductDetail from "@/components/ProductDetail";
import {viewFromCatalogProduct,viewFromStoreProduct} from "@/lib/product-view";
import {featuredProductSlugs,getStoreProduct} from "@/lib/store-products";
import {allCatalogProductSlugs,getCatalogProductBySlug} from "@/lib/category-catalogs";
import {getCustomProductBySlug,findBuiltInImages,findBuiltInSpecGroups} from "@/lib/catalog-admin";

export function generateStaticParams(){return [...new Set([...featuredProductSlugs,...allCatalogProductSlugs])].map(slug=>({slug}))}
export const dynamicParams=true;
// Rebuilt at most once a minute: a photo, name or trash change made in the admin reaches the product page and shared links quickly.
export const revalidate=60;

// One database read per request, shared by the metadata and the page.
const customProduct=cache(getCustomProductBySlug);
const fullName=(brand:string,name:string)=>name.toLowerCase().startsWith(brand.toLowerCase())?name:brand+" "+name;

async function preview(slug:string):Promise<{name:string;price:string;image:string}|null>{
 const store=getStoreProduct(slug);
 if(store){
  let image=store.gallery[0];
  // A photo chosen in the admin wins over the manufacturer image.
  try{const own=await findBuiltInImages(slug);if(own[0])image=own[0]}catch{}
  return {name:fullName(store.brand,store.name),price:store.price,image};
 }
 const item=getCatalogProductBySlug(slug)||await customProduct(slug).catch(()=>null);
 if(!item)return null;
 return {name:fullName(item.brand,item.name),price:item.price,image:item.images?.[0]||item.image};
}

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
 const {slug}=await params;const item=await preview(slug);
 if(!item)return {};
 const title=item.name+" | LHAWTA";
 const description=item.price+". Livraison dans tout le Maroc, paiement à la livraison disponible. Commande sur WhatsApp.";
 const url="/products/"+slug;
 return {
  title,description,alternates:{canonical:url},
  openGraph:{title,description,url,type:"website",locale:"fr_MA",siteName:"LHAWTA",images:[{url:item.image,alt:item.name}]},
  twitter:{card:"summary_large_image",title,description,images:[item.image]},
 };
}

export default async function ProductPage({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;const storeProduct=getStoreProduct(slug);
 if(storeProduct){let groups=null;try{groups=await findBuiltInSpecGroups(slug)}catch{}return <ProductDetail view={viewFromStoreProduct(storeProduct,groups)}/>}
 const catalogProduct=getCatalogProductBySlug(slug);
 if(catalogProduct)return <ProductDetail view={viewFromCatalogProduct(catalogProduct)}/>;
 const custom=await customProduct(slug);
 if(custom)return <ProductDetail view={viewFromCatalogProduct(custom)}/>;
 notFound();
}
