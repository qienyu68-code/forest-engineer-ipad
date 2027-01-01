// A goal ends a move, so no path may rely on crossing another goal.
export const exits=[2,6,34]
export const boards=[
  [3,8,9,10,12,20,22,24,27,29,31],
  [1,5,9,10,12,15,22,24,26,31],
  [3,8,9,13,18,22,26,30,32]
]
export const allowedStep=(loc,to,walls)=>to>=0&&to<35&&!walls.includes(to)&&
  Math.abs(loc%7-to%7)+Math.abs(Math.floor(loc/7)-Math.floor(to/7))===1
