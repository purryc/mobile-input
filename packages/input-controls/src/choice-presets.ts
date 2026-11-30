import type {ChoiceDefinition} from "./types";

export const formatsDefinition: ChoiceDefinition = {
  kind: "formats", zh: "输出格式", en: "Output formats", multiple: true,
  options: [
    {id: "docx", zh: "Word", en: "Word", color: "#3265B2"},
    {id: "xlsx", zh: "Excel", en: "Excel", color: "#278451"},
    {id: "pptx", zh: "PPT", en: "PPT", color: "#C75A32"},
    {id: "pdf", zh: "PDF", en: "PDF", color: "#C84042"},
    {id: "md", zh: "Markdown", en: "Markdown", color: "#667D97"},
    {id: "csv", zh: "CSV", en: "CSV", color: "#258982"},
    {id: "html", zh: "网页", en: "Web page", color: "#CF6236"},
    {id: "native-app", zh: "原生应用", en: "Native app", color: "#5365A7"},
  ],
};

export const skillsDefinition: ChoiceDefinition = {
  kind: "skills", zh: "技能", en: "Skills", multiple: true, demo: true,
  options: [
    {
      id: "ppt-implement", zh: "演示文稿制作", en: "Presentation creation",
      detail: "结构化幻灯片排版、视觉母版与演讲备注",
      detailEn: "Structured slides, visual masters & speaker notes",
    },
    {
      id: "document-skills", zh: "办公文档", en: "Office documents",
      detail: "专业报告、方案文档撰写与多级结构化排版",
      detailEn: "Professional reports, proposals & formatting",
    },
    {
      id: "data", zh: "数据分析", en: "Data analysis",
      detail: "多维指标拆解、趋势洞察与可视化图表构建",
      detailEn: "Multi-dimensional metrics, trends & charts",
    },
    {"id": "image-generation-editing", "zh": "图片生成与编辑", "en": "Image generation and editing", "detail": "生成或编辑海报、插图与图片素材", "detailEn": "Generate or edit posters, illustrations and image assets", "keywords": ["海报", "插图", "poster", "image"]},
    {"id": "frontend-development", "zh": "前端开发", "en": "Frontend development", "detail": "实现网页、响应式界面与前端交互", "detailEn": "Build web pages, responsive interfaces and frontend interactions", "keywords": ["网页", "网站", "HTML", "web", "website"]},
    {"id": "prototype-design", "zh": "流程图与原型设计", "en": "Flowchart and prototype design", "detail": "制作流程图与可交互界面原型", "detailEn": "Create flowcharts and interactive interface prototypes", "keywords": ["流程", "原型", "flowchart", "prototype", "UI", "UX"]},
    {"id": "code-development", "zh": "代码开发", "en": "Code development", "detail": "编写、调试和测试代码与自动化脚本", "detailEn": "Write, debug and test code and automation scripts", "keywords": ["代码", "脚本", "编程", "script", "Python", "code"]},
    {"id": "media-script-planning", "zh": "音视频脚本策划", "en": "Audio/video script planning", "detail": "编写音视频脚本、分镜和拍摄计划，不生成成片", "detailEn": "Write audio/video scripts, storyboards and shoot plans; no finished-media generation", "keywords": ["音频", "视频", "分镜", "audio", "video", "storyboard"]},
    {
      id: "deep-research", zh: "深度研究", en: "Deep research",
      detail: "结构化深度调研工作流，支持多源交叉验证",
      detailEn: "Structured deep research & cross-source verification",
    },
    {
      id: "product-management", zh: "product-management", en: "product-management",
      detail: "产品管理插件，支持功能规格、需求与路线图",
      detailEn: "Product management plugin for specs & roadmaps",
    },
    {
      id: "demand-mining", zh: "国内需求挖掘", en: "CN Demand Mining",
      detail: "中国公域新媒体平台需求挖掘与痛点分析",
      detailEn: "Public social platform demand & pain-point mining",
    },
    {
      id: "seo-ops", zh: "seo-ops", en: "seo-ops",
      detail: "SEO 运营自动化，内容攻击简报与关键词矩阵",
      detailEn: "SEO operations automation & keyword matrix",
    },
    {
      id: "wechat-miniapp", zh: "微信小程序开发框架", en: "WeChat Mini-Program",
      detail: "微信小程序开发框架（模板、组件与云开发）",
      detailEn: "WeChat Mini-Program templates & components",
    },
    {
      id: "native-app-development", zh: "原生应用开发", en: "Native app development",
      detail: "开发面向手机或桌面系统的原生应用",
      detailEn: "Build native applications for mobile or desktop.",
    },
    {
      id: "ecom-copywriter", zh: "电商爆款文案生成器", en: "E-com Copywriter",
      detail: "电商卖家的爆款文案生成：标题、卖点与详情",
      detailEn: "High-converting e-commerce titles & detail copy",
    },
    {
      id: "ecomseer-tiktok", zh: "EcomSeer TikTok", en: "EcomSeer TikTok",
      detail: "TikTok Shop 电商数据：商品选品与趋势分析",
      detailEn: "TikTok Shop product selection & trend analytics",
    },
    {
      id: "cn-ecom-search", zh: "中国电商搜索", en: "CN E-com Search",
      detail: "8 大中国电商平台商品搜索与全网比价分析",
      detailEn: "Product search & comparison across 8 CN platforms",
    },
    {
      id: "x-longform-post", zh: "x-longform-post", en: "x-longform-post",
      detail: "撰写 X(Twitter) 长文，创始人故事与观点",
      detailEn: "Compose X(Twitter) longform posts & stories",
    },
    {
      id: "content-factory", zh: "内容工厂", en: "Content Factory",
      detail: "多智能体内容生产系统，一份素材多平台改写",
      detailEn: "Multi-agent content production & adaptation",
    },
    {
      id: "content-dist", zh: "内容分发", en: "Content Distribution",
      detail: "将长文内容转化为多平台优化的分发稿件",
      detailEn: "Transform longform articles into multi-platform posts",
    },
    {
      id: "startup-val", zh: "创业验证", en: "Startup Validation",
      detail: "创业想法验证，评估问题-方案匹配度与商业模式",
      detailEn: "Validate startup ideas & problem-solution fit",
    },
    {
      id: "market-research", zh: "市场调研", en: "Market Research",
      detail: "市场调研专家，提供市场分析、竞品格局与画像",
      detailEn: "Market analysis, competitive landscape & personas",
    },
    {
      id: "startup-learn", zh: "创业可以学", en: "Startup Advisory",
      detail: "服务创业者和管理者，解答股权与增长实战问题",
      detailEn: "Startup & management advisory on equity and growth",
    },
    {
      id: "wechat-publisher", zh: "Wechat Publisher", en: "Wechat Publisher",
      detail: "一键发布 Markdown 到微信公众号草稿箱",
      detailEn: "One-click publish Markdown to WeChat Official Account",
    },
    {
      id: "wechat-article", zh: "微信公众号文章发布", en: "WeChat Article Studio",
      detail: "公众号长文写作+AI封面+自动排版与发布",
      detailEn: "WeChat Official Account writing, AI cover & layout",
    },
    {
      id: "find-skills", zh: "find-skills", en: "find-skills",
      detail: "帮助用户发现和安装 AI Agent 扩展技能套件",
      detailEn: "Discover and install AI Agent extension skills",
    },
  ],
};

export const expertsDefinition: ChoiceDefinition = {
  kind: "expert", zh: "专家", en: "Expert", demo: true,
  options: [
  {
    "id": "ppt",
    "zh": "演示设计专家",
    "en": "Presentation designer",
    "detail": "发布会与培训演示视觉叙事与版式设计",
    "detailEn": "Visual storytelling & slide layout for keynotes"
  },
  {
    "id": "writer",
    "zh": "内容创作专家",
    "en": "Content writer",
    "detail": "深度长文、品牌故事与结构化方案撰稿",
    "detailEn": "In-depth articles, brand stories & proposals"
  },
  {
    "id": "sales",
    "zh": "销售方案专家",
    "en": "Sales specialist",
    "detail": "客户痛点洞察、价值主张提炼与赢单方案",
    "detailEn": "Customer insights, value propositions & pitch decks"
  },
  {
    "id": "finance",
    "zh": "财务分析专家",
    "en": "Finance specialist",
    "detail": "经营指标核算、预算建模与财务回报分析",
    "detailEn": "Financial modeling, budget planning & ROI analysis"
  },
  {
    "id": "procurement",
    "zh": "采购分析专家",
    "en": "Procurement analyst",
    "detail": "供应商评估、成本拆解与招标比价策略",
    "detailEn": "Supplier evaluation, cost breakdown & bidding"
  },
  {
    "id": "delivery",
    "zh": "交付项目经理",
    "en": "Delivery manager",
    "detail": "里程碑排期、风险管控与跨团队交付协同",
    "detailEn": "Milestone scheduling, risk control & delivery"
  },
  {
    "id": "data-analyst",
    "zh": "数据分析专家",
    "en": "Data analyst",
    "detail": "表格数据分析、指标解释与图表看板设计",
    "detailEn": "Analyze tabular data, explain metrics and design dashboards",
    "keywords": [
      "表格",
      "看板",
      "Excel",
      "CSV",
      "dashboard"
    ]
  },
  {
    "id": "graphic-designer",
    "zh": "平面设计专家",
    "en": "Graphic designer",
    "detail": "海报、配图与平面视觉的构图和风格设计",
    "detailEn": "Plan composition and visual style for posters and images",
    "keywords": [
      "海报",
      "图片",
      "poster",
      "image"
    ]
  },
  {
    "id": "software-engineer",
    "zh": "高级开发工程师",
    "en": "Senior software engineer",
    "detail": "网站、原生应用、小程序与代码脚本的工程设计",
    "detailEn": "Engineer websites, native apps, mini programs and scripts",
    "keywords": [
      "网页",
      "原生应用",
      "小程序",
      "代码",
      "App",
      "web",
      "code"
    ]
  },
  {
    "id": "interaction-designer",
    "zh": "交互设计专家",
    "en": "Interaction designer",
    "detail": "梳理用户流程、界面结构与交互原型",
    "detailEn": "Design user flows, interface structure and interaction prototypes",
    "keywords": [
      "流程图",
      "原型",
      "flowchart",
      "prototype",
      "UI",
      "UX"
    ]
  },
  {
    "id": "script-planner",
    "zh": "脚本策划专家",
    "en": "Script planner",
    "detail": "音视频脚本、分镜与拍摄策划，不生成成片",
    "detailEn": "Plan audio/video scripts, storyboards and shoots; no finished-media generation",
    "keywords": [
      "音视频",
      "分镜",
      "脚本",
      "audio",
      "video",
      "storyboard"
    ]
  }
]
};


export const connectorsDefinition: ChoiceDefinition = {
    kind: "connectors",
    zh: "连接器",
    en: "Connectors",
    multiple: true,
    demo: true,
    options: [
      {"id": "xiaoyi-knowledge-base", "zh": "小艺知识库", "en": "Xiaoyi Knowledge Base", "detail": "查找、读取或引用小艺知识库中的资料", "detailEn": "Find, read or reference materials in Xiaoyi Knowledge Base", "keywords": ["小艺", "知识库", "Xiaoyi", "knowledge base"]},
      {"id": "tencent-docs", "zh": "腾讯文档", "en": "Tencent Docs", "detail": "同步在线文档、表格与团队协作知识库", "detailEn": "Sync online docs, sheets & team files"},
      {"id": "feishu", "zh": "飞书", "en": "Feishu", "detail": "接入飞书云文档、多维表格与群组纪要", "detailEn": "Connect Feishu docs, Base tables & notes"},
      {"id": "wecom", "zh": "企业微信", "en": "WeCom", "detail": "读取企业微信汇报记录、客户与项目资料", "detailEn": "Access WeCom reports, client & project records"},
      {"id": "mail", "zh": "邮箱", "en": "Mail", "detail": "检索往来邮件正文、附件材料与决策记录", "detailEn": "Retrieve email threads, attachments & logs"},
      {"id": "ima", "zh": "ima 知识库", "en": "ima Knowledge", "detail": "调用个人与团队沉淀的结构化知识库与资料", "detailEn": "Query curated personal & team knowledge base"},
    ],
  };

/** Host recommendation policy, not a natural-language parser or service adapter. */
export const connectorRecommendationPolicy = {
  knowledgeBaseDefaultId: "xiaoyi-knowledge-base",
  explicitSourceWins: true,
  requiresExternalMaterialOrOperationIntent: true,
  excludedIntents: ["concept-question", "external-access-refused", "supplied-material-reuse", "local-only", "selected-source-retained"],
  autoAuthorize: false,
  autoExecute: false,
} as const;
