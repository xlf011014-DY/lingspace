/* ============================================================
   site-data.js — 翎空间 · 全部内容
   ============================================================ */
window.SITE = {
  meta: {
    name: '翎空间',
    latin: 'LING SPACE',
    title: '翎空间 LING SPACE · 个人数字空间定制',
    description: '让想法拥有自己的空间。个人专属网站、项目展示、作品集与品牌网站定制，为独立创作者、创业者、设计师与工作室打造专属线上空间。',
    lang: 'zh-CN',
    theme: {
      paper: '#F6F4EE',
      ink: '#1A1A18',
      accent: '#2A3B33',
      accentSoft: '#A9B6AC',
      accentWarm: '#B0653C'
    },
    logo: { mark: 'wing', text: '翎空间' }
  },

  nav: [
    { id: 'cases', label: '作品' },
    { id: 'about', label: '关于' },
    { id: 'services', label: '服务' },
    { id: 'pricing', label: '价格' },
    { id: 'process', label: '流程' },
    { id: 'contact', label: '联系' }
  ],

  /* ---------------- 首屏 ---------------- */
  hero: {
    eyebrow: 'PERSONAL WEBSITE STUDIO · 2026',
    title: ['让每一个想法，', '都有自己的展示空间。'],
    sub: '翎空间专注于个人专属网站定制。为独立创作者、创业者、设计师、商户与工作室，把零散的经历、项目与作品，整理成一个真正属于自己的线上空间。',
    motto: '让想法有迹可循，让作品自成一方天地。',
    primary: { label: '走进展厅', en: 'EXPLORE PROJECTS', href: '#cases' },
    secondary: { label: '了解服务', href: '#services' },
    side: ['LING', 'SPACE']
  },

  /* ---------------- 作品（走廊） ---------------- */
  cases: {
    eyebrow: 'SELECTED WORK',
    title: '做过的，都能点开。',
    items: [
      {
        id: 'yiyeyishi',
        type: 'web',
        no: '01',
        title: '一叶一石',
        en: 'ONE LEAF, ONE STONE',
        client: 'lim tê 翎茶 × 山下夆',
        industry: '茶生活 / 米粒石茶器',
        year: '2026',
        url: 'https://xlf011014-dy.github.io/yiyeyishi/',
        domain: 'yiyeyishi.com',
        desktop: 'assets/cases/yiyeyishi/desktop-hero.webp',
        mobile: 'assets/cases/yiyeyishi/mobile-hero.webp',
        scrolls: [
          'assets/cases/yiyeyishi/desktop-scroll-1.webp',
          'assets/cases/yiyeyishi/desktop-scroll-3.webp'
        ],
        summary: '一个页面，三个世界。联合品牌、翎茶、山下夆用玻璃材质和跨世界转场串起来。',
        idea: '两个品牌不能并排摆，所以先让它们共用一张茶席，再分开。首屏把页面切成左右两半——左边叶、右边石，往下才是各自的完整世界。',
        services: ['品牌联合页', '跨世界转场', '响应式适配'],
        frame: '16/10',
        body: [
          '两个品牌，一个故事。首屏是一张被分成两半的茶席，叶与石各占一边，再往里走才分开成两个世界。',
          '切世界时整页做一次圆形扩散转场；深浅色切换从按钮位置展开。手机端底部抽屉可以拖，松手按速度吸附到最近一档。',
          '手机上打开是另一套排版，不是把桌面版缩小——该换行的地方换行，该收起的地方收起。'
        ],
        facts: [
          { k: '交付', v: '1 个页面 · 3 个世界' },
          { k: '延伸', v: '2 本品牌书 · 手机适配' },
          { k: '上线', v: '2026.02' }
        ]
      },
      {
        id: 'lingcha',
        type: 'brand',
        no: '02',
        title: 'lim tê 翎茶',
        en: 'LIM TE',
        client: '翎茶',
        industry: '茶生活品牌',
        year: '2026',
        domain: 'limte.com',
        cover: 'assets/cases/brand/lingcha-book.webp',
        gallery: [
          'assets/cases/brand/mini/01-home.webp',
          'assets/cases/brand/mini/02-mall.webp',
          'assets/cases/brand/mini/13-draw.webp'
        ],
        summary: '从命名、标识、品牌书，到小程序 15 个页面的 UI。',
        idea: '品牌名里同时藏着闽南语和英文，标识就必须两边都读得通。ê 的帽子来自创始人手绘，我们只做矢量化，没有重画。',
        services: ['品牌命名', '视觉识别', '品牌书', '小程序 UI'],
        frame: '3/4',
        body: [
          '品牌名 lim tê 取自闽南语「喝茶」，英文里又藏着 Limit 与「茶无极限」。标识由创始人手绘定稿，ê 的帽子是识别点。',
          '品牌书 58 页，从材料、产品线讲到门店与线上；小程序 UI 定了 16 色、8 级字阶、20 个组件。',
          '这一套是完整的：从名字到界面，一个人从头跟到尾。'
        ],
        facts: [
          { k: '品牌书', v: '58 页 · 矢量 PDF' },
          { k: '小程序', v: '15 页 UI · 20 个组件' },
          { k: '标识', v: '中英组合 · 已注册商标' }
        ]
      },
      {
        id: 'shanxiafeng',
        type: 'brand',
        no: '03',
        title: '山下夆',
        en: 'SHANXIAFENG',
        client: '山下夆',
        industry: '米粒石茶器',
        year: '2026',
        domain: 'shanxiafeng.com',
        cover: 'assets/cases/brand/shanxiafeng-book.webp',
        gallery: [],
        summary: '一张手写山脊做成的标识，和一本 51 页的器物品牌书。',
        idea: '这块手写山脊本身就是资产，重画就丢了。我们只清理飞尘、去掉多余的英文，其余笔触和墨滴原样保留。',
        services: ['标识矢量化', '品牌书', '器物目录'],
        frame: '3/4',
        body: [
          '标识保留了原始手写山脊的笔触和墨滴，只做了矢量化清理，没有重画。',
          '品牌书 51 页，讲清石头从哪条河段来、怎么取形、怎么做成能接住茶汤的器。',
          '器物品牌的难点是「说清来路」——这本把料、工、器三段拆开讲。'
        ],
        facts: [
          { k: '品牌书', v: '51 页 · 矢量 PDF' },
          { k: '标识', v: '手写山脊矢量化' },
          { k: '延伸', v: '器物目录 · 一页使用规范' }
        ]
      }
    ]
  },

  /* ---------------- 关于 ---------------- */
  about: {
    eyebrow: 'ABOUT LING SPACE',
    title: '不止是一个网站，<br>更是你的一处专属空间。',
    lede: '我们相信，网站不应该只是信息的堆砌，也不应该只是千篇一律的模板。',
    paragraphs: [
      '它可以是一份个人名片、一座作品展厅、一个项目档案，也可以是一个人理念与创造力的延伸。',
      '翎空间关注每一个独立的想法与创造。我们希望帮助那些有想法、有项目、有作品，却缺少一个完整展示窗口的人，把零散的信息整理成有逻辑、有美感、有个性的数字空间。',
      '不必拘泥于某种固定形式。你的故事，决定网站的样子。'
    ],
    values: [
      { no: '01', title: '展示', text: '把项目、作品、经历、成果，完整地呈现出来。' },
      { no: '02', title: '表达', text: '通过设计和内容，让网站体现个人审美、理念与个性。' },
      { no: '03', title: '连接', text: '让别人通过一个网址认识你、了解你，甚至产生合作。' }
    ]
  },

  /* ---------------- 服务 ---------------- */
  services: {
    eyebrow: 'WHAT WE MAKE',
    title: '我们能为你做什么。',
    lead: '五种常见的类型。也可以都不是——你的需求决定结构。',
    items: [
      { en: 'PERSONAL WEBSITE', title: '个人专属网站', text: '属于你自己的线上名片，展示个人介绍、经历、理念、能力与成长轨迹。' },
      { en: 'PROJECT SHOWCASE', title: '项目展示网站', text: '把创业项目、商业构想、品牌故事与阶段性成果，整理成完整的线上展示。' },
      { en: 'PORTFOLIO', title: '个人作品集', text: '为设计师、摄影师、开发者、创作者打造作品展示空间，让每份创作有自己的位置。' },
      { en: 'BRAND & STUDIO', title: '品牌与工作室网站', text: '呈现品牌理念、产品信息、服务内容与团队故事，建立更完整的线上形象。' },
      { en: 'CUSTOM WEBSITE', title: '个性化网站定制', text: '不局限于固定模板，按你的需求、内容和想法，规划专属的网站结构与视觉体验。' }
    ]
  },

  /* ---------------- 为什么 ---------------- */
  why: {
    eyebrow: 'WHY YOUR OWN SITE',
    title: '为什么要有一个专属网站。',
    lead: '社交平台可以让别人看到你的动态，但很难完整承载一个人的经历、项目和长期积累。',
    items: [
      { k: '个人名片', v: '让别人在一分钟内认识你。' },
      { k: '项目档案', v: '记录每一个想法从诞生到实现。' },
      { k: '作品展厅', v: '集中展示你的创作与成果。' },
      { k: '品牌窗口', v: '让你的理念和价值被更多人了解。' },
      { k: '长期资产', v: '一个自己掌控、可以一直更新的空间。' }
    ],
    foot: '你不需要等到足够优秀才开始展示。你可以让这个网站，陪你一起成长。'
  },

  /* ---------------- 价格 ---------------- */
  pricing: {
    eyebrow: 'PRICING',
    title: '先说钱，再谈设计。',
    lead: '一个标准包，价格不浮动。超出的部分按项加，事先会说清楚。',
    base: '680',
    currency: '¥',
    unit: '起',
    note: '首批体验价 · 标准价 1280 · 首批 3 个名额',
    includesTitle: '包含',
    includes: [
      '一页式网站：作品 / 关于 / 服务 / 联系',
      '6 个作品位（超出按 50 / 个）',
      '品牌色与字体调整',
      '手机端适配 + 分享卡片',
      '2 轮修改',
      '部署上线、链接、二维码'
    ],
    excludesTitle: '不包含',
    excludes: [
      '域名与备案（可代办）',
      '在线支付 / 购物车',
      '后台管理',
      '多语言',
      '文案代写、图片精修'
    ],
    addonsTitle: '加项',
    addons: [
      { label: '域名代办 + 解析', price: '200 / 年' },
      { label: '图片统一处理', price: '200' },
      { label: '超出 6 个作品', price: '50 / 个' },
      { label: '一年维护（3 次小改）', price: '300' }
    ],
    foot: '先付一半，上线后付另一半。修改在 2 轮内不另收费，超出按项谈。'
  },

  /* ---------------- 流程 ---------------- */
  process: {
    eyebrow: 'HOW WE WORK',
    title: '从一次沟通，<br>到一个能打开的地方。',
    items: [
      { no: '01', title: '沟通需求', time: '30 分钟', text: '了解你的背景、项目内容、目标受众与预期。' },
      { no: '02', title: '梳理内容', time: '1 天', text: '整理信息结构，明确定位、页面规划与核心表达。' },
      { no: '03', title: '视觉设计', time: '2–3 天', text: '根据项目特点，确定风格、布局与交互体验。' },
      { no: '04', title: '开发搭建', time: '2–3 天', text: '把设计变成真实可访问的网站，完成适配。' },
      { no: '05', title: '交付上线', time: '1 天', text: '部署上线，交付相关资料，按约定提供后续支持。' }
    ]
  },

  /* ---------------- 联系 ---------------- */
  contact: {
    eyebrow: 'START',
    title: '开始定制。',
    text: '无论你已经有成熟的项目，还是只有一个初步的构想，都可以从一次简单的沟通开始。',
    motto: 'MAKE YOUR OWN SPACE.',
    sub: '让你的想法，拥有自己的位置。',
    wechat: 'Xik0932',
    note: '工作日 10:00–22:00 在线。加好友请备注「网站」。'
  },

  footer: {
    note: '翎空间 · 个人数字空间定制',
    year: '2026'
  }
};
