import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
const env=parse(readFileSync('.env.local'));
const base=(env.SUPABASE_URL||env.VITE_SUPABASE_URL).replace(/\/$/,'');
const key=env.SUPABASE_SERVICE_ROLE_KEY;
const headers={apikey:key,Authorization:`Bearer ${key}`};
const uid='ade8e68f-bfcc-4d50-8247-0e418a560adf';
const checks=[
 ['profile',`${base}/rest/v1/profiles?id=eq.${uid}&select=id,plan,preferences`,headers],
 ['auth-user',`${base}/auth/v1/admin/users/${uid}`,headers],
 ['schema',`${base}/rest/v1/`,{...headers,Accept:'application/openapi+json'}],
];
for(const [name,url,h] of checks){
 try{const r=await fetch(url,{headers:h,signal:AbortSignal.timeout(15000)});const j=await r.json();
 if(name==='profile') console.log(name,{status:r.status,rows:Array.isArray(j)?j.length:undefined,error:j.code,preferencesPresent:Array.isArray(j)&&j[0]?Object.keys(j[0].preferences??{}):[]});
 if(name==='auth-user') console.log(name,{status:r.status,exists:!!j.id,metadataKeys:Object.keys(j.user_metadata??{}),preferencesPresent:!!j.user_metadata?.preferences});
 if(name==='schema') console.log(name,{status:r.status,quotaRpc:!!j.paths?.['/rpc/apply_recipe_daily_quota'],profileColumns:Object.keys(j.definitions?.profiles?.properties??{})});
 }catch(e){console.log(name,{error:e.name,message:e.message})}
}
const r=await fetch('https://notcookedai.vercel.app/api/generate-recipe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({desiredDish:'Arroz con tomate',servings:2}),signal:AbortSignal.timeout(20000)});
const j=await r.json().catch(()=>({})); console.log('production-unauthenticated',{status:r.status,code:j.code,error:j.error,details:j.details});
