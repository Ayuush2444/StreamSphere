import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export const storageRoot = resolve(process.env.MEDIA_ROOT ?? fileURLToPath(new URL('../media-storage/',import.meta.url)));
export function locate(key) {
  if (!/^[a-zA-Z0-9_.-]+$/.test(key) || key==='.' || key==='..') throw new Error('Invalid storage key');
  return join(storageRoot,key);
}

export async function putSource(key, bytes) {
  await mkdir(storageRoot,{recursive:true});
  const temporary=locate(randomUUID()+'.part');
  try {
    await writeFile(temporary,bytes,{flag:'wx'});
    await rename(temporary,locate(key));
  } finally {
    await unlink(temporary).catch(error=>{if(error.code!=='ENOENT')throw error;});
  }
}
