// Original, built-in picture game. Keys are permanent, in groups of five.
// This list has no dependency on any selected books or course files.
export const themes = [
  ['动物好朋友','Animal friends','cat 猫 🐱|dog 狗 🐶|rabbit 兔子 🐰|panda 熊猫 🐼|fox 狐狸 🦊'],
  ['农场醒啦','On the farm','cow 奶牛 🐮|pig 猪 🐷|horse 马 🐴|sheep 绵羊 🐑|duck 鸭子 🦆'],
  ['一篮水果','Fruit basket','apple 苹果 🍎|banana 香蕉 🍌|pear 梨 🍐|grape 葡萄 🍇|peach 桃子 🍑'],
  ['早餐时间','Breakfast','bread 面包 🍞|milk 牛奶 🥛|egg 鸡蛋 🥚|pancake 薄煎饼 🥞|cheese 奶酪 🧀'],
  ['我的小脸','My face','eye 眼睛 👁️|ear 耳朵 👂|nose 鼻子 👃|mouth 嘴巴 👄|tooth 牙齿 🦷'],
  ['彩虹画室','Colors','red 红色 🔴|yellow 黄色 🟡|blue 蓝色 🔵|green 绿色 🟢|purple 紫色 🟣'],
  ['穿好出门','Getting dressed','hat 帽子 🎩|shirt 上衣 👕|dress 连衣裙 👗|sock 袜子 🧦|shoe 鞋子 👟'],
  ['装好书包','School bag','pencil 铅笔 ✏️|book 书 📕|ruler 尺子 📏|pen 钢笔 🖊️|bag 书包 🎒'],
  ['出发啦','On the go','car 汽车 🚗|bus 公交车 🚌|train 火车 🚂|bike 自行车 🚲|plane 飞机 ✈️'],
  ['天空剧场','In the sky','sun 太阳 ☀️|moon 月亮 🌙|star 星星 ⭐|cloud 云朵 ☁️|rainbow 彩虹 🌈'],
  ['花园侦探','Garden bugs','bee 蜜蜂 🐝|ant 蚂蚁 🐜|butterfly 蝴蝶 🦋|snail 蜗牛 🐌|ladybug 瓢虫 🐞'],
  ['海底寻宝','Under the sea','fish 鱼 🐟|crab 螃蟹 🦀|whale 鲸 🐳|dolphin 海豚 🐬|octopus 章鱼 🐙'],
  ['蔬菜小铺','Vegetable shop','carrot 胡萝卜 🥕|corn 玉米 🌽|tomato 番茄 🍅|potato 土豆 🥔|cucumber 黄瓜 🥒'],
  ['我的房间','My room','bed 床 🛏️|chair 椅子 🪑|door 门 🚪|clock 时钟 🕰️|sofa 沙发 🛋️'],
  ['玩具派对','Toy party','ball 球 ⚽|kite 风筝 🪁|balloon 气球 🎈|robot 机器人 🤖|teddy 玩具熊 🧸'],
  ['森林探险','In the forest','tree 树 🌳|leaf 树叶 🍃|flower 花 🌷|mushroom 蘑菇 🍄|rock 石头 🪨'],
  ['动物巡游','At the zoo','lion 狮子 🦁|tiger 老虎 🐯|monkey 猴子 🐵|elephant 大象 🐘|giraffe 长颈鹿 🦒'],
  ['野餐去喽','Picnic time','sandwich 三明治 🥪|pizza 披萨 🍕|cake 蛋糕 🍰|cookie 饼干 🍪|watermelon 西瓜 🍉'],
  ['小小乐队','Our band','drum 鼓 🥁|piano 钢琴 🎹|guitar 吉他 🎸|violin 小提琴 🎻|trumpet 小号 🎺'],
  ['建造小镇','Build a town','house 房子 🏠|school 学校 🏫|castle 城堡 🏰|bridge 桥 🌉|tent 帐篷 ⛺']
].map(([title,english,line],index)=>({
  title,english,index,words:line.split('|').map(item=>{
    const [key,zh,art]=item.split(' ')
    return {key,zh,art,group:index}
  })
}))
export const byKey=Object.fromEntries(themes.flatMap(theme=>theme.words.map(w=>[w.key,w])))
export const keys=Object.keys(byKey)
