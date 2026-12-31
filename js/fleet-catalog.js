// Stable links use the model IDs shown in the reference viewer. Paint
// colours are art-directed sRGB approximations for our renderer.
export const groups={su:'SU7 系列',yu:'YU7 系列'};
export const finishes={
  capri:['卡布里蓝','#0b87cb',.52],sunset:['赤霞红','#972434',.57],ash:['雅灰','#8d8e92',.49],
  black:['曜石黑','#191d23',.54],lightning:['闪电黄','#f2b313',.49],silver:['太空银','#899198',.78],
  parrot:['鹦鹉绿','#00777a',.57],butterfly:['蝴蝶谷蓝','#1b81ad',.57],
  mountain:['远山青','#527b84',.56],khaki:['冷卡其','#a29a8d',.5],wine:['酒红','#691c2a',.56]
};
export const hides={
  mist:['迷雾紫',0xb4aabb,0x635c71],sand:['砂陶米',0xdac6a8,0x99846c],
  dusk:['暮光红',0x923038,0x522125],dark:['暗夜黑',0x272830,0x181b20],
  yellow:['明黄',0xe7ac25,0x1c1e24],onyx:['黑黄',0x23262c,0xe2a820],scarlet:['黑红',0x242325,0xab1b23],
  track:['赛道红',0xba242f,0x1e1f24],flame:['夜焰黑',0x241f21,0x312727],iris:['鸢尾紫',0xcac1cf,0x826e82],
  mocha:['摩卡棕',0x97674c,0x502f24]
};
export const designs={
  diamond:[19,'钻石'],plum:[20,'梅花'],rice:[20,'米型 · 同色'],dual:[21,'双层锻造梅花'],
  sport:[21,'运动'],u:[21,'U 型'],goldU:[21,'U 型 · 黄圈'],graphite:[21,'锻造 U · 石墨黑'],
  alloy:[21,'锻造 U · 金属钕色'],five:[21,'五辐 · 碳黑'],mirror:[21,'五辐 · 镜面银'],
  lowDrag:[21,'低风阻幻刃'],leaf:[19,'叶片'],star:[21,'星芒'],warrior:[21,'星芒 · 武士黑'],
  ray:[21,'光辐'],prism:[21,'棱镜']
};
const su={group:'su',colors:['capri','sunset','ash','indigoGreen','champagnePink','pearlWhite','sunsetViolet'],
  trims:['mist','sand','dusk','dark'],wheels:['diamond','plum','rice']};
export const cars={
  su7:{...su,name:'SU7',note:'轴距校正 · 新一代外观拟合'},
  max:{...su,name:'SU7 Max',note:'2024 底模 · 新一代前脸改型',colors:[...su.colors,'black'],wheels:['diamond','plum','rice','dual','sport']},
  ultra:{group:'su',name:'SU7 Ultra',note:'2025 造型 · 固定尾翼',colors:['lightning','pearlWhite','silver','parrot','black'],
    trims:['yellow','onyx','scarlet'],wheels:['u','goldU','graphite','alloy'],native:'goldU'},
  yu7:{name:'YU7',group:'yu',note:'长续航版 · 保留原有选项'},
  'yu7-gt':{name:'YU7 GT',group:'yu',note:'GT 运动外观',colors:['indigoGreen','cherryRed','black','pearlWhite','titanium'],
    trims:['track','flame','iris'],wheels:['lowDrag','dual','five','mirror'],native:'dual'},
};
export const models=Object.keys(cars);

