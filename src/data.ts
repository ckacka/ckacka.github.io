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
  { id: 1, name: '妙笔生花', desc: 'AI 辅助的文本创作工具', icon: 'edit_note', category: '文字', url: 'https://ckacka.github.io/mbsh.html' },
  { id: 2, name: '菜谱助手', desc: '智能菜谱生成与查询', icon: 'restaurant_menu', category: 'AI', url: 'https://ckacka.github.io/aifood.html' },
  { id: 3, name: '是女人就扇他一百耳光', desc: '休闲小游戏', icon: 'sports_esports', category: '游戏', url: 'https://ckacka.github.io/guaiwu.html' },
  { id: 4, name: '二维码生成器', desc: '快速生成二维码', icon: 'qr_code', category: '二维码', url: 'https://ckacka.github.io/qrcode.html' },
  { id: 5, name: '商务候车区查询', desc: '查询铁路商务候车区', icon: 'train', category: '铁路', url: 'https://ckacka.github.io/railwayswz.html' },
  { id: 6, name: '铁路温馨服务', desc: '铁路相关服务查询', icon: 'luggage', category: '铁路', url: 'https://ckacka.github.io/railwaywxfw.html' },
  { id: 7, name: '树洞便签', desc: '清爽的记事便签', icon: 'note', category: '文字', url: 'https://ckacka.github.io/sdnote.html' },
  { id: 8, name: '随机生词', desc: '随机生成词汇', icon: 'sort_by_alpha', category: '文字', url: 'https://ckacka.github.io/sjsc.html' },
  { id: 9, name: '南苑台配', desc: '音视频播放与服务', icon: 'live_tv', category: '音视频', url: 'https://ckacka.github.io/southparktw.html' },
  { id: 10, name: '数字电视', desc: '在线数字电视与广播', icon: 'tv', category: '音视频', url: 'https://ckacka.github.io/tvradio.html' },
  { id: 11, name: '视频播放器', desc: '在线视频播放', icon: 'movie', category: '音视频', url: 'https://ckacka.github.io/videoplayer.html' },
]

export const defaultCards: DiscoverCard[] = [
  { id: 101, title: '计算器', url: 'https://tool.browser.qq.com/calculator?addressbar=hide&callfrom=gongjuxiang', icon: 'calculate', expanded: false },
  { id: 102, title: '新闻资讯', url: 'https://hot.browser.miui.com/v7/#status=open&cate=%E6%8E%A8%E8%8D%90', icon: 'newspaper', expanded: false },
  { id: 103, title: '每天认识一种文物', url: 'https://ysxwyzl.4dage.com/4dwall/index.html', icon: 'museum', expanded: false },
]
