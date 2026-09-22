import { readFileSync } from 'node:fs';import {parse} from 'dotenv';
const env=parse(readFileSync('.env.local'));
for(const name of ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_SECRET_KEY','SUPABASE_ANON_KEY','VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY']) {const v=env[name]??''; console.log(name,{length:v.length,trimChanged:v!==v.trim(),escapedNewline:v.endsWith('\\n'),jwt:v.startsWith('eyJ'),placeholder:/^(your|<|replace)/i.test(v)});}
const r=await fetch('https://notcookedai.vercel.app/api/generate-recipe',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({desiredDish:'Arroz',servings:2})});console.log('response',{status:r.status,body:(await r.text()).slice(0,1200)});
