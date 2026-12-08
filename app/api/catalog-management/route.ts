import {NextRequest,NextResponse} from "next/server";
import {isAuthorizedAdmin} from "@/lib/admin-auth";
import {listCatalogOverrides,saveBuiltInSpecs,saveCatalogOverride,listCustomProducts,createCustomProduct,updateCustomProduct,deleteCustomProduct,listTrashedCustomProducts,restoreCustomProduct,purgeCustomProduct,listManagedBuiltIns,saveBuiltInVariants,saveBuiltInImages} from "@/lib/catalog-admin";
import {storeProducts} from "@/lib/store-products";
export const runtime="nodejs";
export const dynamic="force-dynamic";
async function authorized(request:NextRequest){return await isAuthorizedAdmin(request)}
export async function GET(request:NextRequest){
 if(!(await authorized(request)))return NextResponse.json({error:"Unauthorized"},{status:401});
 try{return NextResponse.json({products:Object.values(storeProducts).map(p=>({slug:p.slug,name:p.name,price:p.price})),overrides:await listCatalogOverrides(),customProducts:await listCustomProducts({raw:true}),trashedProducts:await listTrashedCustomProducts(),managedProducts:await listManagedBuiltIns({raw:true})})}
 catch{return NextResponse.json({error:"Database unavailable"},{status:503})}
}
export async function PATCH(request:NextRequest){
 if(!(await authorized(request)))return NextResponse.json({error:"Unauthorized"},{status:401});
 try{const input=await request.json();if(input.kind==="builtin-specs"){await saveBuiltInSpecs(typeof input.slug==="string"?input.slug:"",input.specGroups);return NextResponse.json({ok:true})}if(input.kind==="builtin-images"){await saveBuiltInImages(typeof input.slug==="string"?input.slug:"",input.images,input.colorImages);return NextResponse.json({ok:true})}if(input.kind==="restore"){if(!await restoreCustomProduct(typeof input.slug==="string"?input.slug:""))return NextResponse.json({error:"Produit introuvable dans la corbeille."},{status:404});return NextResponse.json({ok:true})}if(input.kind==="custom"){await updateCustomProduct(typeof input.slug==="string"?input.slug:"",input);return NextResponse.json({ok:true})}if(Array.isArray(input.variants)){await saveBuiltInVariants(input.slug,input.variants,input.enabled);return NextResponse.json({ok:true})}await saveCatalogOverride(input.slug,input.priceMad,input.stock,input.enabled);return NextResponse.json({ok:true})}
 catch(error){const code=error instanceof Error?error.message:"";if(code==="PRODUCT_NOT_FOUND")return NextResponse.json({error:"Produit introuvable."},{status:404});if(code==="INVALID_SPECS")return NextResponse.json({error:"Caractéristiques invalides : 24 lignes maximum."},{status:400});if(code==="INVALID_IMAGES")return NextResponse.json({error:"Images invalides : 8 maximum, au format https."},{status:400});if(code==="INVALID_PRODUCT"||code==="INVALID_VARIANTS")return NextResponse.json({error:"Options invalides. Vérifiez que le prix avant promo est plus élevé que le prix, et que la date de fin n’est pas avant la date de début."},{status:400});return NextResponse.json({error:"Invalid update"},{status:400})}
}
export async function POST(request:NextRequest){
 if(!(await authorized(request)))return NextResponse.json({error:"Unauthorized"},{status:401});
 try{const slug=await createCustomProduct(await request.json());return NextResponse.json({ok:true,slug},{status:201})}
 catch(error){const code=error instanceof Error?error.message:"INVALID_PRODUCT";return NextResponse.json({error:code==="PRODUCT_EXISTS"?"Un produit avec ce nom existe déjà.":"Informations produit invalides. Vérifiez les champs."},{status:400})}
}
export async function DELETE(request:NextRequest){
 if(!(await authorized(request)))return NextResponse.json({error:"Unauthorized"},{status:401});
 try{const slug=request.nextUrl.searchParams.get("slug")||"";const permanent=request.nextUrl.searchParams.get("permanent")==="1";if(!await (permanent?purgeCustomProduct(slug):deleteCustomProduct(slug)))return NextResponse.json({error:"Produit introuvable."},{status:404});return NextResponse.json({ok:true})}
 catch{return NextResponse.json({error:"Database unavailable"},{status:503})}
}
