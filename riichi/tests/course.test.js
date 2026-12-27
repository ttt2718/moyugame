import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lessons} from '../src/lessons.js'
import {manualState,analyze} from '../src/analysis.js'
import {tileKey} from '../src/art.js'
test('24 complete three-choice lessons, valid hands and linkable examples',()=>{
 assert.equal(lessons.length,24)
 assert.equal(new Set(lessons.map(x=>x.group)).size,6)
 for(const [index,l] of lessons.entries()){
    assert.equal(l.blocks.length,3)
    assert.equal(l.quiz.options.length,3)
    assert.ok(l.quiz.options[l.quiz.answer])
    assert.ok(l.quiz.explain)
    for(const b of [...l.blocks,l.quiz]){
       if(!b.tiles)continue
       assert.ok(b.tiles.length<=14)
       for(const t of b.tiles){
          assert.match(t,/^(?:[mps]\d|z[1-7])$/)
          assert.ok(b.tiles.filter(p=>tileKey(p)===tileKey(t)).length<=4)
       }
       if(b.tiles.length>=13&&![2,11,20].includes(index+1)&&b!==l.quiz){
          const a=analyze(manualState(b.tiles,[],{wind:1}))
          assert.ok(Number.isInteger(a.shanten))
          if(b.tiles.length===14)assert.ok(a.rows.length)
       }
    }
 }
})
