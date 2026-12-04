"use client";
import {upload} from "@vercel/blob/client";

// Product photos go straight from the browser to Vercel Blob; /api/admin/upload only hands out a short-lived token to admins.
export const MAX_IMAGE_BYTES=25*1024*1024;
const TYPES:Record<string,string>={jpg:"image/jpeg",jpeg:"image/jpeg",png:"image/png",webp:"image/webp",avif:"image/avif"};
const ALLOWED=new Set(Object.values(TYPES));

// Some systems send an empty type for .webp/.avif files: fall back to the extension.
export function imageTypeOf(file:File){
 if(ALLOWED.has(file.type))return file.type;
 const ext=file.name.split(".").pop()?.toLowerCase()||"";
 return file.type===""||file.type==="application/octet-stream"?TYPES[ext]||"":"";
}

// Returns a plain-language reason when a file cannot be used, otherwise null.
export function checkImages(files:File[]):string|null{
 for(const file of files){
  if(/heic|heif/i.test(file.type)||/\.(heic|heif)$/i.test(file.name))return "« "+file.name+" » est au format HEIC (photo iPhone). Exportez-la en JPG, ou réglez l’appareil photo sur « Le plus compatible », puis réessayez.";
  if(!imageTypeOf(file))return "« "+file.name+" » n’est pas pris en charge. Utilisez JPG, PNG, WEBP ou AVIF.";
  if(file.size===0)return "« "+file.name+" » est vide.";
  if(file.size>MAX_IMAGE_BYTES)return "« "+file.name+" » pèse "+Math.round(file.size/1048576)+" Mo : 25 Mo maximum par image.";
 }
 return null;
}

async function preflight(){
 let res:Response;
 try{res=await fetch("/api/admin/upload",{cache:"no-store"})}catch{throw new Error("Connexion impossible. Vérifiez votre réseau puis réessayez.")}
 if(res.status===401)throw new Error("Votre session administrateur a expiré. Rechargez la page et reconnectez-vous, puis réessayez.");
 const data=await res.json().catch(()=>null) as {ok?:boolean;reason?:string}|null;
 if(data&&data.ok===false&&data.reason==="storage")throw new Error("Le stockage des images n’est pas branché sur le serveur : ajoutez le Blob Storage au projet Vercel (variable BLOB_READ_WRITE_TOKEN), puis redéployez.");
}

export async function uploadImages(files:File[],onProgress?:(done:number,total:number)=>void):Promise<string[]>{
 await preflight();
 const urls:string[]=[];
 for(let i=0;i<files.length;i++){
  const file=files[i],safeName=file.name.replace(/[^A-Za-z0-9._-]/g,"-").slice(-100)||"product-image";
  try{
   const blob=await upload("products/"+crypto.randomUUID()+"-"+safeName,file,{access:"public",handleUploadUrl:"/api/admin/upload",contentType:imageTypeOf(file)});
   urls.push(blob.url);onProgress?.(i+1,files.length);
  }catch(error){
   const message=error instanceof Error?error.message:"";
   if(/client token/i.test(message))throw new Error("Le serveur a refusé le téléversement de « "+file.name+" ». Rechargez la page, reconnectez-vous en administrateur, puis réessayez.");
   throw new Error("Échec du téléversement de « "+file.name+" »"+(message?" : "+message.replace(/^Vercel Blob:\s*/i,""):". Vérifiez votre connexion puis réessayez."));
  }
 }
 return urls;
}
