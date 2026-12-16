import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { buildTextRequest, carryOnError, parseTextResponse, ReferenceGameplayModelSchema, ReferenceGameplaySchema, STYLE_MEDIA_TYPES, STRUCTURED_CALL_ATTEMPTS, UPSTREAM_TIMEOUT_MS, textModelOf, textUsageOf, type CallFailure, type LedgerCall, type ReferenceGameplay, type TextTransport } from '@game-maker/contracts';
export type AnalyzeGameplayInput={images:ReferenceGameplay['images'];requirement:string;transport:TextTransport;cwd?:string;fetchImpl?:typeof fetch;timeoutMs?:number};
export type AnalyzeGameplayResult={record:ReferenceGameplay;ledger:LedgerCall[]};
export class AnalyzeGameplayError extends Error {
  constructor(message:string,readonly kind:'invalid'|'upstream') {super(message);this.name='AnalyzeGameplayError';}
}

/** Fingerprint the evidence and requirement that a human is asked to confirm. */
export function gameplayBasisHashes(value:unknown,requirement:string,cwd=process.cwd()):Record<string,string>{
  const record=ReferenceGameplaySchema.parse(value);
  const imageDigests=new Map(record.images.map(image=>[image.id,createHash('sha256').update(fs.readFileSync(path.resolve(cwd,image.path))).digest('hex')]));
  const observations=new Map(record.observations.map(item=>[item.id,item]));
  const images=new Map(record.images.map(item=>[item.id,item]));
  return Object.fromEntries(record.hypotheses.map(item=>{
    const evidence=item.observationIds.map(id=>{const observation=observations.get(id)!;const image=images.get(observation.imageId)!;return {observation,image:{id:image.id,purpose:image.purpose,kind:image.kind},digest:imageDigests.get(image.id)};});
    const basis={requirement,description:item.description,uncertainty:item.uncertainty,evidence};
    return [item.id,`sha256:${createHash('sha256').update(JSON.stringify(basis)).digest('hex')}`];
  }));
}

/** Generates proposals only. Human confirmation is always a separate step. */
export async function analyzeGameplay(input:AnalyzeGameplayInput):Promise<AnalyzeGameplayResult>{
  const sources=ReferenceGameplaySchema.safeParse({format:'reference-gameplay/v1',images:input.images,observations:[],hypotheses:[],questions:[]});
  if(!sources.success)throw new Error(`玩法图片清单无效：${sources.error.issues.map(issue=>issue.message).join('；')}`);
  if(!input.requirement.trim())throw new Error('玩法分析需要用户需求');
  const eligible=input.images.filter(item=>item.purpose==='gameplay'&&(item.kind==='screenshot'||item.kind==='concept'));
  if(!eligible.length)throw new Error('缺少可用于玩法分析的参考图');
  const cwd=input.cwd??process.cwd();
  const images=eligible.map(item=>{
    const mediaType=STYLE_MEDIA_TYPES[path.extname(item.path).toLowerCase()];
    if(!mediaType)throw new Error(`不支持的参考图格式：${item.path}`);
    return {mediaType,base64:fs.readFileSync(path.resolve(cwd,item.path)).toString('base64')};
  });
  const prompt=`根据用户要求分析参考画面玩法。用户要求：${input.requirement}\n图片按顺序对应：${eligible.map((item,index)=>`${index+1}: ${item.id} (${item.kind})`).join('；')}。只记录画面中可指出的可见事实和位置；对操作、角色身份和规则提出假设并标出不确定性；无法确认的写入 questions。概念图只能表示视觉设想。文字要求优先于图片推测；存在影响目标的冲突时列入待核实事项。不要把推测当事实，不要声称用户已确认，也不要复制已有游戏的具体角色或素材。`;
  const req=buildTextRequest({transport:input.transport,prompt,toolName:'emit_reference_gameplay',toolDescription:'返回画面观察、玩法假设和待核实事项。',schema:ReferenceGameplayModelSchema,maxTokens:16000,images});
  const started=Date.now();let last='';const failures:CallFailure[]=[];
  const entry=(attempts:number):LedgerCall=>({step:'analyze-reference',target:'reference-gameplay',upstream:'messages',ms:Date.now()-started,attempts,requestedModel:textModelOf(input.transport),...(failures.length?{failures:[...failures]}:{})});
  const fail=(message:string,attempts:number,reason:CallFailure):never=>{failures.push(reason);const error=new AnalyzeGameplayError(message,'upstream');carryOnError(error,{ledger:[entry(attempts)]});throw error;};
  for(let attempt=1;attempt<=STRUCTURED_CALL_ATTEMPTS;attempt++){
    const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),input.timeoutMs??UPSTREAM_TIMEOUT_MS);
    let res:Response;
    try {res=await (input.fetchImpl??fetch)(req.url,{method:'POST',headers:req.headers,body:req.body,signal:ctl.signal});}
    catch(e){fail(`玩法分析上游连接失败：${e instanceof Error?e.message:String(e)}`,attempt,ctl.signal.aborted?'timeout':'http');}
    finally {clearTimeout(timer);}
    if(!res!.ok)fail(`玩法分析上游返回 HTTP ${res!.status}`,attempt,'http');
    let body:unknown;
    try {body=await res!.json();} catch {fail('玩法分析上游返回的内容不是 JSON',attempt,'http');}
    const parsed=parseTextResponse({transport:input.transport,body,toolName:'emit_reference_gameplay',schema:ReferenceGameplayModelSchema});
    if(!parsed.ok){last=parsed.detail;failures.push(parsed.failure);continue;}
    const record=ReferenceGameplaySchema.safeParse({format:'reference-gameplay/v1',images:input.images,...parsed.value,hypotheses:parsed.value.hypotheses.map(item=>({...item,status:'pending'}))});
    if(!record.success){last=record.error.issues.map(issue=>issue.message).join('；');failures.push('schema');continue;}
    const hashes=gameplayBasisHashes(record.data,input.requirement,cwd);
    const withHashes={...record.data,hypotheses:record.data.hypotheses.map(item=>({...item,basisHash:hashes[item.id]!}))};
    const usage=textUsageOf(input.transport,body);
    return {record:withHashes,ledger:[{...entry(attempt),...(usage.model?{model:usage.model}:{}),...(usage.usage?{usage:usage.usage}:{})}]};
  }
  const error=new AnalyzeGameplayError(`玩法分析未通过校验：${last}`,'invalid');carryOnError(error,{ledger:[entry(STRUCTURED_CALL_ATTEMPTS)]});throw error;
}
