"use client";
import {useEffect,useMemo,useRef,useState,type ChangeEvent,type FormEvent} from "react";
import {ArrowDown,ArrowUp,ImagePlus,Images,Plus,Trash2,Wand2,X} from "lucide-react";
import {checkImages,uploadImages} from "@/lib/image-upload";
import {catalogs,type CatalogVariant} from "@/lib/category-catalogs";
import {SPEC_LIMITS,cleanSpecGroups,colorKey,groupsFromFlat,sameSpecGroups,type SpecGroup,type SpecRow} from "@/lib/product-content";
import {colorSwatch} from "@/lib/color-swatch";
import {bestColorFor,dominantColor,type RGB} from "@/lib/image-color";
import StoreHeader from "@/components/StoreHeader";
import {compareAtFromPercent,discountPercent,formatPromoDate,promoStatus} from "@/lib/promo";
import styles from "@/app/admin/catalog/catalog-admin.module.css";
// Starting points per category: sections with titled rows and an example in each value box.
const T=(title:string,rows:[string,string][])=>({title,rows});
const TEMPLATE_GROUPS:Record<string,{title:string;rows:[string,string][]}[]>={
 smartphones:[T("Écran et design",[["Écran","6,7″ AMOLED 120 Hz"],["Dimensions","162 × 77 × 8 mm"]]),T("Performances",[["Processeur","Snapdragon 8 Gen 3"],["Mémoire RAM","12 Go"],["Système","Android 15"]]),T("Photo",[["Appareil photo","200 MP + 12 MP + 10 MP"],["Caméra selfie","12 MP"]]),T("Batterie et réseau",[["Batterie","5 000 mAh"],["Charge","45 W"],["Réseau","5G"]])],
 tablettes:[T("Écran",[["Écran","11″ LCD 120 Hz"]]),T("Performances",[["Processeur","Snapdragon 8 Gen 3"],["Mémoire RAM","8 Go"],["Système","Android 15"]]),T("Batterie et connexion",[["Batterie","8 000 mAh"],["Connectivité","Wi-Fi 6 + 5G"]])],
 "tv-home":[T("Image",[["Taille de l’écran","55″"],["Résolution","4K UHD"],["Technologie","QLED"],["Fréquence","120 Hz"]]),T("Smart TV et connectique",[["Système","Google TV"],["Connectique","4 HDMI, 2 USB"]])],
 gaming:[T("Console",[["Plateforme","PlayStation 5"],["Processeur","AMD Zen 2"],["Stockage","1 To SSD"]]),T("Image et accessoires",[["Résolution","Jusqu’à 4K 120 Hz"],["Manettes","1 manette DualSense"],["Contenu","Console + câbles"]])],
 audio:[T("Son",[["Type","Écouteurs sans fil"],["Réduction de bruit","Active (ANC)"],["Connexion","Bluetooth 5.3"]]),T("Autonomie et usage",[["Autonomie","30 h avec le boîtier"],["Charge","USB-C"],["Résistance","IPX4"]])],
 wearables:[T("Écran et capteurs",[["Écran","1,9″ AMOLED"],["Capteurs","Cardio, SpO2, GPS"]]),T("Autonomie et usage",[["Autonomie","Jusqu’à 18 h"],["Résistance","5 ATM"],["Compatibilité","Android et iOS"],["Connexion","Bluetooth, Wi-Fi"]])],
 informatique:[T("Performances",[["Processeur","Intel Core i7"],["Mémoire RAM","16 Go"],["Stockage","512 Go SSD"],["Carte graphique","RTX 4060"]]),T("Écran et système",[["Écran","15,6″ Full HD IPS"],["Système","Windows 11"]])],
 accessoires:[T("Produit",[["Type","Chargeur rapide"],["Compatibilité","iPhone et Android"],["Puissance","65 W"]]),T("Détails",[["Connectique","USB-C"],["Matière","Silicone"],["Contenu","1 produit + câble"]])],
};
const templateGroups=(slug:string):SpecGroup[]=>(TEMPLATE_GROUPS[slug]||TEMPLATE_GROUPS.smartphones).map(g=>({title:g.title,rows:g.rows.map(([label])=>({label,value:""}))}));
const hintFor=(slug:string,label:string)=>(TEMPLATE_GROUPS[slug]||[]).flatMap(g=>g.rows).find(([l])=>l===label)?.[1]||"Valeur";
const isBlankSpecs=(groups:SpecGroup[])=>groups.every(g=>g.rows.every(r=>!r.value.trim()));
// What the form shows for an existing product: its sections, or its old flat list, or the category template.
function groupsForEdit(groups:SpecGroup[]|undefined,flat:string[]|undefined,slug:string):SpecGroup[]{
 if(groups&&groups.length)return groups.map(g=>({title:g.title,rows:g.rows.map(r=>({...r}))}));
 const old=groupsFromFlat(flat);
 return old.length?old:templateGroups(slug);
}
function SpecGroupsEditor({groups,setGroups,slug,resetLabel,onReset,labelId}:{groups:SpecGroup[];setGroups:(fn:(groups:SpecGroup[])=>SpecGroup[])=>void;slug:string;resetLabel:string;onReset:()=>void;labelId:string}){
 const patchGroup=(gi:number,fn:(g:SpecGroup)=>SpecGroup)=>setGroups(list=>list.map((g,i)=>i===gi?fn(g):g));
 const patchRow=(gi:number,ri:number,change:Partial<SpecRow>)=>patchGroup(gi,g=>({...g,rows:g.rows.map((r,j)=>j===ri?{...r,...change}:r)}));
 return <>
  <div className={styles.specGroups} role="group" aria-labelledby={labelId}>{groups.map((g,gi)=><section className={styles.specGroup} key={gi}>
   <div className={styles.specGroupHead}>
    <input className={styles.specGroupTitle} aria-label={"Titre de la section "+(gi+1)} maxLength={SPEC_LIMITS.title} placeholder="Titre de la section, ex. Écran" value={g.title} onChange={e=>patchGroup(gi,x=>({...x,title:e.target.value}))}/>
    <button type="button" className={styles.imageIconButton} aria-label={"Supprimer la section "+(g.title||gi+1)} title="Supprimer la section" onClick={()=>setGroups(list=>list.filter((_,i)=>i!==gi))}><Trash2 size={15}/></button>
   </div>
   <div className={styles.specRows}>{g.rows.map((row,ri)=><div className={styles.specRow} key={ri}>
    <input className={styles.specName} aria-label={"Titre de la ligne "+(ri+1)+", section "+(gi+1)} maxLength={SPEC_LIMITS.label} placeholder="Titre" value={row.label} onChange={e=>patchRow(gi,ri,{label:e.target.value})}/>
    <input className={styles.specValue} aria-label={"Valeur de la ligne "+(ri+1)+", section "+(gi+1)} maxLength={SPEC_LIMITS.value} placeholder={"Ex. "+hintFor(slug,row.label)} value={row.value} onChange={e=>patchRow(gi,ri,{value:e.target.value})}/>
    <button type="button" className={styles.imageIconButton} aria-label={"Retirer la ligne "+(ri+1)+", section "+(gi+1)} title="Retirer la ligne" onClick={()=>patchGroup(gi,x=>({...x,rows:x.rows.filter((_,j)=>j!==ri)}))}><X size={15}/></button>
   </div>)}</div>
   <div className={styles.specsActions}><button type="button" className={styles.secondaryButton} disabled={g.rows.length>=SPEC_LIMITS.rows} onClick={()=>patchGroup(gi,x=>({...x,rows:[...x.rows,{label:"",value:""}]}))}><Plus size={15}/>Ajouter une ligne</button></div>
  </section>)}</div>
  <div className={styles.specsActions}><button type="button" className={styles.secondaryButton} disabled={groups.length>=SPEC_LIMITS.groups} onClick={()=>setGroups(list=>[...list,{title:"",rows:[{label:"",value:""},{label:"",value:""}]}])}><Plus size={15}/>Ajouter une section</button><button type="button" className={styles.secondaryButton} onClick={onReset}>{resetLabel}</button><span>{groups.length}/{SPEC_LIMITS.groups} sections</span></div>
 </>;
}
// Photos per colour: the product page switches to these when a customer picks the colour.
type ColorMap=Record<string,string[]>;
const uniqueColors=(list:{color:string}[])=>{const seen=new Set<string>(),out:string[]=[];for(const v of list){const c=v.color.trim(),k=colorKey(c);if(c&&!seen.has(k)){seen.add(k);out.push(c)}}return out};
const colorList=(map:ColorMap,color:string)=>Object.entries(map).find(([k])=>colorKey(k)===colorKey(color))?.[1]||[];
const colorSet=(map:ColorMap,color:string,urls:string[])=>{const next:ColorMap={};for(const [k,v] of Object.entries(map))if(colorKey(k)!==colorKey(color))next[k]=v;if(urls.length)next[color]=urls;return next};
const colorAdd=(map:ColorMap,color:string,urls:string[])=>colorSet(map,color,[...colorList(map,color),...urls].slice(0,8));
const colorRemove=(map:ColorMap,color:string,index:number)=>colorSet(map,color,colorList(map,color).filter((_,i)=>i!==index));
const colorFirst=(map:ColorMap,color:string,index:number)=>{const list=colorList(map,color);return colorSet(map,color,[list[index],...list.filter((_,i)=>i!==index)])};
const colorsOnly=(map:ColorMap,colors:string[])=>{let next:ColorMap={};for(const c of colors){const list=colorList(map,c);if(list.length)next=colorSet(next,c,list)}return next};
function ColorPhotos({colors,map,pool,busy,onAdd,onPick,onRemove,onFirst}:{colors:string[];map:ColorMap;pool:string[];busy:boolean;onAdd:(color:string,count:number)=>void;onPick:(color:string,urls:string[])=>void;onRemove:(color:string,index:number)=>void;onFirst:(color:string,index:number)=>void}){
 const [openColor,setOpenColor]=useState<string|null>(null),[tones,setTones]=useState<Record<string,RGB|null>>({}),[autoNote,setAutoNote]=useState("");
 const choices=useMemo(()=>[...new Set(pool.filter(Boolean))],[pool]);
 useEffect(()=>{
  let live=true;
  choices.forEach(url=>dominantColor(url).then(tone=>{if(live)setTones(cur=>url in cur?cur:{...cur,[url]:tone})}));
  return()=>{live=false};
 },[choices]);
 if(!colors.length)return <p className={styles.specsHelp}>Ajoutez d’abord une couleur dans « Options et prix » : elle apparaît ici.</p>;
 const guess=(url:string)=>bestColorFor(tones[url],colors);
 const autoLink=()=>{
  let linked=0;
  for(const color of colors){
   if(colorList(map,color).length)continue;
   const urls=choices.filter(url=>guess(url)===color);
   if(urls.length){onPick(color,urls);linked+=urls.length}
  }
  setAutoNote(linked?linked+" photo"+(linked>1?"s":"")+" associée"+(linked>1?"s":"")+" automatiquement. Vérifiez puis enregistrez.":"Aucune correspondance sûre : choisissez les photos à la main.");
 };
 const analysed=choices.length>0&&choices.every(url=>url in tones);
 return <div className={styles.colorPhotos}>
  {choices.length>0&&<div className={styles.autoLink}><button type="button" className={styles.secondaryButton} disabled={busy||!analysed} onClick={autoLink}><Wand2 size={16}/>{analysed?"Associer automatiquement":"Analyse des couleurs…"}</button><span role="status">{autoNote||"Reconnaît la couleur de chaque photo et la range dans la bonne couleur."}</span></div>}
  {colors.map(color=>{const urls=colorList(map,color),swatch=colorSwatch(color),open=openColor===color,free=choices.filter(u=>!urls.includes(u)).sort((x,y)=>Number(guess(y)===color)-Number(guess(x)===color));return <article className={styles.colorCard} key={color}>
  <div className={styles.colorHead}>{swatch&&<span className={styles.colorDot} style={{background:swatch}} aria-hidden="true"/>}<strong>{color}</strong><span>{urls.length?urls.length+" photo"+(urls.length>1?"s":""):"Photos générales du produit"}</span>{free.length>0&&<button type="button" className={styles.secondaryButton} aria-expanded={open} disabled={busy} onClick={()=>setOpenColor(open?null:color)}><Images size={16}/>Choisir parmi les photos du produit</button>}<button type="button" className={styles.secondaryButton} disabled={busy||urls.length>=8} onClick={()=>onAdd(color,urls.length)}><ImagePlus size={15}/>Ajouter</button></div>
  {open&&<div className={styles.pickGrid} role="group" aria-label={"Photos disponibles pour "+color}>{free.map(url=>{const mine=guess(url)===color,other=guess(url);return <button type="button" key={url} className={styles.pickItem} data-match={mine} onClick={()=>onPick(color,[url])} title={mine?"Cette photo semble correspondre à "+color:other?"Semble être "+other:"Ajouter à "+color}><img src={url} alt=""/>{mine&&<em>Suggérée</em>}{!mine&&other&&<small>{other}</small>}</button>})}</div>}
  {urls.length>0&&<div className={styles.colorThumbs}>{urls.map((url,i)=><div className={styles.colorThumb} key={url}><img src={url} alt={color+", photo "+(i+1)}/><div>{i>0&&<button type="button" aria-label={"Mettre la photo "+(i+1)+" de "+color+" en premier"} title="Mettre en premier" onClick={()=>onFirst(color,i)}><ArrowUp size={14}/></button>}<button type="button" aria-label={"Retirer la photo "+(i+1)+" de "+color} title="Retirer" onClick={()=>onRemove(color,i)}><X size={14}/></button></div></div>)}</div>}
 </article>})}</div>;
}
type Base={slug:string;name:string;price:string};
type Custom={productSlug:string;categorySlug:string;categoryTitle:string;brand:string;name:string;price:string;image:string;images?:string[];specs?:string[];specGroups?:SpecGroup[];colorImages?:ColorMap;badge?:string;stockCount:number;variants:CatalogVariant[]};
type Trashed={slug:string;brand:string;name:string;image:string;deletedAt:string};
type Entry={slug:string;priceMad:number;stock:number;enabled:boolean;variants:DraftVariant[]};
type DraftVariant={storage:string;color:string;priceMad:string;compareAtPriceMad:string;stock:string;promoStart:string;promoEnd:string};
type SavedVariant={storage:string;color:string;priceMad:number;compareAtPriceMad?:number|null;stock:number;promoStart?:string|null;promoEnd?:string|null};
const toDraft=(v:SavedVariant,stock?:string):DraftVariant=>({storage:v.storage,color:v.color,priceMad:String(v.priceMad),compareAtPriceMad:v.compareAtPriceMad?String(v.compareAtPriceMad):"",stock:stock??String(v.stock),promoStart:v.promoStart||"",promoEnd:v.promoEnd||""});
const toPayload=(v:DraftVariant)=>({storage:v.storage,color:v.color,priceMad:Number(v.priceMad),compareAtPriceMad:v.compareAtPriceMad?Number(v.compareAtPriceMad):null,stock:Number(v.stock),promoStart:v.compareAtPriceMad&&v.promoStart?v.promoStart:null,promoEnd:v.compareAtPriceMad&&v.promoEnd?v.promoEnd:null});
const hasPromo=(variants:SavedVariant[])=>variants.some(v=>promoStatus({priceMad:v.priceMad,compareAtPriceMad:v.compareAtPriceMad,promoStart:v.promoStart,promoEnd:v.promoEnd})!=="none");
// Discount helper shown under each option: a % field that fills the old price, optional dates, and a plain-language preview.
function PromoFields({v,patch}:{v:DraftVariant;patch:(change:Partial<DraftVariant>)=>void}){
 const price=Number(v.priceMad)||0,old=Number(v.compareAtPriceMad)||0,pct=discountPercent(price,old);
 const priceBad=old>0&&price>0&&old<=price,datesBad=Boolean(v.promoStart&&v.promoEnd&&v.promoEnd<v.promoStart);
 const status=promoStatus({priceMad:price,compareAtPriceMad:old||null,promoStart:v.promoStart||null,promoEnd:v.promoEnd||null});
 let preview="Pas de promotion : le prix de vente s’applique.",tone="none";
 if(priceBad){preview="Le prix avant promo doit être plus élevé que le prix de vente.";tone="bad"}
 else if(datesBad){preview="La date de fin ne peut pas être avant la date de début.";tone="bad"}
 else if(status==="active"){preview="-"+pct+"% : les clients paient "+price+" DH au lieu de "+old+" DH"+(v.promoEnd?", jusqu’au "+formatPromoDate(v.promoEnd)+" inclus":"")+".";tone="on"}
 else if(status==="scheduled"){preview="Prévue le "+formatPromoDate(v.promoStart)+" : jusque-là les clients paient "+old+" DH, ensuite "+price+" DH (-"+pct+"%).";tone="soon"}
 else if(status==="ended"){preview="Terminée : les clients paient de nouveau "+old+" DH.";tone="bad"}
 return <div className={styles.promoBox} data-tone={tone}>
  <label>Remise (%)<input type="number" min="1" max="90" step="1" placeholder="Ex. 15" disabled={price<1} value={pct||""} onChange={e=>{const n=Number(e.target.value);patch({compareAtPriceMad:n>=1&&n<=90?String(compareAtFromPercent(price,n)):""})}}/></label>
  <label>Début<input type="date" disabled={!old} value={v.promoStart} onChange={e=>patch({promoStart:e.target.value})}/></label>
  <label>Fin<input type="date" disabled={!old} min={v.promoStart||undefined} value={v.promoEnd} onChange={e=>patch({promoEnd:e.target.value})}/></label>
  <p role="status">{preview}</p>
 </div>;
}
type Managed={slug:string;name:string;brand:string;category:string;image:string;price:string;oldPrice?:string;variants:SavedVariant[];enabled:boolean;images:string[];colorImages:ColorMap;originalImages:string[];specGroups:SpecGroup[]|null;originalSpecGroups:SpecGroup[]};
type PhotoEdit={slug:string;images:string[];removed:string[];colorImages:ColorMap};
const fullName=(brand:string,name:string)=>name.toLowerCase().startsWith(brand.toLowerCase())?name:brand+" "+name;
const money=(v:string)=>Number(v.replace(/[^0-9]/g,""))||0;
const QUICK_COLORS=["Noir","Blanc","Argent","Gris","Bleu","Vert","Rouge","Rose","Violet","Orange","Jaune","Or"];
const emptyVariant=():DraftVariant=>({storage:"128 Go",color:"",priceMad:"",compareAtPriceMad:"",stock:"1",promoStart:"",promoEnd:""});
export default function CatalogAdminClient(){
 const [products,setProducts]=useState<Base[]>([]),[custom,setCustom]=useState<Custom[]>([]),[entries,setEntries]=useState<Record<string,Entry>>({}),[managed,setManaged]=useState<Managed[]>([]),[trashed,setTrashed]=useState<Trashed[]>([]),[cleanup,setCleanup]=useState<{count:number;bytes:number}|null>(null),[checking,setChecking]=useState(false);
 const [notice,setNotice]=useState(""),[busy,setBusy]=useState(false),[promoOnly,setPromoOnly]=useState(false);
 const [confirm,setConfirm]=useState<{title:string;name:string;message:string;confirmLabel:string;onConfirm:()=>void}|null>(null);
 useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(""),7000);return()=>window.clearTimeout(timer)},[notice]);
 useEffect(()=>{if(!confirm)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setConfirm(null)};window.addEventListener("keydown",onKey);return()=>window.removeEventListener("keydown",onKey)},[confirm]);
 const [form,setForm]=useState({name:"",brand:"",categorySlug:"smartphones",image:"",badge:""});
 const [specGroups,setSpecGroups]=useState<SpecGroup[]>(()=>templateGroups("smartphones"));
 const [colorImages,setColorImages]=useState<ColorMap>({});
 const [variants,setVariants]=useState<DraftVariant[]>([emptyVariant()]);
 const [images,setImages]=useState<string[]>([]),[uploadingImages,setUploadingImages]=useState(false);
 const imageInputRef=useRef<HTMLInputElement>(null),formRef=useRef<HTMLElement>(null);
 const [editingSlug,setEditingSlug]=useState<string|null>(null),[removedImages,setRemovedImages]=useState<string[]>([]),[formOpen,setFormOpen]=useState(false);
 useEffect(()=>{
  if(!formOpen)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!confirm)setFormOpen(false)};
  window.addEventListener("keydown",onKey);
  const previous=document.body.style.overflow;document.body.style.overflow="hidden";
  return()=>{window.removeEventListener("keydown",onKey);document.body.style.overflow=previous};
 },[formOpen,confirm]);
 function openNew(){if(editingSlug)cancelEdit();setFormOpen(true);window.setTimeout(()=>document.getElementById("product-name")?.focus(),80)}
 const [specEdit,setSpecEdit]=useState<{slug:string;groups:SpecGroup[]}|null>(null);
 const [photoEdit,setPhotoEdit]=useState<PhotoEdit|null>(null),photoInputRef=useRef<HTMLInputElement>(null);
 function startPhotos(p:Managed){setPhotoEdit({slug:p.slug,images:p.images.length?p.images:p.originalImages,removed:[],colorImages:p.colorImages||{}})}
 function photoChange(fn:(s:PhotoEdit)=>PhotoEdit){setPhotoEdit(current=>current?fn(current):current)}
 function photoRemove(index:number){photoChange(s=>{const gone=s.images[index];return {...s,images:s.images.filter((_,i)=>i!==index),removed:s.removed.includes(gone)?s.removed:[...s.removed,gone]}})}
 function photoMove(index:number,direction:-1|1){photoChange(s=>{const target=index+direction;if(target<0||target>=s.images.length)return s;const next=[...s.images];[next[index],next[target]]=[next[target],next[index]];return {...s,images:next}})}
 function photoMain(index:number){photoChange(s=>({...s,images:[s.images[index],...s.images.filter((_,i)=>i!==index)]}))}
 function photoRestore(url:string){if(photoEdit&&photoEdit.images.length>=8){setNotice("8 photos maximum par produit. Retirez-en une avant de restaurer.");return}photoChange(s=>({...s,images:[...s.images,url],removed:s.removed.filter(item=>item!==url)}))}
 async function handlePhotoSelect(event:ChangeEvent<HTMLInputElement>){
  const selected=Array.from(event.currentTarget.files||[]);event.currentTarget.value="";
  if(!selected.length||!photoEdit)return;
  if(photoEdit.images.length+selected.length>8){setNotice("8 photos maximum par produit.");return}
  const problem=checkImages(selected);if(problem){setNotice(problem);return}
  setUploadingImages(true);setNotice("");
  try{
   const uploaded=await uploadImages(selected,(done,total)=>setNotice("Téléversement des photos… "+done+"/"+total));
   photoChange(s=>({...s,images:[...s.images,...uploaded]}));
   setNotice(uploaded.length+" photo"+(uploaded.length>1?"s":"")+" ajoutée"+(uploaded.length>1?"s":"")+". Cliquez sur « Enregistrer les photos » pour les publier.");
  }catch(error){setNotice(error instanceof Error?error.message:"Échec du téléversement. Vérifiez votre connexion puis réessayez.")}
  finally{setUploadingImages(false)}
 }
const colorTarget=useRef<{color:string;count:number;apply:(color:string,urls:string[])=>void}|null>(null),colorInputRef=useRef<HTMLInputElement>(null);
 function pickColorPhotos(color:string,count:number,apply:(color:string,urls:string[])=>void){colorTarget.current={color,count,apply};colorInputRef.current?.click()}
 async function handleColorPhotoSelect(event:ChangeEvent<HTMLInputElement>){
  const selected=Array.from(event.currentTarget.files||[]);event.currentTarget.value="";
  const target=colorTarget.current;if(!selected.length||!target)return;
  if(target.count+selected.length>8){setNotice("8 photos maximum par couleur.");return}
  const problem=checkImages(selected);if(problem){setNotice(problem);return}
  setUploadingImages(true);setNotice("");
  try{
   const uploaded=await uploadImages(selected,(done,total)=>setNotice("Téléversement… "+done+"/"+total));
   target.apply(target.color,uploaded);
   setNotice(uploaded.length+" photo"+(uploaded.length>1?"s":"")+" ajoutée"+(uploaded.length>1?"s":"")+" à « "+target.color+" ». Enregistrez pour les publier.");
  }catch(error){setNotice(error instanceof Error?error.message:"Échec du téléversement. Vérifiez votre connexion puis réessayez.")}
  finally{setUploadingImages(false)}
 }
 function startSpecs(p:Managed){setSpecEdit({slug:p.slug,groups:groupsForEdit(p.specGroups||p.originalSpecGroups,undefined,"smartphones")})}
 function specGroupsChange(fn:(groups:SpecGroup[])=>SpecGroup[]){setSpecEdit(current=>current?{...current,groups:fn(current.groups)}:current)}
 async function saveSpecs(p:Managed){if(!specEdit)return;const cleaned=cleanSpecGroups(specEdit.groups);const same=sameSpecGroups(cleaned,p.originalSpecGroups);setBusy(true);setNotice("");try{const r=await fetch("/api/catalog-management",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({kind:"builtin-specs",slug:p.slug,specGroups:same?[]:cleaned})});const d=await r.json();if(!r.ok)throw Error(d.error||"Enregistrement des caractéristiques impossible.");setSpecEdit(null);setNotice(cleaned.length&&!same?"Caractéristiques enregistrées. Elles apparaissent sur la fiche produit.":"Fiche d’origine rétablie.");await load()}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 async function postPhotos(slug:string,images:string[],successMessage:string,colorMap?:ColorMap){setBusy(true);setNotice("");try{const r=await fetch("/api/catalog-management",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({kind:"builtin-images",slug,images,...(colorMap?{colorImages:colorMap}:{})})});const d=await r.json();if(!r.ok)throw Error(d.error||"Enregistrement des photos impossible.");setPhotoEdit(null);setNotice(successMessage);await load()}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 function savePhotos(p:Managed){if(!photoEdit)return;if(!photoEdit.images.length){setNotice("Gardez au moins une photo, ou utilisez « Photos d’origine ».");return}const sameAsOriginal=photoEdit.images.length===p.originalImages.length&&photoEdit.images.every((url,i)=>url===p.originalImages[i]);void postPhotos(p.slug,sameAsOriginal?[]:photoEdit.images,"Photos enregistrées. Elles apparaissent sur le site dans quelques instants.",colorsOnly(photoEdit.colorImages,uniqueColors(entries[p.slug]?.variants||p.variants)))}
 function resetPhotos(p:Managed){setConfirm({title:"Revenir aux photos d’origine ?",name:fullName(p.brand,p.name),message:"Vos photos ne seront plus affichées sur le site : les photos officielles du fabricant reviennent. Vos fichiers restent stockés, vous pourrez les ajouter de nouveau.",confirmLabel:"Photos d’origine",onConfirm:()=>void postPhotos(p.slug,[],"Photos d’origine rétablies.")})}
 const blankForm={name:"",brand:"",categorySlug:"smartphones",image:"",badge:""};
 function startEdit(p:Custom){
  const imgs=p.images&&p.images.length?p.images:[p.image];
  setEditingSlug(p.productSlug);setRemovedImages([]);setImages(imgs);
  setForm({name:p.name,brand:p.brand,categorySlug:p.categorySlug,image:imgs[0]||"",badge:p.badge&&p.badge!=="Promo"?p.badge:"",});setSpecGroups(groupsForEdit(p.specGroups,p.specs,p.categorySlug));setColorImages(p.colorImages||{});
  setVariants(p.variants.length?p.variants.map(v=>toDraft(v)):[emptyVariant()]);
  setNotice("");setFormOpen(true);
 }
 function startDuplicate(p:Custom){
  const imgs=p.images&&p.images.length?p.images:[p.image];
  setEditingSlug(null);setRemovedImages([]);setImages(imgs);
  setForm({name:"",brand:p.brand,categorySlug:p.categorySlug,image:imgs[0]||"",badge:p.badge&&p.badge!=="Promo"?p.badge:"",});setSpecGroups(groupsForEdit(p.specGroups,p.specs,p.categorySlug));setColorImages(p.colorImages||{});
  setVariants(p.variants.length?p.variants.map(v=>toDraft(v,"0")):[emptyVariant()]);
  setNotice("Copie prête : donnez-lui un nouveau nom, vérifiez les prix et les stocks, puis publiez.");
  setFormOpen(true);window.setTimeout(()=>document.getElementById("product-name")?.focus(),80);
 }
 function cancelEdit(){setEditingSlug(null);setRemovedImages([]);setForm(blankForm);setSpecGroups(templateGroups(blankForm.categorySlug));setColorImages({});setImages([]);setVariants([emptyVariant()]);setNotice("");setFormOpen(false)}
 function restoreImage(url:string){
  if(images.length>=8){setNotice("Vous pouvez avoir jusqu’à 8 images par produit. Retirez-en une avant de restaurer.");return;}
  const next=[...images,url];setImages(next);setForm(current=>({...current,image:next[0]||""}));setRemovedImages(list=>list.filter(item=>item!==url));
 }
 async function load(){setBusy(true);setNotice("");try{
  const r=await fetch("/api/catalog-management",{cache:"no-store"}),d=await r.json();
  if(!r.ok)throw Error(d.error||"Impossible de charger le catalogue.");
  setProducts(d.products||[]);setCustom(d.customProducts||[]);setTrashed(d.trashedProducts||[]);setManaged(d.managedProducts||[]);
  const next:Record<string,Entry>={};for(const p of d.products||[]){const found=(d.overrides||[]).find((x:Entry)=>x.slug===p.slug);const managedProduct=(d.managedProducts||[]).find((x:Managed)=>x.slug===p.slug);next[p.slug]=found||{slug:p.slug,priceMad:money(p.price),stock:0,enabled:true};if(managedProduct)next[p.slug]={...next[p.slug],enabled:managedProduct.enabled,variants:managedProduct.variants.map((v:SavedVariant)=>toDraft(v))};}
  setEntries(next);
 }catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 useEffect(()=>{void load()},[]);
 async function handleImageSelect(event:ChangeEvent<HTMLInputElement>){
  const selected=Array.from(event.currentTarget.files||[]);event.currentTarget.value="";
  if(!selected.length)return;
  if(images.length+selected.length>8){setNotice("Vous pouvez ajouter jusqu’à 8 images par produit.");return;}
  const problem=checkImages(selected);if(problem){setNotice(problem);return;}
  setUploadingImages(true);setNotice("");
  try{
   const uploaded=await uploadImages(selected,(done,total)=>setNotice("Téléversement des images… "+done+"/"+total));
   const next=[...images,...uploaded];setImages(next);setForm(current=>({...current,image:next[0]||""}));
   setNotice(uploaded.length+" image"+(uploaded.length>1?"s":"")+" ajoutée"+(uploaded.length>1?"s":"")+". Vous pouvez choisir l’image principale et réorganiser la galerie.");
  }catch(error){setNotice(error instanceof Error?error.message:"Échec du téléversement. Vérifiez votre connexion puis réessayez.");}
  finally{setUploadingImages(false);}
 }
 function moveImage(index:number,direction:-1|1){
  const target=index+direction;if(target<0||target>=images.length)return;
  const next=[...images];[next[index],next[target]]=[next[target],next[index]];
  setImages(next);setForm(current=>({...current,image:next[0]||""}));
 }
 function removeImage(index:number){
  const gone=images[index],next=images.filter((_,i)=>i!==index);setImages(next);setForm(current=>({...current,image:next[0]||""}));
  if(gone)setRemovedImages(list=>list.includes(gone)?list:[...list,gone]);
 }
 async function save(e:FormEvent){e.preventDefault();if(!images.length){setNotice("Ajoutez au moins une image avant de publier.");return;}setBusy(true);setNotice("");try{
  const r=await fetch("/api/catalog-management",{method:editingSlug?"PATCH":"POST",headers:{"content-type":"application/json"},body:JSON.stringify({...form,...(editingSlug?{kind:"custom",slug:editingSlug}:{}),image:images[0],images,variants:variants.map(toPayload),specGroups:cleanSpecGroups(specGroups),colorImages:colorsOnly(colorImages,uniqueColors(variants))})});
  const d=await r.json();if(!r.ok)throw Error(d.error||(editingSlug?"Modification impossible.":"Création impossible."));
  setNotice(editingSlug?"Modifications enregistrées. Le produit est à jour sur le site.":"Produit publié sur le site.");setFormOpen(false);setEditingSlug(null);setRemovedImages([]);setForm({...form,name:"",brand:"",image:"",badge:""});setSpecGroups(templateGroups(form.categorySlug));setColorImages({});setImages([]);setVariants([emptyVariant()]);
  await load();
 }catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 function remove(slug:string,name:string){setConfirm({title:"Mettre ce produit à la corbeille ?",name,message:"Il disparaîtra du site tout de suite. Vous pourrez le restaurer depuis la corbeille pendant 30 jours.",confirmLabel:"Mettre à la corbeille",onConfirm:()=>void performRemove(slug)})}
 async function checkUnused(){setChecking(true);setNotice("");try{const r=await fetch("/api/admin/unused-images",{cache:"no-store"});const d=await r.json();if(!r.ok)throw Error(d.error||"Analyse impossible.");setCleanup({count:d.count,bytes:d.bytes})}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setChecking(false)}}
 function cleanUnused(){if(!cleanup)return;setConfirm({title:"Supprimer les images inutilisées ?",name:cleanup.count+" image"+(cleanup.count>1?"s":"")+", "+(cleanup.bytes/1048576).toFixed(1)+" Mo",message:"Ces fichiers ne sont utilisés par aucun produit, corbeille comprise. Ils seront effacés pour toujours. Les images envoyées il y a moins de 3 jours ne sont jamais touchées.",confirmLabel:"Supprimer les images",onConfirm:()=>void performCleanup()})}
 async function performCleanup(){setBusy(true);setNotice("");try{const r=await fetch("/api/admin/unused-images",{method:"DELETE"});const d=await r.json();if(!r.ok)throw Error(d.error||"Nettoyage impossible.");setCleanup(null);setNotice(d.deleted+" image"+(d.deleted>1?"s":"")+" inutilisée"+(d.deleted>1?"s":"")+" supprimée"+(d.deleted>1?"s":"")+".")}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 function purge(slug:string,name:string){setConfirm({title:"Supprimer définitivement ?",name,message:"Ce produit sera effacé pour toujours, avec ses options et ses prix. Cette action est irréversible.",confirmLabel:"Supprimer définitivement",onConfirm:()=>void performPurge(slug)})}
 async function performPurge(slug:string){setBusy(true);setNotice("");try{const r=await fetch("/api/catalog-management?permanent=1&slug="+encodeURIComponent(slug),{method:"DELETE"});const d=await r.json();if(!r.ok)throw Error(d.error||"Suppression impossible.");setNotice("Produit supprimé définitivement.");await load()}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 async function restoreTrashed(slug:string){setBusy(true);setNotice("");try{const r=await fetch("/api/catalog-management",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({kind:"restore",slug})});const d=await r.json();if(!r.ok)throw Error(d.error||"Restauration impossible.");setNotice("Produit restauré : il est de nouveau visible sur le site.");await load()}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 async function performRemove(slug:string){setBusy(true);setNotice("");try{const r=await fetch("/api/catalog-management?slug="+encodeURIComponent(slug),{method:"DELETE"});const d=await r.json();if(!r.ok)throw Error(d.error||"Suppression impossible.");if(slug===editingSlug)cancelEdit();setNotice("Produit déplacé dans la corbeille. Vous pouvez le restaurer pendant 30 jours.");await load()}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 function removeBuiltIn(entry:Entry,name:string){setConfirm({title:"Supprimer ce produit du site ?",name,message:"Il ne sera plus visible par les clients. Vous pourrez le réactiver à tout moment avec « Visible sur le site ».",confirmLabel:"Supprimer du site",onConfirm:()=>void saveEntry({...entry,enabled:false},"Produit supprimé du site.")})}
 async function saveEntry(entry:Entry,successMessage="Options, prix et stocks enregistrés."){setBusy(true);try{const r=await fetch("/api/catalog-management",{method:"PATCH",headers:{"content-type":"application/json"},body:JSON.stringify({...entry,variants:entry.variants.map(toPayload)})});const d=await r.json();if(!r.ok)throw Error(d.error||"Mise à jour impossible");setNotice(successMessage);await load()}catch(e){setNotice(e instanceof Error?e.message:"Erreur")}finally{setBusy(false)}}
 const promoCount=custom.filter(p=>hasPromo(p.variants)).length+managed.filter(p=>p.enabled&&hasPromo(p.variants)).length;
 const liveCount=custom.length+managed.filter(p=>p.enabled).length,lowCount=custom.filter(p=>p.stockCount>0&&p.stockCount<=3).length,outCount=custom.filter(p=>p.stockCount<=0).length,hiddenCount=managed.filter(p=>!p.enabled).length;
 const setVariant=(index:number,key:keyof DraftVariant,value:string)=>setVariants(current=>current.map((v,i)=>i===index?{...v,[key]:value}:v));
 return <main className={styles.page}><StoreHeader/><section className={styles.wrap}>
 <nav className={styles.nav}><a href="/admin/orders">Commandes</a><a href="/admin/analytics">Historique & analyses</a><a href="/admin/catalog" aria-current="page">Produits</a></nav>
 <header className={styles.band}>
  <div className={styles.bandMain}>
   <h1>{liveCount===0?"Aucun produit en ligne":liveCount+" produit"+(liveCount>1?"s":"")+" en ligne"}</h1>
   {lowCount+outCount+hiddenCount+trashed.length+promoCount===0?<p className={styles.statusOk} style={{marginTop:20}}>Tout est en stock et visible sur le site.</p>:<ul className={styles.statusList}>
    {promoCount>0&&<li data-tone="promo"><a href="#produits-publies" onClick={()=>setPromoOnly(true)}><b>{promoCount}</b>{promoCount>1?"en promotion":"en promotion"}</a></li>}
    {lowCount>0&&<li data-tone="low"><a href="#produits-publies"><b>{lowCount}</b>{lowCount>1?"presque épuisés":"presque épuisé"}</a></li>}
    {outCount>0&&<li data-tone="out"><a href="#produits-publies"><b>{outCount}</b>{outCount>1?"épuisés":"épuisé"}</a></li>}
    {hiddenCount>0&&<li><a href="#produits-masques"><b>{hiddenCount}</b>{hiddenCount>1?"masqués":"masqué"}</a></li>}
    {trashed.length>0&&<li><a href="#corbeille"><b>{trashed.length}</b>à la corbeille</a></li>}
   </ul>}
  </div>
  <button className={styles.bandAction} type="button" onClick={openNew}><Plus size={20}/>Nouveau produit</button>
 </header>
 {notice&&<div className={styles.toast} role="status" aria-live="polite"><span>{notice}</span><button type="button" aria-label="Fermer" onClick={()=>setNotice("")}>×</button></div>}
 {formOpen&&<div className={styles.drawerBackdrop} onMouseDown={e=>{if(e.target===e.currentTarget)setFormOpen(false)}}>
 <section ref={formRef} className={styles.drawer} role="dialog" aria-modal="true" aria-labelledby="drawer-title">
 <div className={styles.drawerHead}><div><h2 id="drawer-title">{editingSlug?"Modifier le produit":"Nouveau produit"}</h2><p>{editingSlug?"Changez les informations, les options ou les images. Les images retirées restent récupérables jusqu’à l’enregistrement.":"Ajoutez une ligne d’option par combinaison de stockage et de couleur."}</p></div><button type="button" className={styles.drawerClose} aria-label="Fermer" onClick={()=>setFormOpen(false)}><X size={20}/></button></div>
 <form onSubmit={save} className={styles.form}>
 <div className={styles.field}><label htmlFor="product-name">Nom du produit</label><input id="product-name" required minLength={2} maxLength={120} placeholder="Ex. Galaxy S26 Ultra" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></div>
 <div className={styles.field}><label htmlFor="product-brand">Marque</label><input id="product-brand" required maxLength={80} placeholder="Samsung" value={form.brand} onChange={e=>setForm({...form,brand:e.target.value})}/></div>
 <div className={styles.field}><label htmlFor="product-category">Catégorie</label><select id="product-category" value={form.categorySlug} onChange={e=>{const slug=e.target.value;setForm({...form,categorySlug:slug});setSpecGroups(groups=>isBlankSpecs(groups)?templateGroups(slug):groups)}}>{Object.entries(catalogs).map(([slug,c])=><option key={slug} value={slug}>{c.title}</option>)}</select></div>
 <div className={styles.field+" "+styles.wide}>
  <label htmlFor="product-images">Images du produit (8 maximum)</label>
  <input ref={imageInputRef} id="product-images" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={handleImageSelect}/>
  <div className={styles.imageUploadActions}><button className={styles.secondaryButton} type="button" disabled={busy||uploadingImages} onClick={()=>imageInputRef.current?.click()}><ImagePlus size={16}/>{uploadingImages?"Téléversement…":"Joindre des images depuis le PC"}</button><span>JPG, PNG, WEBP ou AVIF, 25 Mo maximum par image. Qualité d’origine conservée.</span></div>
  {images.length>0&&<div className={styles.imageGrid}>{images.map((url,index)=><article className={styles.imageItem} key={url}><img src={url} alt={"Aperçu image produit "+(index+1)}/><div className={styles.imageItemActions}><button type="button" className={index===0?styles.mainImageButton:styles.setMainButton} disabled={busy||uploadingImages||index===0} onClick={()=>{const next=[url,...images.filter((item)=>item!==url)];setImages(next);setForm(current=>({...current,image:next[0]||""}));}}>{index===0?"Image principale":"Définir principale"}</button><button type="button" className={styles.imageIconButton} aria-label="Déplacer vers le haut" title="Déplacer vers le haut" disabled={busy||uploadingImages||index===0} onClick={()=>moveImage(index,-1)}><ArrowUp size={15}/></button><button type="button" className={styles.imageIconButton} aria-label="Déplacer vers le bas" title="Déplacer vers le bas" disabled={busy||uploadingImages||index===images.length-1} onClick={()=>moveImage(index,1)}><ArrowDown size={15}/></button><button type="button" className={styles.imageIconButton+" "+styles.deleteImageButton} aria-label="Supprimer l’image" title="Supprimer l’image" disabled={busy||uploadingImages} onClick={()=>removeImage(index)}><Trash2 size={15}/></button></div></article>)}</div>}
  {removedImages.length>0&&<div className={styles.removedImages}><strong>Images retirées ({removedImages.length})</strong><span>Elles ne sont pas perdues : restaurez-les tant que vous n’avez pas quitté cette fiche.</span><div className={styles.removedGrid}>{removedImages.map((url,index)=><article className={styles.removedItem} key={url}><img src={url} alt={"Image retirée "+(index+1)}/><button type="button" className={styles.restoreButton} disabled={busy||uploadingImages} onClick={()=>restoreImage(url)}>Restaurer</button></article>)}</div></div>}
  {images.length===0&&<p className={styles.imageEmpty}>Aucune image jointe. Ajoutez au moins une image pour publier le produit.</p>}
 </div>
 <div className={styles.field}><label htmlFor="product-badge">Badge (facultatif)</label><input id="product-badge" maxLength={40} placeholder="Nouveau, Promo…" value={form.badge} onChange={e=>setForm({...form,badge:e.target.value})}/></div>
 <div className={styles.field+" "+styles.wide}>
  <span className={styles.specsLabel} id="product-specs-label">Caractéristiques</span>
  <p className={styles.specsHelp}>Organisez la fiche technique en sections (Écran, Performances, Photo…). Remplissez les lignes utiles : celles sans valeur ne sont pas publiées. Vous pouvez ajouter autant de sections que nécessaire.</p>
  <SpecGroupsEditor groups={specGroups} setGroups={setSpecGroups} slug={form.categorySlug} resetLabel="Modèle de la catégorie" onReset={()=>setSpecGroups(templateGroups(form.categorySlug))} labelId="product-specs-label"/>
 </div>
 <div className={styles.variantsHead}><div><h3>Options et prix</h3><p>Chaque combinaison peut avoir son propre prix et son stock.</p></div><button className={styles.secondaryButton} type="button" onClick={()=>setVariants(v=>[...v,emptyVariant()])}>+ Ajouter une option</button></div>
 <div className={styles.variantList}>{variants.map((v,i)=><div className={styles.variantRow} key={i}>
 <div className={styles.field}><label>Stockage / taille</label><input required maxLength={50} placeholder="256 Go" value={v.storage} onChange={e=>setVariant(i,"storage",e.target.value)}/></div>
 <div className={styles.field}><label>Couleur</label><input required maxLength={50} placeholder="Noir" value={v.color} onChange={e=>setVariant(i,"color",e.target.value)}/></div>
 <div className={styles.field}><label>Prix de vente (DH)</label><input required type="number" min="1" step="1" placeholder="8999" value={v.priceMad} onChange={e=>setVariant(i,"priceMad",e.target.value)}/></div>
 <div className={styles.field}><label>Prix avant promo (DH)</label><input type="number" min="1" step="1" placeholder="Facultatif" value={v.compareAtPriceMad} onChange={e=>setVariant(i,"compareAtPriceMad",e.target.value)}/></div>
 <div className={styles.field}><label>Stock</label><input required type="number" min="0" step="1" value={v.stock} onChange={e=>setVariant(i,"stock",e.target.value)}/></div>
 <div className={styles.colorQuick}><span>Couleur rapide</span>{QUICK_COLORS.map(c=><button type="button" key={c} className={v.color.trim().toLowerCase()===c.toLowerCase()?styles.colorQuickOn:""} onClick={()=>setVariant(i,"color",c)}>{colorSwatch(c)&&<i style={{background:colorSwatch(c)||undefined}} aria-hidden="true"/>}{c}</button>)}<button type="button" className={styles.colorClone} onClick={()=>setVariants(cur=>[...cur.slice(0,i+1),{...cur[i],color:""},...cur.slice(i+1)])}>+ Même option, autre couleur</button></div>
 <PromoFields v={v} patch={change=>setVariants(cur=>cur.map((x,n)=>n===i?{...x,...change}:x))}/>
 <button className={styles.removeOption} type="button" aria-label="Supprimer cette option" disabled={variants.length===1} onClick={()=>setVariants(v=>v.filter((_,n)=>n!==i))}>×</button>
 </div>)}</div>
 <div className={styles.field+" "+styles.wide}>
  <span className={styles.specsLabel} id="color-photos-label">Photos par couleur</span>
  <p className={styles.specsHelp}>Sur la fiche, le client choisit une couleur et voit ses photos. Une couleur sans photo affiche les photos générales du produit.</p>
  <ColorPhotos colors={uniqueColors(variants)} map={colorImages} pool={[...images,...Object.values(colorImages).flat()]} onPick={(c,urls)=>setColorImages(m=>colorAdd(m,c,urls))} busy={busy||uploadingImages} onAdd={(c,n)=>pickColorPhotos(c,n,(col,urls)=>setColorImages(m=>colorAdd(m,col,urls)))} onRemove={(c,i)=>setColorImages(m=>colorRemove(m,c,i))} onFirst={(c,i)=>setColorImages(m=>colorFirst(m,c,i))}/>
 </div>
 <div className={styles.formActions}><button className={styles.primaryButton} disabled={busy} type="submit">{busy?(editingSlug?"Enregistrement…":"Publication…"):editingSlug?"Enregistrer les modifications":"Publier le produit"}</button>{editingSlug&&<button className={styles.secondaryButton} type="button" disabled={busy} onClick={cancelEdit}>Annuler</button>}<span>Les prix de promotion sont affichés sur la fiche produit.</span></div>
 </form></section></div>}
 <section id="produits-publies" className={styles.listSection}><div className={styles.listHeading}><div><h2>Produits publiés <small>{custom.length}</small></h2><p>Les produits que vous avez ajoutés vous-même.</p></div><div className={styles.headingActions}><button className={styles.filterChip} type="button" aria-pressed={promoOnly} onClick={()=>setPromoOnly(v=>!v)}>Promotions seulement{promoCount>0?" ("+promoCount+")":""}</button><button className={styles.secondaryButton} type="button" disabled={busy} onClick={()=>void load()}>Actualiser</button></div></div>
 {custom.length===0?<div className={styles.empty}><strong>Aucun produit publié</strong><span>Les produits que vous ajoutez apparaissent ici et sur le site.</span><button className={styles.primaryButton} type="button" onClick={openNew}>Ajouter un produit</button></div>:<div className={styles.productList}>{custom.filter(p=>!promoOnly||hasPromo(p.variants)).map(p=>{const tone=p.stockCount<=0?"out":p.stockCount<=3?"low":"live",promos=p.variants.filter(v=>promoStatus({priceMad:v.priceMad,compareAtPriceMad:v.compareAtPriceMad,promoStart:v.promoStart,promoEnd:v.promoEnd})!=="none").length;return <article key={p.productSlug} className={styles.productCard} data-tone={tone}>
 <img src={p.image} alt="" width="72" height="72"/><div className={styles.productInfo}><strong>{fullName(p.brand,p.name)}</strong><span>{p.categoryTitle}, {p.variants.length} option{p.variants.length===1?"":"s"}{promos>0?", "+promos+" en promotion":""}</span><a href={"/products/"+p.productSlug}>Voir sur le site</a></div><div className={styles.productFigures}><b className={styles.price}>Dès {p.price}</b><span className={styles.stockState} data-tone={tone}>{tone==="out"?"Épuisé":tone==="low"?"Stock faible : "+p.stockCount:p.stockCount+" en stock"}</span></div><div className={styles.cardActions}><button className={styles.secondaryButton} type="button" disabled={busy} onClick={()=>startEdit(p)}>Modifier</button><button className={styles.secondaryButton} type="button" disabled={busy} onClick={()=>startDuplicate(p)}>Dupliquer</button><button className={styles.deleteButton} type="button" disabled={busy} onClick={()=>void remove(p.productSlug,p.name)}>Supprimer</button></div></article>})}</div>}
 </section>
 {trashed.length>0&&<section id="corbeille" className={styles.listSection}><div className={styles.listHeading}><div><h2>Produits supprimés <small>{trashed.length}</small></h2><p>Conservés 30 jours, puis effacés automatiquement. Restaurez-les à tout moment avant.</p></div></div>
 <div className={styles.productList}>{trashed.map(t=>{const days=Math.max(0,30-Math.floor((Date.now()-new Date(t.deletedAt).getTime())/86400000));return <article key={t.slug} className={styles.productCard+" "+styles.trashCard}>
 <img src={t.image} alt="" width="72" height="72"/><div className={styles.productInfo}><strong>{fullName(t.brand,t.name)}</strong><span>Supprimé le {new Date(t.deletedAt).toLocaleDateString("fr-FR")}</span><small>Effacé définitivement dans {days} jour{days>1?"s":""}</small></div>
 <div className={styles.cardActions}><button className={styles.secondaryButton} type="button" disabled={busy} onClick={()=>void restoreTrashed(t.slug)}>Restaurer</button><button className={styles.deleteButton} type="button" disabled={busy} onClick={()=>purge(t.slug,fullName(t.brand,t.name))}>Supprimer définitivement</button></div></article>})}</div>
 </section>}
 <section className={styles.listSection}><div className={styles.listHeading}><div><h2>Produits déjà intégrés <small>{managed.filter(p=>p.enabled).length}</small></h2><p>Modifiez les combinaisons, ajoutez des couleurs ou stockages, puis définissez prix, promotions et stock pour chaque option.</p></div></div>
 <input ref={photoInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={handlePhotoSelect}/>
 <input ref={colorInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={handleColorPhotoSelect}/>
 <div className={styles.builtInList}>{managed.filter(p=>p.enabled&&(!promoOnly||hasPromo(p.variants))).map(p=>{const entry=entries[p.slug];if(!entry)return null;const editing=photoEdit?.slug===p.slug?photoEdit:null;return <article key={p.slug} className={styles.builtInEditor} data-tone="live">
  <div className={styles.builtInTop}><div className={styles.builtInIdentity}><img className={styles.builtInThumb} src={p.images[0]||p.originalImages[0]} alt="" width="56" height="56"/><div><strong>{fullName(p.brand,p.name)}</strong><span>{p.category}, {p.variants.length} options, {p.images.length?p.images.length+" photo"+(p.images.length>1?"s":"")+" personnalisée"+(p.images.length>1?"s":""):"photos d’origine"}</span></div></div><div className={styles.builtInTopActions}><button type="button" className={styles.secondaryButton} disabled={busy||uploadingImages} onClick={()=>editing?setPhotoEdit(null):startPhotos(p)}><ImagePlus size={16}/>{editing?"Fermer les photos":"Photos"}</button><button type="button" className={styles.secondaryButton} disabled={busy} onClick={()=>specEdit?.slug===p.slug?setSpecEdit(null):startSpecs(p)}>{specEdit?.slug===p.slug?"Fermer les caractéristiques":"Caractéristiques"}</button><label className={styles.toggle}>Visible sur le site<input type="checkbox" checked={entry.enabled} onChange={e=>setEntries({...entries,[p.slug]:{...entry,enabled:e.target.checked}})}/></label></div></div>
  {editing&&<div className={styles.photoPanel}>
   <div className={styles.photoPanelHead}><strong>Photos du produit</strong><span>La première photo est l’image principale. 8 photos maximum, JPG, PNG, WEBP ou AVIF, 25 Mo par image. Qualité d’origine conservée.</span></div>
   <div className={styles.imageUploadActions}><button className={styles.secondaryButton} type="button" disabled={busy||uploadingImages||editing.images.length>=8} onClick={()=>photoInputRef.current?.click()}><ImagePlus size={16}/>{uploadingImages?"Téléversement…":"Ajouter des photos depuis le PC"}</button>{p.images.length>0&&<button className={styles.secondaryButton} type="button" disabled={busy||uploadingImages} onClick={()=>resetPhotos(p)}>Photos d’origine</button>}</div>
   {editing.images.length>0?<div className={styles.imageGrid}>{editing.images.map((url,index)=><article className={styles.imageItem} key={url}><img src={url} alt={"Photo "+(index+1)}/><div className={styles.imageItemActions}><button type="button" className={index===0?styles.mainImageButton:styles.setMainButton} disabled={busy||uploadingImages||index===0} onClick={()=>photoMain(index)}>{index===0?"Image principale":"Définir principale"}</button><button type="button" className={styles.imageIconButton} aria-label="Déplacer vers le haut" title="Déplacer vers le haut" disabled={busy||uploadingImages||index===0} onClick={()=>photoMove(index,-1)}><ArrowUp size={15}/></button><button type="button" className={styles.imageIconButton} aria-label="Déplacer vers le bas" title="Déplacer vers le bas" disabled={busy||uploadingImages||index===editing.images.length-1} onClick={()=>photoMove(index,1)}><ArrowDown size={15}/></button><button type="button" className={styles.imageIconButton+" "+styles.deleteImageButton} aria-label="Retirer la photo" title="Retirer la photo" disabled={busy||uploadingImages} onClick={()=>photoRemove(index)}><Trash2 size={15}/></button></div></article>)}</div>:<p className={styles.imageEmpty}>Aucune photo. Ajoutez-en une, restaurez une photo retirée ou revenez aux photos d’origine.</p>}
   {editing.removed.length>0&&<div className={styles.removedImages}><strong>Photos retirées ({editing.removed.length})</strong><span>Restaurez-les tant que vous n’avez pas enregistré ou fermé ce panneau.</span><div className={styles.removedGrid}>{editing.removed.map((url,index)=><article className={styles.removedItem} key={url}><img src={url} alt={"Photo retirée "+(index+1)}/><button type="button" className={styles.restoreButton} disabled={busy||uploadingImages} onClick={()=>photoRestore(url)}>Restaurer</button></article>)}</div></div>}
   <div className={styles.photoPanelHead}><strong>Photos par couleur</strong><span>Le client choisit une couleur sur la fiche et voit ses photos. Sans photo pour une couleur, les photos ci-dessus s’affichent.</span></div>
   <ColorPhotos colors={uniqueColors(entry.variants)} map={editing.colorImages} pool={[...(editing.images.length?editing.images:p.originalImages),...Object.values(editing.colorImages).flat()]} onPick={(c,urls)=>photoChange(st=>({...st,colorImages:colorAdd(st.colorImages,c,urls)}))} busy={busy||uploadingImages} onAdd={(c,n)=>pickColorPhotos(c,n,(col,urls)=>photoChange(st=>({...st,colorImages:colorAdd(st.colorImages,col,urls)})))} onRemove={(c,i)=>photoChange(st=>({...st,colorImages:colorRemove(st.colorImages,c,i)}))} onFirst={(c,i)=>photoChange(st=>({...st,colorImages:colorFirst(st.colorImages,c,i)}))}/>
   <div className={styles.builtInActions}><button type="button" className={styles.primaryButton} disabled={busy||uploadingImages} onClick={()=>savePhotos(p)}>Enregistrer les photos</button><button type="button" className={styles.secondaryButton} disabled={busy||uploadingImages} onClick={()=>setPhotoEdit(null)}>Annuler</button></div>
  </div>}
  {specEdit?.slug===p.slug&&<div className={styles.photoPanel}>
   <div className={styles.photoPanelHead}><strong id={"specs-label-"+p.slug}>Caractéristiques du produit</strong><span>Organisez la fiche en sections et lignes ; ajoutez autant de sections que nécessaire. Les lignes sans valeur ne sont pas publiées. {p.specGroups?"Vous utilisez votre propre fiche.":"La fiche d’origine est affichée."}</span></div>
   <SpecGroupsEditor groups={specEdit.groups} setGroups={specGroupsChange} slug="" resetLabel="Fiche d’origine" onReset={()=>setSpecEdit({slug:p.slug,groups:groupsForEdit(p.originalSpecGroups,undefined,"smartphones")})} labelId={"specs-label-"+p.slug}/>
   <div className={styles.builtInActions}><button type="button" className={styles.primaryButton} disabled={busy} onClick={()=>void saveSpecs(p)}>Enregistrer les caractéristiques</button><button type="button" className={styles.secondaryButton} disabled={busy} onClick={()=>setSpecEdit(null)}>Annuler</button></div>
  </div>}
  <div className={styles.existingVariants}>{entry.variants.map((v,i)=><div key={i} className={styles.existingVariantRow}>
   <label>Stockage / version<input value={v.storage} onChange={e=>{const variants=entry.variants.map((x,j)=>j===i?{...x,storage:e.target.value}:x);setEntries({...entries,[p.slug]:{...entry,variants}})}}/></label>
   <label>Couleur<input value={v.color} onChange={e=>{const variants=entry.variants.map((x,j)=>j===i?{...x,color:e.target.value}:x);setEntries({...entries,[p.slug]:{...entry,variants}})}}/></label>
   <label>Prix DH<input type="number" min="1" value={v.priceMad} onChange={e=>{const variants=entry.variants.map((x,j)=>j===i?{...x,priceMad:e.target.value}:x);setEntries({...entries,[p.slug]:{...entry,variants}})}}/></label>
   <label>Prix avant promo<input type="number" min="1" placeholder="Facultatif" value={v.compareAtPriceMad} onChange={e=>{const variants=entry.variants.map((x,j)=>j===i?{...x,compareAtPriceMad:e.target.value}:x);setEntries({...entries,[p.slug]:{...entry,variants}})}}/></label>
   <label>Stock<input type="number" min="0" value={v.stock} onChange={e=>{const variants=entry.variants.map((x,j)=>j===i?{...x,stock:e.target.value}:x);setEntries({...entries,[p.slug]:{...entry,variants}})}}/></label>
   <PromoFields v={v} patch={change=>setEntries({...entries,[p.slug]:{...entry,variants:entry.variants.map((x,j)=>j===i?{...x,...change}:x)}})}/>
   <button type="button" className={styles.removeOption} aria-label="Retirer cette option" disabled={entry.variants.length<=1} onClick={()=>setEntries({...entries,[p.slug]:{...entry,variants:entry.variants.filter((_,j)=>j!==i)}})}>×</button>
  </div>)}</div>
  <div className={styles.builtInActions}><button type="button" className={styles.secondaryButton} onClick={()=>setEntries({...entries,[p.slug]:{...entry,variants:[...entry.variants,{storage:"Nouvelle capacité "+(entry.variants.length+1),color:"Nouvelle couleur "+(entry.variants.length+1),priceMad:String(entry.priceMad),compareAtPriceMad:"",stock:"0",promoStart:"",promoEnd:""}]}})}>+ Ajouter stockage / couleur</button><button type="button" className={styles.primaryButton} disabled={busy} onClick={()=>void saveEntry(entry)}>Enregistrer les modifications</button><button type="button" className={styles.deleteButton} disabled={busy||!entry.enabled} onClick={()=>void removeBuiltIn(entry,fullName(p.brand,p.name))}>{entry.enabled?"Supprimer du site":"Supprimé du site"}</button></div>
 </article>})}</div>
 </section>
 {managed.some(p=>!p.enabled)&&<section id="produits-masques" className={styles.listSection}><div className={styles.listHeading}><div><h2>Produits masqués <small>{managed.filter(p=>!p.enabled).length}</small></h2><p>Ces produits ne sont pas visibles par les clients. Réactivez-les à tout moment.</p></div></div>
 <div className={styles.productList}>{managed.filter(p=>!p.enabled).map(p=>{const entry=entries[p.slug];return <article key={p.slug} className={styles.productCard+" "+styles.trashCard}>
 <img src={p.images[0]||p.originalImages[0]} alt="" width="72" height="72"/><div className={styles.productInfo}><strong>{fullName(p.brand,p.name)}</strong><span>{p.category}, {p.variants.length} options</span><small>Masqué sur le site</small></div>
 <div className={styles.cardActions}><button className={styles.secondaryButton} type="button" disabled={busy||!entry} onClick={()=>entry&&void saveEntry({...entry,enabled:true},"Produit de nouveau visible sur le site.")}>Réactiver</button></div></article>})}</div>
 </section>}
 <section className={styles.listSection}><div className={styles.listHeading}><div><h2>Images inutilisées</h2><p>Repère les fichiers image qu’aucun produit n’utilise (corbeille comprise) et envoyés il y a plus de 3 jours, pour libérer de l’espace.</p></div><button className={styles.secondaryButton} type="button" disabled={busy||checking} onClick={()=>void checkUnused()}>{checking?"Analyse…":"Analyser"}</button></div>
 {cleanup&&(cleanup.count===0?<div className={styles.empty}><strong>Aucune image inutilisée</strong><span>Tous les fichiers envoyés sont utilisés par vos produits.</span></div>:<article className={styles.productCard+" "+styles.trashCard}><div className={styles.productInfo}><strong>{cleanup.count} image{cleanup.count>1?"s":""} inutilisée{cleanup.count>1?"s":""}</strong><span>{(cleanup.bytes/1048576).toFixed(1)} Mo à libérer</span></div><div className={styles.cardActions}><button className={styles.deleteButton} type="button" disabled={busy} onClick={cleanUnused}>Supprimer ces images</button></div></article>)}
 </section>
 {confirm&&<div className={styles.dialogBackdrop} onClick={()=>setConfirm(null)}><div className={styles.dialog} role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc" onClick={e=>e.stopPropagation()}>
  <div className={styles.dialogIcon} aria-hidden="true"><Trash2 size={22}/></div>
  <h3 id="confirm-title">{confirm.title}</h3>
  <p className={styles.dialogName}>{confirm.name}</p>
  <p id="confirm-desc" className={styles.dialogText}>{confirm.message}</p>
  <div className={styles.dialogActions}><button type="button" className={styles.secondaryButton} autoFocus onClick={()=>setConfirm(null)}>Annuler</button><button type="button" className={styles.dialogDanger} onClick={()=>{const run=confirm.onConfirm;setConfirm(null);run()}}>{confirm.confirmLabel}</button></div>
 </div></div>}
 </section></main>;
}
