export const metadata={title:"Comparer les produits | LHAWTA"};

import ComparePageClient from "@/components/ComparePageClient";
import {listCustomProducts} from "@/lib/catalog-admin";
import {comparableFromCatalogProduct} from "@/lib/product-view";

export const dynamic="force-dynamic";

export default async function ComparePage({
  searchParams,
}:{
  searchParams:Promise<{products?:string|string[]}>;
}){
  const query=await searchParams;
  const raw=Array.isArray(query.products)?query.products[0]:query.products;
  const initialSlugs=(raw||"")
    .split(",")
    .map(v=>v.trim())
    .filter(Boolean)
    .slice(0,2);

  let extraProducts:ReturnType<typeof comparableFromCatalogProduct>[]=[];
  try{extraProducts=(await listCustomProducts()).map(comparableFromCatalogProduct);}catch{}

  return <ComparePageClient initialSlugs={initialSlugs} extraProducts={extraProducts}/>;
}
