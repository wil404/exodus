import { spawn } from 'node:child_process';
import process from 'node:process';
import { createServer, preview } from 'vite';

const host={host:'127.0.0.1',port:0};
const production=process.env.EXODUS_TEST_PRODUCTION==='1';
const server=production?await preview({preview:host}):await createServer({server:host});
try {
  if('listen' in server) await server.listen();
  const address=server.httpServer?.address();
  if(!address||typeof address==='string') throw new Error('Vite did not open a TCP port');
  const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...process.argv.slice(2)],{
    stdio:'inherit',
    env:{...process.env,EXODUS_TEST_URL:'http://127.0.0.1:'+address.port}
  });
  const result=await new Promise((resolve,reject)=>{
    child.once('error',reject);
    child.once('exit',code=>resolve(code??1));
  });
  process.exitCode=result;
} finally {
  await server.close();
}
