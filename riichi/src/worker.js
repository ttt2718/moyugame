import {Engine} from './engine.js'
import {analyze,manualState} from './analysis.js'
let engine
self.onmessage=({data:{id,type,payload}})=>{
  try{
    if(type==='manual'||type==='analyze'){
      const state=type==='manual'?manualState(payload.hand,payload.dora,payload):payload
      self.postMessage({id,analysis:analyze(state)})
      return
    }
    if(type==='new')engine=new Engine(payload)
    else if(type==='restore')engine=Engine.restore(payload)
    else if(type==='step')engine.step()
    else if(type==='act')engine.act(payload)
    const state=engine.state()
    self.postMessage({id,state,save:engine.save()})
  }catch(error){self.postMessage({id,error:error.message||'暂时无法计算'})}
}
