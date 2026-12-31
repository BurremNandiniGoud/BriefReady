import {useMemo} from 'react'
import {useWorkspace} from '../store/workspace'
import {isItem, type SourceReference, type AnalysisResult} from '../services/contract'

export function range(text: string, s: SourceReference) {
  if (s.start !== undefined && s.end !== undefined && s.end > s.start && s.end <= text.length && (!s.quote || s.quote===text.slice(s.start,s.end)) && text.slice(s.start,s.end).trim())
    return [s.start, s.end]
  const start = s.quote?.trim() ? text.indexOf(s.quote) : -1
  return start < 0 ? null : [start, start + s.quote!.length]
}

// Keep the service snapshot intact. A display-only check protects the review,
// graph and exports if an integration supplies a bad or absent reference.
export function reviewResult(data: AnalysisResult,messages: Map<string,string>):AnalysisResult {
  return {...data,nodes:data.nodes.map(n=>{
    if(!isItem(n)||n.status!=='confirmed'||n.scenarioId||n.applicable===false)return n
    if(n.sources?.some(s=>range(messages.get(s.messageId)??'',s)))return n
    return {...n,status:'unsupported' as const}
  })}
}

export function useReview(){
  const data=useWorkspace(s=>s.data), messages=useWorkspace(s=>s.messages),mode=useWorkspace(s=>s.mode)
  return useMemo(()=> data && mode==='live'? reviewResult(data,messages):data,[data,messages,mode])
}
