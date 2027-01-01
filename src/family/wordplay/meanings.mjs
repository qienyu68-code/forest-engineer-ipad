import {course} from 'device:course'
const {words,byLine,byBook}=course.glossary
export function gloss(bookId,lineKey,index,token,cat){
  if(typeof token!=='string')return ''
  const word=token.toLowerCase().replaceAll('’',"'")
  const key=bookId+'-'+lineKey
  if(key==='mom-4'&&word==='a'&&index===3)return '一颗'
  for(const source of [byLine[key],byBook[bookId],words]){
    if(source&&Object.hasOwn(source,word)&&typeof source[word]==='string')return source[word]
  }
  return cat?.by?.[word]?.zh||''
}
