import {expect,it} from 'vitest'
import {samples} from '../fixtures'
import {range,reviewResult} from '../features/evidence'
import {blank,documentFor,exportBrief} from '../features/document'
import {readiness} from '../algorithms/readinessScore'
import {type AnalysisResult} from '../services/contract'

const request = 'One page only. Add a separate menu page. No online payments.'
const messages=new Map([['request',request]])
const ref={messageId:'request',label:'Client request'}

it('prefers the exact words over a mismatched offset and handles UTF-16 ranges',()=>{
  expect(range(request,{...ref,quote:'One page',start:8,end:11})).toEqual([0,8])
  expect(range('😀 Word',{...ref,start:3,end:7})).toEqual([3,7])
  expect(range(request,{...ref,quote:'Online checkout',start:0,end:4})).toBeNull()
  expect(range(request,{...ref,start:0,end:800})).toBeNull()
})
it('keeps the photo deadline separate and the booking method open',()=>{
  const sample=samples[0]
  const doc=documentFor(sample,blank())
  expect(doc.blocks.find(b=>b.id==='deadlines')?.lines.map(l=>l.text)).toEqual(['Photos due by 10 January'])
  expect(doc.blocks.find(b=>b.id==='unclear')?.lines.map(l=>l.id)).toEqual(['method','launch'])
})
it('keeps exclusions, conflicting statements and unsupported suggestions out of confirmed scope',()=>{
 const result:AnalysisResult={id:'example',title:'Website',edges:[],nodes:[
  {id:'pay',type:'exclusion',title:'No online payments.',sources:[{...ref,quote:'No online payments.'}]},
  {id:'pages',type:'conflict',title:'Which pages?',sources:[{...ref,quote:'One page only.'},{...ref,quote:'Add a separate menu page.'}]},
  {id:'unsupported',type:'requirement',status:'confirmed',title:'Live menu',sources:[{...ref,quote:'Unrelated text',start:0,end:8}]},
  {id:'unverified',type:'decision',status:'confirmed',title:'Instant confirmation'}
 ]}
 const review=reviewResult(result,messages)
 expect(review.nodes.slice(2)).toMatchObject([{status:'unsupported'},{status:'unsupported'}])
 expect(result.nodes[2]).toMatchObject({status:'confirmed'})
 expect(readiness(review.nodes).total).toEqual(0)
 const exported=exportBrief(documentFor(review,blank()))
 expect(exported).toContain('Explicit exclusions\n• No online payments.')
 expect(exported).not.toMatch(/Confirmed scope|Live menu|Instant confirmation/)
 expect(review.nodes[1].sources?.every(s=>range(request,s)!==null)).toBe(true)
})
