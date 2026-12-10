import {NextResponse} from "next/server";
import {allCatalogProducts} from "@/lib/category-catalogs";
import {listCustomProducts,listManagedBuiltIns} from "@/lib/catalog-admin";
export const runtime="nodejs";
export const dynamic="force-dynamic";

const mad=(price:string)=>Number(price.replace(/[^0-9]/g,""))||0;
const fullName=(brand:string,name:string)=>name.toLowerCase().startsWith(brand.toLowerCase())?name:brand+" "+name;

// Public, light list used by the "budget" finder on the home page: everything that is on sale, with its current price.
export async function GET(){
 let managed:Awaited<ReturnType<typeof listManagedBuiltIns>>=[];
 let custom:Awaited<ReturnType<typeof listCustomProducts>>=[];
 try{managed=await listManagedBuiltIns()}catch{}
 try{custom=await listCustomProducts()}catch{}
 const live=new Map(managed.map(p=>[p.slug,p]));
 const seen=new Set<string>();
 const items=[...custom,...allCatalogProducts].flatMap(p=>{
  if(seen.has(p.productSlug))return [];
  seen.add(p.productSlug);
  const m=p.detailSlug?live.get(p.detailSlug):undefined;
  if(m&&m.enabled===false)return [];
  const price=mad(m?.price||p.price);
  if(price<1)return [];
  const isCustom="createdAt" in p;
  const specs=p.specGroups?.length?p.specGroups.flatMap(g=>g.rows.filter(r=>r.value).map(r=>r.label?r.label+" : "+r.value:r.value)):p.specs;
  return [{slug:p.productSlug,compareSlug:p.detailSlug||(isCustom?p.productSlug:null),name:fullName(p.brand,p.name),brand:p.brand,category:p.categoryTitle,categorySlug:p.categorySlug,price,image:(m?.images?.[0])||p.images?.[0]||p.image,specs:specs.slice(0,3),badge:p.badge||""}];
 });
 return NextResponse.json({products:items},{headers:{"cache-control":"public, s-maxage=60, stale-while-revalidate=300"}});
}
