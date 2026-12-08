import {neon} from "@neondatabase/serverless";
import {formatMad} from "@/lib/format-mad";
import {applyPromo,parsePromoDate,promoWindowOk} from "@/lib/promo";
import {allColorImageUrls,cleanColorImages,cleanSpecGroups,flattenSpecGroups,groupsFromFlat,type SpecGroup} from "@/lib/product-content";
import {storeProducts} from "@/lib/store-products";
import {catalogs,type AllCatalogProduct,type CatalogVariant} from "@/lib/category-catalogs";
export type CatalogOverride={slug:string;priceMad:number;stock:number;enabled:boolean;updatedAt:string};
export type CustomCatalogProduct=AllCatalogProduct&{createdAt:string;stockCount:number};
function db(){if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL_NOT_CONFIGURED");return neon(process.env.DATABASE_URL);}
let schemaPromise:Promise<void>|null=null;
// The schema only needs to be checked once per server instance (image requests hit this on every page view).
export function catalogSchema(){
 if(!schemaPromise)schemaPromise=runCatalogSchema().catch(error=>{schemaPromise=null;throw error});
 return schemaPromise;
}
async function runCatalogSchema(){
 const sql=db();
 await sql.query("CREATE TABLE IF NOT EXISTS lhawta_catalog_overrides (slug text PRIMARY KEY,price_mad integer NOT NULL CHECK(price_mad>0),stock integer NOT NULL CHECK(stock>=0),variants jsonb NOT NULL DEFAULT '[]'::jsonb,enabled boolean NOT NULL DEFAULT true,updated_at timestamptz NOT NULL DEFAULT now())");
 await sql.query("ALTER TABLE lhawta_catalog_overrides ADD COLUMN IF NOT EXISTS variants jsonb NOT NULL DEFAULT '[]'::jsonb");
 await sql.query("ALTER TABLE lhawta_catalog_overrides ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb");
 await sql.query("ALTER TABLE lhawta_catalog_overrides ADD COLUMN IF NOT EXISTS specs jsonb");
 await sql.query("ALTER TABLE lhawta_catalog_overrides ADD COLUMN IF NOT EXISTS spec_groups jsonb");
 await sql.query("ALTER TABLE lhawta_catalog_overrides ADD COLUMN IF NOT EXISTS color_images jsonb NOT NULL DEFAULT '{}'::jsonb");
 await sql.query("CREATE TABLE IF NOT EXISTS lhawta_custom_products (slug text PRIMARY KEY,category_slug text NOT NULL,brand text NOT NULL,name text NOT NULL,image text NOT NULL,images jsonb NOT NULL DEFAULT '[]'::jsonb,price_mad integer NOT NULL CHECK(price_mad>0),badge text,specs jsonb NOT NULL DEFAULT '[]'::jsonb,stock integer NOT NULL DEFAULT 0 CHECK(stock>=0),enabled boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now())");
 await sql.query("ALTER TABLE lhawta_custom_products ADD COLUMN IF NOT EXISTS variants jsonb NOT NULL DEFAULT '[]'::jsonb");
 await sql.query("ALTER TABLE lhawta_custom_products ADD COLUMN IF NOT EXISTS images jsonb NOT NULL DEFAULT '[]'::jsonb");
 await sql.query("ALTER TABLE lhawta_custom_products ADD COLUMN IF NOT EXISTS deleted_at timestamptz");
 await sql.query("ALTER TABLE lhawta_custom_products ADD COLUMN IF NOT EXISTS spec_groups jsonb");
 await sql.query("ALTER TABLE lhawta_custom_products ADD COLUMN IF NOT EXISTS color_images jsonb NOT NULL DEFAULT '{}'::jsonb");
 await sql.query("UPDATE lhawta_custom_products SET images=jsonb_build_array(image) WHERE jsonb_array_length(images)=0 AND image IS NOT NULL AND image<>''");
}
export async function listCatalogOverrides():Promise<CatalogOverride[]>{await catalogSchema();return await db().query('SELECT slug,price_mad AS "priceMad",stock,enabled,updated_at::text AS "updatedAt" FROM lhawta_catalog_overrides ORDER BY slug') as CatalogOverride[];}
export async function saveCatalogOverride(slug:string,priceMad:number,stock:number,enabled:boolean){
 if(!storeProducts[slug]||!Number.isSafeInteger(priceMad)||priceMad<=0||!Number.isSafeInteger(stock)||stock<0||typeof enabled!=="boolean")throw new Error("INVALID_CATALOG_UPDATE");
 await catalogSchema();await db().query("INSERT INTO lhawta_catalog_overrides(slug,price_mad,stock,enabled) VALUES($1,$2,$3,$4) ON CONFLICT(slug) DO UPDATE SET price_mad=EXCLUDED.price_mad,stock=EXCLUDED.stock,enabled=EXCLUDED.enabled,updated_at=now()",[slug,priceMad,stock,enabled]);
}
function safeSlug(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,70);}
function parsePromoWindow(v:Record<string,unknown>,compareAt:number|null,code:string){
 let promoStart:string|null=null,promoEnd:string|null=null;
 try{promoStart=parsePromoDate(v.promoStart);promoEnd=parsePromoDate(v.promoEnd)}catch{throw new Error(code)}
 // Dates only make sense with an old price; the end date must not come before the start date.
 if(compareAt===null){promoStart=null;promoEnd=null}
 if(!promoWindowOk(promoStart,promoEnd))throw new Error(code);
 return {promoStart,promoEnd};
}
function parseVariants(value:unknown):CatalogVariant[]{
 if(!Array.isArray(value)||value.length<1||value.length>60)throw new Error("INVALID_PRODUCT");
 const seen=new Set<string>();
 return value.map(raw=>{
  if(!raw||typeof raw!=="object")throw new Error("INVALID_PRODUCT");
  const v=raw as Record<string,unknown>;
  const storage=typeof v.storage==="string"?v.storage.trim().slice(0,50):"";
  const color=typeof v.color==="string"?v.color.trim().slice(0,50):"";
  const priceMad=Number(v.priceMad),stock=Number(v.stock);
  const compareAtPriceMad=v.compareAtPriceMad==null||v.compareAtPriceMad===""?null:Number(v.compareAtPriceMad);
  if(!storage||!color||!Number.isSafeInteger(priceMad)||priceMad<1||!Number.isSafeInteger(stock)||stock<0||
    (compareAtPriceMad!==null&&(!Number.isSafeInteger(compareAtPriceMad)||compareAtPriceMad<=priceMad)))throw new Error("INVALID_PRODUCT");
  const {promoStart,promoEnd}=parsePromoWindow(v,compareAtPriceMad,"INVALID_PRODUCT");
  const key=storage.toLocaleLowerCase()+"|"+color.toLocaleLowerCase();
  if(seen.has(key))throw new Error("INVALID_PRODUCT");seen.add(key);
  return {storage,color,priceMad,compareAtPriceMad,stock,promoStart,promoEnd};
 });
}

export type BuiltInVariant={storage:string;color:string;priceMad:number;compareAtPriceMad:number|null;stock:number;promoStart?:string|null;promoEnd?:string|null};
export type ManagedBuiltInProduct={slug:string;name:string;brand:string;category:string;image:string;price:string;oldPrice?:string;variants:BuiltInVariant[];enabled:boolean;images:string[];colorImages:Record<string,string[]>;originalImages:string[];specGroups:SpecGroup[]|null;originalSpecGroups:SpecGroup[];customized:boolean};
function parseBuiltInVariants(value:unknown):BuiltInVariant[]{
 if(!Array.isArray(value)||value.length<1||value.length>100)throw new Error("INVALID_VARIANTS");
 const seen=new Set<string>();
 return value.map(raw=>{
  if(!raw||typeof raw!=="object")throw new Error("INVALID_VARIANTS");
  const v=raw as Record<string,unknown>,storage=typeof v.storage==="string"?v.storage.trim().slice(0,80):"",color=typeof v.color==="string"?v.color.trim().slice(0,60):"";
  const priceMad=Number(v.priceMad),stock=Number(v.stock),compareAtPriceMad=v.compareAtPriceMad==null||v.compareAtPriceMad===""?null:Number(v.compareAtPriceMad);
  if(!storage||!color||!Number.isSafeInteger(priceMad)||priceMad<1||!Number.isSafeInteger(stock)||stock<0||(compareAtPriceMad!==null&&(!Number.isSafeInteger(compareAtPriceMad)||compareAtPriceMad<=priceMad)))throw new Error("INVALID_VARIANTS");
  const {promoStart,promoEnd}=parsePromoWindow(v,compareAtPriceMad,"INVALID_VARIANTS");
  const key=storage.toLowerCase()+"|"+color.toLowerCase();if(seen.has(key))throw new Error("INVALID_VARIANTS");seen.add(key);
  return {storage,color,priceMad,compareAtPriceMad,stock,promoStart,promoEnd};
 });
}
function moneyMad(value:number){return formatMad(value)}
function defaultVariants(slug:string):BuiltInVariant[]{
 const p=storeProducts[slug],priceMad=Number(p.price.replace(/[^0-9]/g,""))||1,compareAt=Number(p.oldPrice?.replace(/[^0-9]/g,""))||null;
 return p.variants.flatMap(storage=>p.colors.map(color=>({storage,color,priceMad,compareAtPriceMad:compareAt&&compareAt>priceMad?compareAt:null,stock:0})));
}
// raw: true keeps the prices exactly as typed in the admin; otherwise a promotion outside its dates is already switched off.
export async function listManagedBuiltIns(opts:{raw?:boolean}={}):Promise<ManagedBuiltInProduct[]>{
 await catalogSchema();
 const rows=await db().query('SELECT slug,price_mad AS "priceMad",stock,enabled,variants,images,specs,spec_groups AS "specGroups",color_images AS "colorImages" FROM lhawta_catalog_overrides') as Array<{slug:string;priceMad:number;stock:number;enabled:boolean;variants:BuiltInVariant[];images:unknown;specs:unknown;specGroups:unknown;colorImages:unknown}>;
 const bySlug=new Map(rows.map(r=>[r.slug,r]));
 return Object.values(storeProducts).map(p=>{
  const saved=bySlug.get(p.slug),stored=saved?.variants?.length?saved.variants:defaultVariants(p.slug),variants=opts.raw?stored:stored.map(v=>applyPromo(v));
  const lowest=variants.reduce((a,b)=>a.priceMad<=b.priceMad?a:b);
  const compareAt=lowest.compareAtPriceMad;
  return {slug:p.slug,name:p.name,brand:p.brand,category:p.category,image:p.gallery[0],price:moneyMad(lowest.priceMad),oldPrice:compareAt&&compareAt>lowest.priceMad?moneyMad(compareAt):undefined,variants,enabled:saved?.enabled??true,images:Array.isArray(saved?.images)?(saved.images as unknown[]).filter((item):item is string=>typeof item==="string"):[],originalImages:[0,1,2,3].map(view=>"/api/product-image/"+p.slug+"?view="+view+"&source=original"),colorImages:cleanColorImages(saved?.colorImages),specGroups:savedSpecGroups(saved),originalSpecGroups:cleanSpecGroups(p.specs),customized:Boolean(saved?.variants?.length)};
 });
}
// Specs of a built-in product: the original sheet, or the sections saved in the admin (null = original).
// Older saves kept a flat "Label : value" list in the specs column; it still shows up as one section.
function savedSpecGroups(row:{specs?:unknown;specGroups?:unknown}|undefined|null):SpecGroup[]|null{
 if(!row)return null;
 const groups=cleanSpecGroups(row.specGroups);
 if(groups.length)return groups;
 const legacy=groupsFromFlat(row.specs);
 return legacy.length?legacy:null;
}
export async function saveBuiltInSpecs(slug:string,raw:unknown){
 const p=storeProducts[slug];if(!p||!Array.isArray(raw))throw new Error("INVALID_SPECS");
 const groups=cleanSpecGroups(raw),priceMad=Number(p.price.replace(/[^0-9]/g,""))||1;
 await catalogSchema();
 await db().query("INSERT INTO lhawta_catalog_overrides(slug,price_mad,stock,enabled,variants,spec_groups,specs) VALUES($1,$2,0,true,'[]'::jsonb,$3::jsonb,NULL) ON CONFLICT(slug) DO UPDATE SET spec_groups=EXCLUDED.spec_groups,specs=NULL,updated_at=now()",[slug,priceMad,groups.length?JSON.stringify(groups):null]);
}
export async function findBuiltInSpecGroups(slug:string):Promise<SpecGroup[]|null>{
 await catalogSchema();
 const rows=await db().query('SELECT specs,spec_groups AS "specGroups" FROM lhawta_catalog_overrides WHERE slug=$1 LIMIT 1',[slug]) as Array<{specs:unknown;specGroups:unknown}>;
 return savedSpecGroups(rows[0]);
}
// Images chosen in the admin for a built-in product: https links (uploaded files) or a reference to one of the original manufacturer images.
const ORIGINAL_IMAGE_RE=/^\/api\/product-image\/([a-z0-9-]+)\?view=([0-3])&source=original$/;
function parseBuiltInImages(slug:string,value:unknown):string[]{
 if(!Array.isArray(value)||value.length>8)throw new Error("INVALID_IMAGES");
 return value.map(raw=>{
  const url=typeof raw==="string"?raw.trim().slice(0,2000):"",original=ORIGINAL_IMAGE_RE.exec(url);
  if(/^https:\/\//i.test(url)||(original&&original[1]===slug))return url;
  throw new Error("INVALID_IMAGES");
 });
}
// An empty list means "back to the original images". Photos per colour are only touched when they are sent.
export async function saveBuiltInImages(slug:string,rawImages:unknown,rawColorImages?:unknown){
 const p=storeProducts[slug];if(!p)throw new Error("INVALID_IMAGES");
 const images=parseBuiltInImages(slug,rawImages),priceMad=Number(p.price.replace(/[^0-9]/g,""))||1;
 await catalogSchema();
 if(rawColorImages===undefined){
  await db().query("INSERT INTO lhawta_catalog_overrides(slug,price_mad,stock,enabled,variants,images) VALUES($1,$2,0,true,'[]'::jsonb,$3::jsonb) ON CONFLICT(slug) DO UPDATE SET images=EXCLUDED.images,updated_at=now()",[slug,priceMad,JSON.stringify(images)]);
  return;
 }
 const saved=await db().query("SELECT variants FROM lhawta_catalog_overrides WHERE slug=$1 LIMIT 1",[slug]) as Array<{variants:unknown}>;
 const colors=new Set<string>(p.colors);
 if(Array.isArray(saved[0]?.variants))for(const v of saved[0].variants as Array<{color?:unknown}>)if(typeof v.color==="string")colors.add(v.color);
 const colorImages=cleanColorImages(rawColorImages,[...colors]);
 await db().query("INSERT INTO lhawta_catalog_overrides(slug,price_mad,stock,enabled,variants,images,color_images) VALUES($1,$2,0,true,'[]'::jsonb,$3::jsonb,$4::jsonb) ON CONFLICT(slug) DO UPDATE SET images=EXCLUDED.images,color_images=EXCLUDED.color_images,updated_at=now()",[slug,priceMad,JSON.stringify(images),JSON.stringify(colorImages)]);
}
export async function findBuiltInMedia(slug:string):Promise<{images:string[];colorImages:Record<string,string[]>}>{
 await catalogSchema();
 const rows=await db().query('SELECT images,color_images AS "colorImages" FROM lhawta_catalog_overrides WHERE slug=$1 LIMIT 1',[slug]) as Array<{images:unknown;colorImages:unknown}>;
 const images=rows[0]?.images;
 return {images:Array.isArray(images)?images.filter((item):item is string=>typeof item==="string"):[],colorImages:cleanColorImages(rows[0]?.colorImages)};
}
export async function findBuiltInImages(slug:string):Promise<string[]>{
 await catalogSchema();
 const rows=await db().query("SELECT images FROM lhawta_catalog_overrides WHERE slug=$1 LIMIT 1",[slug]) as Array<{images:unknown}>;
 const images=rows[0]?.images;return Array.isArray(images)?images.filter((item):item is string=>typeof item==="string"):[];
}
export async function saveBuiltInVariants(slug:string,rawVariants:unknown,enabled:boolean){
 const p=storeProducts[slug];if(!p||typeof enabled!=="boolean")throw new Error("INVALID_CATALOG_UPDATE");
 const variants=parseBuiltInVariants(rawVariants),priceMad=Math.min(...variants.map(v=>v.priceMad)),stock=variants.reduce((n,v)=>n+v.stock,0);
 await catalogSchema();
 await db().query("INSERT INTO lhawta_catalog_overrides(slug,price_mad,stock,enabled,variants) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(slug) DO UPDATE SET price_mad=EXCLUDED.price_mad,stock=EXCLUDED.stock,enabled=EXCLUDED.enabled,variants=EXCLUDED.variants,updated_at=now()",[slug,priceMad,stock,enabled,JSON.stringify(variants)]);
}
export async function findBuiltInOverride(slug:string){
 await catalogSchema();const rows=await db().query('SELECT price_mad AS "priceMad",stock,enabled,variants FROM lhawta_catalog_overrides WHERE slug=$1 LIMIT 1',[slug]) as Array<{priceMad:number;stock:number;enabled:boolean;variants:BuiltInVariant[]}>;
 const row=rows[0];if(!row)return null;
 return {...row,variants:Array.isArray(row.variants)?row.variants.map(v=>applyPromo(v)):row.variants};
}

export async function listCustomProducts(opts:{raw?:boolean}={}):Promise<CustomCatalogProduct[]>{
 await catalogSchema();
 const rows=await db().query('SELECT slug,category_slug AS "categorySlug",brand,name,image,images,price_mad AS "priceMad",badge,specs,spec_groups AS "specGroups",color_images AS "colorImages",stock,variants,created_at::text AS "createdAt" FROM lhawta_custom_products WHERE enabled=true ORDER BY created_at DESC') as Array<Record<string,unknown>>;
 return rows.map(row=>{
  const categorySlug=String(row.categorySlug),category=catalogs[categorySlug];
  const storedVariants=Array.isArray(row.variants)?row.variants as CatalogVariant[]:[];
  const variants=opts.raw?storedVariants:storedVariants.map(v=>applyPromo(v));
  const storedImages=Array.isArray(row.images)?row.images.filter((item):item is string=>typeof item==="string"&&/^https:\/\//i.test(item)):[];
  const images=storedImages.length?storedImages:[String(row.image)];
  const cheapest=variants.length?variants.reduce((a,b)=>a.priceMad<=b.priceMad?a:b):null;
  const priceMad=cheapest?.priceMad??Number(row.priceMad);
  const compareAt=cheapest?.compareAtPriceMad;
  const sale=typeof compareAt==="number"&&compareAt>priceMad;
  const money=(v:number)=>moneyMad(v);
  return {brand:String(row.brand),name:String(row.name),image:images[0]||String(row.image),images,price:money(priceMad),old:sale?money(compareAt):undefined,rating:"Nouveau",specs:Array.isArray(row.specs)?row.specs as string[]:[],specGroups:savedSpecGroups(row)||[],colorImages:cleanColorImages(row.colorImages),badge:row.badge?String(row.badge):sale?"Promo":undefined,stock:Number(row.stock)>0,variants,categorySlug,categoryTitle:category?.title||categorySlug,detailSlug:undefined,productSlug:String(row.slug),createdAt:String(row.createdAt),stockCount:Number(row.stock)} as CustomCatalogProduct;
 });
}
function parseCustomInput(input:Record<string,unknown>){
 const categorySlug=typeof input.categorySlug==="string"?input.categorySlug:"",category=catalogs[categorySlug];
 const brand=typeof input.brand==="string"?input.brand.trim().slice(0,80):"";
 const name=typeof input.name==="string"?input.name.trim().slice(0,120):"";
 const rawImages=Array.isArray(input.images)?input.images:[];
 if(rawImages.length>8)throw new Error("INVALID_PRODUCT");
 const images=(rawImages.length?rawImages:[input.image]).map(value=>typeof value==="string"?value.trim().slice(0,2000):"");
 const image=images[0]||"";
 const badge=typeof input.badge==="string"?input.badge.trim().slice(0,40):"";
 const variants=parseVariants(input.variants);
 // Sections are the source of truth; the flat list (used on product cards) is derived from them.
 const specGroups=Array.isArray(input.specGroups)?cleanSpecGroups(input.specGroups):groupsFromFlat(input.specs);
 const specs=flattenSpecGroups(specGroups);
 const colorImages=cleanColorImages(input.colorImages,variants.map(v=>v.color));
 if(!category||brand.length<1||name.length<2||images.length<1||images.length>8||images.some(value=>!/^https:\/\//i.test(value))||specs.length>8)throw new Error("INVALID_PRODUCT");
 return {categorySlug,brand,name,images,image,badge,specs,specGroups,colorImages,variants};
}
export async function createCustomProduct(input:Record<string,unknown>){
 const {categorySlug,brand,name,images,image,badge,specs,specGroups,colorImages,variants}=parseCustomInput(input);
 const base=safeSlug(categorySlug+"-"+name);if(base.length<2)throw new Error("INVALID_SLUG");
 const slug=base,priceMad=Math.min(...variants.map(v=>v.priceMad)),stock=variants.reduce((sum,v)=>sum+v.stock,0);
 await catalogSchema();
 await db().query("DELETE FROM lhawta_custom_products WHERE slug=$1 AND deleted_at IS NOT NULL",[slug]);
 const rows=await db().query("INSERT INTO lhawta_custom_products(slug,category_slug,brand,name,image,images,price_mad,badge,specs,stock,variants,spec_groups,color_images) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9::jsonb,$10,$11::jsonb,$12::jsonb,$13::jsonb) ON CONFLICT(slug) DO NOTHING RETURNING slug",[slug,categorySlug,brand,name,image,JSON.stringify(images),priceMad,badge||null,JSON.stringify(specs),stock,JSON.stringify(variants),JSON.stringify(specGroups),JSON.stringify(colorImages)]) as Array<{slug:string}>;
 if(!rows.length)throw new Error("PRODUCT_EXISTS");return slug;
}
export async function updateCustomProduct(slug:string,input:Record<string,unknown>){
 if(!slug)throw new Error("PRODUCT_NOT_FOUND");
 const {categorySlug,brand,name,images,image,badge,specs,specGroups,colorImages,variants}=parseCustomInput(input);
 const priceMad=Math.min(...variants.map(v=>v.priceMad)),stock=variants.reduce((sum,v)=>sum+v.stock,0);
 await catalogSchema();
 const rows=await db().query("UPDATE lhawta_custom_products SET category_slug=$2,brand=$3,name=$4,image=$5,images=$6::jsonb,price_mad=$7,badge=$8,specs=$9::jsonb,stock=$10,variants=$11::jsonb,spec_groups=$12::jsonb,color_images=$13::jsonb WHERE slug=$1 RETURNING slug",[slug,categorySlug,brand,name,image,JSON.stringify(images),priceMad,badge||null,JSON.stringify(specs),stock,JSON.stringify(variants),JSON.stringify(specGroups),JSON.stringify(colorImages)]) as Array<{slug:string}>;
 if(!rows.length)throw new Error("PRODUCT_NOT_FOUND");
}
export type StockItem={slug:string;variant:string;color:string;quantity:number};
type StockVariant={storage:string;color:string;priceMad:number;compareAtPriceMad:number|null;stock:number};
async function adjustOneItem(item:StockItem,delta:number):Promise<"done"|"skip"|"retry">{
 const sql=db(),builtIn=Boolean(storeProducts[item.slug]);
 const table=builtIn?"lhawta_catalog_overrides":"lhawta_custom_products";
 const rows=await sql.query("SELECT variants,stock FROM "+table+" WHERE slug=$1 LIMIT 1",[item.slug]) as Array<{variants:unknown;stock:number}>;
 const row=rows[0];if(!row)return "skip";
 const variants=Array.isArray(row.variants)?row.variants as StockVariant[]:[];
 if(!variants.length){
  if(builtIn)return "skip";
  const updated=await sql.query("UPDATE lhawta_custom_products SET stock=stock+$2::int WHERE slug=$1 AND stock+$2::int>=0 RETURNING slug",[item.slug,delta]) as Array<{slug:string}>;
  if(!updated.length)throw new Error("PRODUCT_OUT_OF_STOCK");
  return "done";
 }
 const index=variants.findIndex(v=>v.storage===item.variant&&v.color===item.color);
 if(index<0)return "skip";
 const nextStock=Number(variants[index].stock)+delta;
 if(nextStock<0)throw new Error("PRODUCT_OUT_OF_STOCK");
 const next=variants.map((v,i)=>i===index?{...v,stock:nextStock}:v);
 const total=next.reduce((sum,v)=>sum+Number(v.stock),0);
 // Compare-and-swap on the variants JSON: if another order changed it meanwhile, nothing is written and the caller retries.
 const updated=await sql.query("UPDATE "+table+" SET variants=$3::jsonb,stock=$4::int"+(builtIn?",updated_at=now()":"")+" WHERE slug=$1 AND variants=$2::jsonb RETURNING slug",[item.slug,JSON.stringify(variants),JSON.stringify(next),total]) as Array<{slug:string}>;
 return updated.length?"done":"retry";
}
async function applyWithRetry(item:StockItem,delta:number){
 for(let attempt=0;attempt<5;attempt++){const state=await adjustOneItem(item,delta);if(state!=="retry")return state}
 throw new Error("STOCK_CONFLICT");
}
// direction -1 reserves stock for an order, +1 gives it back. All-or-nothing: a failure undoes what was already applied.
export async function adjustStock(items:StockItem[],direction:1|-1){
 await catalogSchema();
 const applied:StockItem[]=[];
 try{
  for(const item of items){
   if(await applyWithRetry(item,direction*item.quantity)==="done")applied.push(item);
  }
 }catch(error){
  for(const item of applied.reverse()){try{await applyWithRetry(item,-direction*item.quantity)}catch(rollbackError){console.error("[LHAWTA stock rollback]",rollbackError)}}
  throw error;
 }
}
export async function listReferencedImageUrls(){
 await catalogSchema();
 const rows=await db().query('SELECT image,images,color_images AS "colorImages" FROM lhawta_custom_products') as Array<{image:string|null;images:unknown;colorImages:unknown}>;
 const urls=new Set<string>();
 for(const row of rows){if(row.image)urls.add(row.image);if(Array.isArray(row.images))for(const item of row.images)if(typeof item==="string")urls.add(item);for(const url of allColorImageUrls(row.colorImages))urls.add(url);}
 // Photos chosen for built-in products are in use too: the cleanup must never delete them.
 const overrides=await db().query("SELECT images,color_images AS \"colorImages\" FROM lhawta_catalog_overrides") as Array<{images:unknown;colorImages:unknown}>;
 for(const row of overrides){if(Array.isArray(row.images))for(const item of row.images)if(typeof item==="string")urls.add(item);for(const url of allColorImageUrls(row.colorImages))urls.add(url)}
 return urls;
}
export type TrashedProduct={slug:string;brand:string;name:string;image:string;deletedAt:string};
export async function deleteCustomProduct(slug:string){
 await catalogSchema();const rows=await db().query("UPDATE lhawta_custom_products SET deleted_at=now(),enabled=false WHERE slug=$1 AND deleted_at IS NULL RETURNING slug",[slug]) as Array<{slug:string}>;return Boolean(rows.length);
}
export async function listTrashedCustomProducts():Promise<TrashedProduct[]>{
 await catalogSchema();
 await db().query("DELETE FROM lhawta_custom_products WHERE deleted_at IS NOT NULL AND deleted_at<now()-interval '30 days'");
 return await db().query('SELECT slug,brand,name,image,deleted_at::text AS "deletedAt" FROM lhawta_custom_products WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC') as TrashedProduct[];
}
export async function restoreCustomProduct(slug:string){
 await catalogSchema();const rows=await db().query("UPDATE lhawta_custom_products SET deleted_at=NULL,enabled=true WHERE slug=$1 AND deleted_at IS NOT NULL RETURNING slug",[slug]) as Array<{slug:string}>;return Boolean(rows.length);
}
export async function purgeCustomProduct(slug:string){
 await catalogSchema();const rows=await db().query("DELETE FROM lhawta_custom_products WHERE slug=$1 AND deleted_at IS NOT NULL RETURNING slug",[slug]) as Array<{slug:string}>;return Boolean(rows.length);
}
export async function listDisabledBuiltInSlugs(){await catalogSchema();const rows=await db().query("SELECT slug FROM lhawta_catalog_overrides WHERE enabled=false") as Array<{slug:string}>;return rows.map(row=>row.slug);}
export async function getCustomProductBySlug(slug:string){return (await listCustomProducts()).find(product=>product.productSlug===slug)||null;}
export async function findCustomProductForOrder(slug:string){
 await catalogSchema();
 const rows=await db().query('SELECT slug,brand,name,category_slug AS category,price_mad AS "priceMad",stock,enabled,variants FROM lhawta_custom_products WHERE slug=$1 LIMIT 1',[slug]) as Array<{slug:string;brand:string;name:string;category:string;priceMad:number;stock:number;enabled:boolean;variants:CatalogVariant[]}>;
 const row=rows[0];if(!row)return null;
 return {...row,variants:Array.isArray(row.variants)?row.variants.map(v=>applyPromo(v)):row.variants};
}
