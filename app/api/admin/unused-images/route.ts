import {NextRequest,NextResponse} from "next/server";
import {list,del} from "@vercel/blob";
import {isAuthorizedAdmin} from "@/lib/admin-auth";
import {listReferencedImageUrls} from "@/lib/catalog-admin";

export const runtime="nodejs";
export const dynamic="force-dynamic";

// Files younger than this are never touched: they may belong to a product that is still being edited.
const MIN_AGE_MS=3*24*60*60*1000;

async function findUnused(){
  const referenced=await listReferencedImageUrls();
  const unused:{url:string;size:number}[]=[];
  let cursor:string|undefined;
  do{
    const page=await list({prefix:"products/",cursor,limit:1000});
    for(const blob of page.blobs){
      if(referenced.has(blob.url))continue;
      if(Date.now()-new Date(blob.uploadedAt).getTime()<MIN_AGE_MS)continue;
      unused.push({url:blob.url,size:blob.size});
    }
    cursor=page.hasMore?page.cursor:undefined;
  }while(cursor);
  return unused;
}

export async function GET(request:NextRequest){
  if(!(await isAuthorizedAdmin(request)))return NextResponse.json({error:"Unauthorized"},{status:401});
  try{
    const unused=await findUnused();
    return NextResponse.json({count:unused.length,bytes:unused.reduce((sum,item)=>sum+item.size,0)});
  }catch{
    return NextResponse.json({error:"Stockage indisponible. Réessayez dans un instant."},{status:503});
  }
}

export async function DELETE(request:NextRequest){
  if(!(await isAuthorizedAdmin(request)))return NextResponse.json({error:"Unauthorized"},{status:401});
  try{
    // Recomputed on the server: the browser never decides which files are deleted.
    const unused=await findUnused();
    for(let i=0;i<unused.length;i+=100)await del(unused.slice(i,i+100).map(item=>item.url));
    return NextResponse.json({ok:true,deleted:unused.length});
  }catch{
    return NextResponse.json({error:"Nettoyage impossible. Réessayez dans un instant."},{status:503});
  }
}
