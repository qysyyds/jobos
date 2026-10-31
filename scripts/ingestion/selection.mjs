import {resolve} from 'node:path';
import {hash} from './pipeline.mjs';
export function parseShard(args){
 const i=args.indexOf('--shard');if(i<0)return null;
 const match=/^(\d+)\/(\d+)$/.exec(args[i+1]||'');
 if(!match)throw new Error('Shard must be INDEX/TOTAL');
 const index=Number(match[1]),total=Number(match[2]);
 if(total<1||total>64||index>=total)throw new Error('Invalid shard range');
 return {index,total};
}
export function selectSources(registry,args){
 const i=args.indexOf('--scope');if(i>=0&&!args[i+1])throw new Error('Missing scope');
 const providerIndex=args.indexOf('--provider');if(providerIndex>=0&&!args[providerIndex+1])throw new Error('Missing provider');
 const shard=parseShard(args);
 return registry.filter(c=>(i<0||c.scope===args[i+1])&&(providerIndex<0||c.provider===args[providerIndex+1])&&(!shard||Number.parseInt(hash(`${c.provider}:${c.board}`).slice(0,8),16)%shard.total===shard.index));
}
export function ingestionDir(args){const shard=parseShard(args);return resolve('work/ingestion',shard?`shard-${shard.index}-of-${shard.total}`:'.');}
