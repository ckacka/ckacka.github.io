export type Tool = {
  id: number
  name: string
  desc: string
  icon: string
  category: string
  url: string
}

export type DiscoverCard = {
  id: number
  title: string
  url: string
  icon: string
  expanded: boolean
}

export const toolsData: Tool[] = [
  { id: 1, name: '妙笔生花', desc: 'AI 辅助的文本创作工具', icon: 'edit_note', category: 'AI', url: 'https://ckacka.github.io/tools/mbsh.html' },
  { id: 2, name: '菜谱助手', desc: '智能菜谱生成与查询', icon: 'restaurant_menu', category: 'AI', url: 'https://ckacka.github.io/tools/aifood.html' },
  { id: 3, name: '树洞应用市场', desc: '一个万能口袋', icon: 'shopping_bag', category: '应用市场', url: 'https://ckacka.github.io/appmarket.html' },
  { id: 4, name: '二维码生成器', desc: '快速生成二维码', icon: 'qr_code', category: '二维码', url: 'https://ckacka.github.io/tools/qrcode.html' },
  { id: 5, name: '商务候车区查询', desc: '查询铁路商务候车区', icon: 'train', category: '铁路', url: 'https://ckacka.github.io/tools/railwayswz.html' },
  { id: 6, name: '铁路温馨服务', desc: '铁路相关服务查询', icon: 'luggage', category: '铁路', url: 'https://ckacka.github.io/tools/railwaywxfw.html' },
  { id: 7, name: '树洞便签', desc: '清爽的记事便签', icon: 'note', category: '文字', url: 'https://ckacka.github.io/tools/sdnote.html' },
  { id: 8, name: '随机生词', desc: '随机生成词汇', icon: 'sort_by_alpha', category: '文字', url: 'https://ckacka.github.io/tools/sjsc.html' },
  { id: 9, name: '南苑台配', desc: '音视频播放与服务', icon: 'live_tv', category: '音视频', url: 'https://ckacka.github.io/tools/southparktw.html' },
  { id: 10, name: '数字电视', desc: '在线数字电视与广播', icon: 'tv', category: '音视频', url: 'https://ckacka.github.io/tools/tvradio.html' },
  { id: 11, name: '视频播放器', desc: '在线视频播放', icon: 'movie', category: '音视频', url: 'https://ckacka.github.io/tools/videoplayer.html' },
  { id: 12, name: '免费小说王', desc: '免费小说王', icon: 'book', category: '小说', url: 'https://ckacka.github.io/tools/freebooks.html' },
  { id: 13, name: '树洞翻译', desc: '让语言不再是沟通的壁垒', icon: 'translate', category: '翻译', url: 'https://ckacka.github.io/tools/translate.html' },
  { id: 14, name: '树洞翻译急救包', desc: '出国翻译急救包', icon: 'sos', category: '翻译', url: 'https://ckacka.github.io/tools/tsos.html' },
  { id: 15, name: '树洞短视频', desc: '这里有一些好「康」的～', icon: 'auto_awesome_motion', category: '音视频', url: 'https://ckacka.github.io/tools/shortvideo.html' },
  { id: 16, name: '树洞天气助手', desc: '冷暖先知', icon: 'thunderstorm', category: '天气', url: 'https://ckacka.github.io/tools/weather.html' },
  { id: 17, name: '复古相机', desc: '复古3GS相机', icon: 'photo_camera', category: '相机', url: 'https://ckacka.github.io/tools/oldcamera.html' },
  { id: 18, name: '隐秘的档案', desc: '休闲小游戏', icon: 'sports_esports', category: '游戏', url: 'https://ckacka.github.io/games/ymdda.html' },
  { id: 19, name: '宇宙生日映像', desc: '查看你出生那晚的星空', icon: 'stars', category: '查询', url: 'https://ckacka.github.io/tools/universebirthday.html' },
  { id: 20, name: '宝贝回家', desc: '寻找走失儿童', icon: 'volunteer_activism', category: '公益', url: 'https://ckacka.github.io/tools/babycomehome.html' },
  { id: 21, name: '屏幕尺子', desc: '精准测量物体尺寸', icon: 'square_foot', category: '测量', url: 'https://ckacka.github.io/tools/ruler.html' },
  { id: 22, name: "Aunt's call", desc: 'おばさんからの電話', icon: 'question_mark', category: '未分类', url: 'https://ckacka.github.io/tools/egg/call.html' },
]

export const defaultCards: DiscoverCard[] = [
  { id: 101, title: '计算器', url: 'https://tool.browser.qq.com/calculator?addressbar=hide&callfrom=gongjuxiang', icon: 'calculate', expanded: false },
  { id: 102, title: '今日快讯', url: 'https://mb.yidianzixun.com/channel/Qoh9nRIW0gl%20ZrDkZU5T8Q?s=mb&appid=mibrowser&articletype%20=1&mibusinessld=miuibrowser&env=production', icon: 'newspaper', expanded: false },
  { id: 103, title: '每天认识一种文物', url: 'https://ysxwyzl.4dage.com/4dwall/index.html', icon: 'museum', expanded: false },
]
