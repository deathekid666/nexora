// One price format for the whole shop: "13 999 DH" (plain space), the same as the built-in product prices.
// The fr-MA locale would print "13.999", which made the same shop show two different styles.
export function formatMad(value:number){
  return new Intl.NumberFormat("fr-FR").format(value).replace(/[  ]/g," ")+" DH";
}
