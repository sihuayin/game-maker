import { describe, expect, it } from 'vitest';
import { analyzeGameplay } from '../src/analyze-gameplay.js';
const image={id:'scene',path:'fixtures/reference/halt-dusk.png',purpose:'gameplay' as const,kind:'screenshot' as const};
describe('参考画面玩法分析',()=>{
  it('将画面观察和未确认玩法假设分开，并保留图片来源',async()=>{
    let sent='';
    const response={observations:[{id:'road',imageId:'scene',description:'画面中有道路',evidence:'中央'}],hypotheses:[{id:'defend',description:'玩家在道路旁防守',observationIds:['road'],uncertainty:'图片未显示操作'}],questions:[]};
    const fetchImpl=(async (_url: unknown,init: RequestInit)=>{sent=String(init.body);return {ok:true,json:async()=>({content:[{type:'tool_use',name:'emit_reference_gameplay',input:response}],stop_reason:'tool_use'})} as Response;}) as typeof fetch;
    const {record}=await analyzeGameplay({images:[image],requirement:'参考图片玩法',transport:{baseUrl:'http://example.test',apiKey:'k'},fetchImpl});
    expect(record.images[0]?.path).toBe(image.path);
    expect(record.observations[0]?.description).toBe('画面中有道路');
    expect(record.hypotheses[0]?.status).toBe('pending');
    expect(sent).toContain('image/png');
  });
});
