import {redirect} from "next/navigation";
import {currentAdminCustomer} from "@/lib/customer-auth";
import CatalogAdminClient from "@/components/CatalogAdminClient";
// Self-hosted fonts: Barlow Condensed for titles and prices, IBM Plex Sans for everything else.
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-500.css";
import "@fontsource/ibm-plex-sans/latin-600.css";

export const dynamic="force-dynamic";
export const metadata={title:"Catalogue | LHAWTA Admin",robots:{index:false,follow:false}};

export default async function Page(){
  if(!await currentAdminCustomer())redirect("/login");
  return <CatalogAdminClient/>;
}
