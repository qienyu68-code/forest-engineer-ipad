import * as T from 'three'
import {Builder} from './mesh.js'

const fur='#ee7734',cream='#fff5d7',ink='#342539',blue='#316ab2',red='#db4434'
function part(group,mat,x,y,z,draw){
  const b=new Builder();draw(b)
  const mesh=b.mesh(mat)
  mesh.position.set(x,y,z);group.add(mesh)
  return mesh
}
function group(parent,x,y,z){
  const g=new T.Group();g.position.set(x,y,z)
  parent.add(g);return g
}
// All characters are built from small geometric parts, with separate pivots.
export function fox(mat){
  const root=new T.Group(),body=group(root,0,.36,0)
  const legs=[],arms=[]
  for(const s of [-1,1]){
    legs.push(part(body,mat,s*.18,.05,0,b=>{
      b.box(-.119,-.28,-.14,.24,.29,.28,blue)
      b.box(-.125,-.40,-.155,.25,.17,.36,'#56372e')
      b.box(-.13,-.42,-.155,.26,.055,.37,'#eeb058')
    }))
    arms.push(part(body,mat,s*.33,.44,0,b=>{
      b.box(-.085,-.26,-.12,.17,.35,.24,fur)
      b.box(-.087,-.36,-.115,.174,.15,.23,'#693735')
    }))
  }
  part(body,mat,0,0,0,b=>{
    b.box(-.27,0,-.2,.54,.54,.4,'#47aca5')
    b.box(-.25,-.03,-.21,.50,.28,.46,blue)
    b.box(-.29,.41,-.22,.58,.13,.5,'#ffd244')
    b.box(-.18,.25,.24,.3,.16,.055,'#ffb930')
    b.box(-.21,.09,-.33,.42,.36,.16,'#e89b53')
    b.box(-.24,.32,-.35,.48,.11,.18,'#af4d31')
    b.box(-.065,.23,-.37,.13,.12,.04,'#ffdf75')
  })
  const head=group(body,0,.51,0)
  part(head,mat,0,0,0,b=>{
    b.box(-.427,0,-.31,.854,.655,.64,fur)
    b.box(-.4,0,.222,.8,.205,.14,cream)
    b.box(-.46,.08,.16,.92,.145,.216,cream)
    b.box(-.20,.05,.315,.4,.18,.16,cream)
    b.box(-.098,.168,.426,.196,.1,.076,ink)
    for(const s of [-1,1]){
      b.box(s*.308-.124,.58,-.19,.248,.31,.234,fur)
      b.box(s*.34-.092,.875,-.19,.184,.087,.234,ink)
      b.box(s*.316-.073,.675,.04,.146,.147,.022,'#ffb78e')
      b.box(s*.217-.052,.236,.323,.104,.145,.03,ink)
      b.box(s*.214-.032,.338,.35,.046,.043,.016,'#ffffff')
      b.box(s*.323-.062,.185,.368,.124,.045,.02,'#ff9c7a')
    }
  })
  const tail=part(body,mat,0,.10,-.17,b=>{
    b.box(-.10,0,-.39,.20,.2,.42,fur)
    b.box(-.146,.08,-.64,.292,.28,.34,fur)
    b.box(-.14,.115,-.80,.28,.266,.20,cream)
  })
  return {root,animate(t,moving,fly){
    const sway=moving?Math.sin(t*12):0
    legs[0].rotation.x=sway*.7-(fly?.55:0);legs[1].rotation.x=-sway*.7-(fly?.55:0)
    arms.forEach((a,i)=>{a.rotation.x=(i?1:-1)*sway*.47;a.rotation.z=(i?1:-1)*(fly?1.28:.08)})
    body.position.y=.39+.02*Math.sin(t*3)+Math.abs(sway)*.09+(fly?.06*Math.cos(t*4):0)
    head.rotation.y=moving?0:.085*Math.sin(t*2)
    tail.rotation.y=.44*Math.sin(t*4);tail.rotation.x=.1+.15*Math.sin(t*3)
  }}
}
export function hen(mat,baby){
  const root=new T.Group()
  const feathers=baby?'#ffe06e':cream
  part(root,mat,0,0,0,b=>{
    for(const s of [-1,1]){
      b.box(.128*s-.043,0,-.055,.086,.2,.16,'#ec8529')
      b.box(.128*s-.061,.01,-.045,.122,.06,.20,'#ec8529')
      b.box(.27*s-.04,.27,-.24,.08,.19,.37,baby?'#fabc4c':'#f0dbb0')
    }
    b.box(-.24,.15,-.29,.48,.39,.60,feathers)
    b.box(-.18,.33,-.39,.36,.32,.19,feathers)
  })
  const head=part(root,mat,0,.47,.18,b=>{
    b.box(-.21,-.09,-.13,.42,.39,.39,feathers)
    b.box(-.10,.012,.25,.20,.102,.15,'#ff9c2d')
    if(!baby){
      b.box(-.077,-.089,.25,.154,.097,.073,red)
      b.box(-.066,.30,-.032,.132,.094,.21,red)
      b.box(-.066,.39,.036,.132,.07,.083,red)
    }
    for(const s of [-1,1])b.box(s*.123-.031,.14,.25,.062,.07,.02,ink)
  })
  if(baby)root.scale.setScalar(.66)
  return {root,animate(t){
    head.rotation.x=Math.max(0,Math.sin(t*2.5))**6*.75
    head.rotation.y=.18*Math.sin(t*3)
  }}
}
export function postie(mat){
  const root=new T.Group()
  part(root,mat,0,0,0,b=>{
    const navy='#284266',teal='#168886'
    for(const i of [-1,1])b.box(i*.172-.13,0,-.1,.26,.116,.36,'#ee8732')
    b.box(-.33,.095,-.27,.66,.77,.54,navy)
    b.box(-.26,.16,.137,.52,.6,.178,cream)
    b.box(-.35,.76,-.295,.7,.52,.59,navy)
    b.box(-.32,.76,.177,.64,.35,.14,cream)
    for(const i of [-1,1]){
      b.box(i*.161-.045,.94,.309,.09,.12,.02,ink)
      b.box(i*.38-.075,.27,-.13,.15,.45,.26,navy)
    }
    b.box(-.108,.82,.30,.216,.11,.19,'#ff922e')
    b.box(-.36,.638,-.31,.72,.12,.68,'#ff7f43')
    b.box(-.38,1.205,-.318,.76,.17,.68,teal)
    b.box(-.307,1.364,-.282,.614,.062,.53,teal)
    b.box(-.332,1.19,.338,.664,.068,.19,navy)
    b.box(-.084,1.255,.354,.168,.11,.04,'#ffe574')
    b.box(.071,.26,.244,.295,.22,.16,'#c76f3a')
    b.box(.065,.368,.397,.307,.133,.028,'#ffd37d')
  })
  return root
}
export function rotor(mat){
  const root=new T.Group()
  for(let i=0;i<4;i++){
    const arm=group(root,0,0,0)
    arm.rotation.z=i*Math.PI/2
    part(arm,mat,0,0,0,b=>{
      b.box(-.1,0,-.13,.21,3.8,.25,'#7b4a39')
      b.box(.1,1,-.1,.78,2.8,.15,'#fff8e6')
      b.box(.1,3.15,-.11,.8,.36,.19,'#e26a39')
      for(let j=1;j<=3;j++)b.box(0,j,.043,.9,.048,.05,'#c87e41')
    })
  }
  part(root,mat,0,0,0,b=>b.box(-.32,-.32,-.26,.64,.64,.52,'#ec983b'))
  root.position.set(5.5,12.75,-14.43)
  return root
}
