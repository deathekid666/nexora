import {NextResponse} from "next/server";
import {listCustomProducts} from "@/lib/catalog-admin";
import {customToSearchProduct} from "@/lib/product-search";
export const runtime="nodejs";
export const dynamic="force-dynamic";

// Published products, in the shape the header search uses, so new products are found as you type.
export async function GET(){
 try{
  const products=(await listCustomProducts()).map(customToSearchProduct);
  return NextResponse.json({products},{headers:{"cache-control":"public, s-maxage=30, stale-while-revalidate=120"}});
 }catch{return NextResponse.json({products:[]})}
}
