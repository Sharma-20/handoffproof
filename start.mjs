import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const envFile=fileURLToPath(new URL('.env',import.meta.url));
if(existsSync(envFile))process.loadEnvFile(envFile);
const {createApp}=await import('./server.mjs');
const port=Number(process.env.PORT||4387);
const host=process.env.HANDOFFPROOF_BIND||'127.0.0.1';
createApp().listen(port,host,()=>console.log(`HandoffProof listening on ${host}:${port}`));
