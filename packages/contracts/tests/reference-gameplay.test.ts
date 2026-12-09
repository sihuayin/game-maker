import { describe, expect, it } from 'vitest';
import { ReferenceGameplaySchema } from '../src/reference-gameplay.js';
const example = {
  format:'reference-gameplay/v1',
  images:[{id:'map',path:'map.png',purpose:'gameplay',kind:'screenshot'}],
  observations:[{id:'road',imageId:'map',description:'道路穿过树林',evidence:'画面中央'}],
  hypotheses:[{id:'defend',description:'在道路旁建塔防御',observationIds:['road'],uncertainty:'未显示操作',status:'confirmed',confirmation:'用户确认'}],
  questions:[]
};
describe('参考画面玩法分析记录',()=>{
  it('保留来源、观察、假设与用户确认',()=>expect(ReferenceGameplaySchema.safeParse(example).success).toBe(true));
  it('拒绝缺少依据的确认以及不存在的观察引用',()=>{
    expect(ReferenceGameplaySchema.safeParse({...example,hypotheses:[{...example.hypotheses[0],confirmation:''}]}).success).toBe(false);
    expect(ReferenceGameplaySchema.safeParse({...example,hypotheses:[{...example.hypotheses[0],observationIds:['missing']}]}).success).toBe(false);
  });
});
