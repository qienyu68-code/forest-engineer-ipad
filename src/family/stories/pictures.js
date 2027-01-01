import {course} from 'device:course'
// Pictures are drawn when the private data file is assembled.
export function illustrations(){
  const {fox,small:images,pages}=course.pictures
  let number=0
  function scene(story,index,open=true,variant=''){
    const revealed=open||index===5&&variant==='thumb'
    const img=pages[story.id][index][Number(revealed)]
    const unique='storySky'+(++number)
    return img.replace(/storySky[0-9]+/g,unique)
  }
  const small=(key,size=64)=>images[key].replace('width="64" height="64"', 'width="'+size+'" height="'+size+'"')
  return {scene,small,fox}
}
