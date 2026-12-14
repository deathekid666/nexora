import {NextResponse} from "next/server";
import {listCustomProducts} from "@/lib/catalog-admin";
export const runtime="nodejs";
export const dynamic="force-dynamic";

// The most recently published products, newest first, for the home page "nouveautés" row.
export async function GET(){
 try{
  const list=(await listCustomProducts()).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,6);
  const products=list.map(p=>{
   const specs=p.specGroups?.length?p.specGroups.flatMap(g=>g.rows.filter(r=>r.value).map(r=>r.label?r.label+" : "+r.value:r.value)):p.specs;
   return {slug:p.productSlug,favoriteSlug:p.detailSlug||("catalog:"+p.categorySlug+":"+p.brand+":"+p.name),brand:p.brand.toUpperCase(),name:p.name,img:p.images?.[0]||p.image,badge:p.badge||"Nouveau",price:p.price,oldPrice:p.old||null,specs:specs.slice(0,3)};
  });
  return NextResponse.json({products},{headers:{"cache-control":"public, s-maxage=30, stale-while-revalidate=120"}});
 }catch{return NextResponse.json({products:[]})}
}
