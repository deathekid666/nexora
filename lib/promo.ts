// Promotions are set per option: "priceMad" is the promotional price, "compareAtPriceMad" the normal price crossed out.
// Optional dates limit the promotion. Outside the window the normal price applies again, so nothing stays discounted by mistake.
export type PromoFields={priceMad:number;compareAtPriceMad?:number|null;promoStart?:string|null;promoEnd?:string|null};
export const PROMO_TIMEZONE="Africa/Casablanca";
const DATE_RE=/^\d{4}-\d{2}-\d{2}$/;

export function todayInMorocco(now=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:PROMO_TIMEZONE}).format(now)}
export function parsePromoDate(value:unknown):string|null{
 if(value==null||value==="")return null;
 if(typeof value!=="string"||!DATE_RE.test(value))throw new Error("INVALID_PROMO_DATE");
 const d=new Date(value+"T00:00:00Z");
 if(Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==value)throw new Error("INVALID_PROMO_DATE");
 return value;
}
export function promoWindowOk(start:string|null,end:string|null){return !(start&&end&&end<start)}
export function promoStatus(v:PromoFields,today=todayInMorocco()):"none"|"active"|"scheduled"|"ended"{
 if(!v.compareAtPriceMad||v.compareAtPriceMad<=v.priceMad)return "none";
 if(v.promoStart&&today<v.promoStart)return "scheduled";
 if(v.promoEnd&&today>v.promoEnd)return "ended";
 return "active";
}
// Public view of an option: the price a customer pays today.
export function applyPromo<T extends PromoFields>(v:T,today=todayInMorocco()):T{
 const status=promoStatus(v,today);
 if(status==="none"||status==="active")return {...v,promoStart:v.promoStart??null,promoEnd:v.promoEnd??null};
 return {...v,priceMad:v.compareAtPriceMad as number,compareAtPriceMad:null,promoStart:null,promoEnd:null};
}
export function discountPercent(price:number,compareAt:number|null|undefined){
 return compareAt&&compareAt>price&&price>0?Math.round((1-price/compareAt)*100):0;
}
// Old price that gives the wished discount for a given promotional price.
export function compareAtFromPercent(price:number,percent:number){
 return Math.round(price/(1-percent/100));
}
export function formatPromoDate(value:string){
 return new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(value+"T00:00:00Z"));
}
