import { z } from 'zod/v4';

const text = z.string().trim().min(1);
const image = z.strictObject({id:text,path:text,purpose:z.enum(['gameplay','style','asset']),kind:z.enum(['screenshot','concept','asset-sheet','other'])});
const observation = z.strictObject({id:text,imageId:text,description:text,evidence:text});
const hypothesis = z.strictObject({id:text,description:text,observationIds:z.array(text).min(1),uncertainty:text,status:z.enum(['pending','confirmed','rejected','needs-reconfirmation']),confirmation:text.optional(),basisHash:z.string().regex(/^sha256:[a-f0-9]{64}$/).optional(),intentRefs:z.array(z.strictObject({kind:z.enum(['entity','mechanic']),id:text})).min(1).optional(),assetRefs:z.array(z.strictObject({id:text,animations:z.array(text)})).optional()});
const question = z.strictObject({id:text,description:text,imageIds:z.array(text).min(1)});
export const ReferenceGameplayModelSchema = z.strictObject({
  observations:z.array(observation),
  hypotheses:z.array(z.strictObject({id:text,description:text,observationIds:z.array(text).min(1),uncertainty:text})),
  questions:z.array(question),
});

/** A separate record; confirmations and observations must never become image facts. */
export const ReferenceGameplaySchema = z.strictObject({
  format:z.literal('reference-gameplay/v1'),
  images:z.array(image).min(1), observations:z.array(observation), hypotheses:z.array(hypothesis), questions:z.array(question),
}).superRefine((record,ctx)=>{
  const ids=new Set<string>();
  for(const entry of [...record.images,...record.observations,...record.hypotheses,...record.questions]){
    if(ids.has(entry.id))ctx.addIssue({code:'custom',message:`重复的标识：${entry.id}`});
    ids.add(entry.id);
  }
  const images=new Map(record.images.map(item=>[item.id,item]));
  const observations=new Set(record.observations.map(item=>item.id));
  if(!record.images.some(item=>item.purpose==='gameplay' && (item.kind==='screenshot'||item.kind==='concept')))ctx.addIssue({code:'custom',message:'缺少可用的玩法参考图'});
  for(const item of record.observations){
    const source=images.get(item.imageId);
    if(!source || source.purpose!=='gameplay' || (source.kind!=='screenshot'&&source.kind!=='concept'))ctx.addIssue({code:'custom',message:`观察 ${item.id} 缺少可用玩法图片：${item.imageId}`});
  }
  for(const item of record.hypotheses){
    for(const id of item.observationIds)if(!observations.has(id))ctx.addIssue({code:'custom',message:`假设 ${item.id} 引用了不存在的观察：${id}`});
    if((item.status==='confirmed'||item.status==='rejected')&&!item.confirmation)ctx.addIssue({code:'custom',message:`假设 ${item.id} 缺少用户确认依据`});
  }
  for(const item of record.questions)for(const id of item.imageIds)if(!images.has(id))ctx.addIssue({code:'custom',message:`待核实事项 ${item.id} 引用了不存在的图片：${id}`});
});
export type ReferenceGameplay = z.infer<typeof ReferenceGameplaySchema>;
