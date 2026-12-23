// Only declarative local screens cross the API boundary. No model-supplied markup or event handlers.
export const symbols = [
  "calendar",
  "clock",
  "pin",
  "star",
  "check",
  "book",
  "coffee",
  "leaf",
  "heart",
  "bag",
  "chart",
  "user",
  "search",
  "mail",
  "music",
  "camera",
  "bike",
  "sun",
  "ticket",
  "home",
] as const;
export type PrototypeItem = {
  binding: string;
  label: string;
  detail: string;
  icon: (typeof symbols)[number];
};
export type PrototypeScreen = {
  title: string;
  subtitle: string;
  layout: "cards" | "list" | "form";
  items: PrototypeItem[];
  action: string;
  destination: number;
};
const motifs = ["coffee", "trail", "garden", "orbit", "city"] as const;
export type PrototypeArt = {
  theme: "linen" | "mist" | "ink";
  medium: "photo" | "vector" | "none";
  motif: (typeof motifs)[number];
  scene: string;
  mark: string;
};
export type Prototype = {
  art?: PrototypeArt;
  photo?: string;
  platform: "web" | "mini";
  brand: string;
  accent: string;
  screens: PrototypeScreen[];
};
const line = { type: "STRING" };
export const prototypeSchema = {
  type: "OBJECT",
  properties: {
    platform: { type: "STRING", enum: ["web", "mini"] },
    brand: line,
    art: {
      type: "OBJECT",
      properties: {
        theme: { type: "STRING", enum: ["linen", "mist", "ink"] },
        medium: { type: "STRING", enum: ["photo", "vector", "none"] },
        motif: { type: "STRING", enum: motifs },
        scene: line,
        mark: line,
      },
    },
    accent: line,
    screens: {
      type: "ARRAY",
      minItems: 1,
      maxItems: 5,
      items: {
        type: "OBJECT",
        properties: {
          title: line,
          subtitle: line,
          layout: { type: "STRING", enum: ["cards", "list", "form"] },
          items: {
            type: "ARRAY",
            minItems: 1,
            maxItems: 3,
            items: {
              type: "OBJECT",
              properties: {
                binding: line,
                label: line,
                detail: line,
                icon: { type: "STRING", enum: symbols },
              },
            },
          },
          action: line,
          destination: { type: "INTEGER" },
        },
      },
    },
  },
};
export const prototypePrompt = `生成可交互的 Web 或小程序原型。担任产品设计师和视觉编辑，先根据用户和核心任务决定独特的视觉主题。art.theme 选温暖杂志纸 linen、清透雾白 mist 或夜间深墨 ink。accent 为与底色对比清晰的品牌色。消费、活动、美食、旅行默认 photo，抽象、技术或明确要求矢量用 vector，纯工具表单或明确无图用 none。scene 用英文简短描述一幅符合具体主题的商业摄影主视觉，写明主体、动势、材质、光线、镜头和构图，不含用户隐私、文本、网址、品牌名、界面。motif 选最贴合主题的矢量插画。mark 设计一个与业务相关的简洁原创 SVG 品牌符号，只给 0 0 32 32 坐标内的单色填充 path d 字符串，绝不能包含标签或属性。主标题直接表达任务，避免通用欢迎语。首屏卡片之间的差异要具体，文案贴合业务，原型可用虚构的示例名称与特色，不要写待补充。严格按请求选 platform，小程序/移动端用 mini，桌面网页用 web。按用户语言创作真实界面文案，不写设计说明和 Markdown。brand 是简短品牌或应用名，accent 是符合主题的 #RRGGBB 主色。根据用户任务设计 1 到 5 个连贯页面，通常首页、操作页、结果页，明确要求单页时只生成一页。每页一个主按钮 action，destination 为点击跳转的页号（1 开始，最后可回首页），单页填 1。cards 为图标卡片，list 为列表，form 为表单，items 为 1 到 3 项，label 是短标题或字段名，detail 是说明或输入提示，icon 选贴切的图标。binding 是跨页面复用的字段名（仅小写字母，例如 store），无关联填空字符串。cards 若供单选，各卡片用同一非空 binding，选择值为 label。form 中每个输入框使用不同 binding。list 的 detail 可以用同名 binding 显示前面选中或输入的值，默认写“待填写”等中性信息，不要假定用户输入或已选中，不要在文案写“点击选择”。优先短文案，中文 brand、label、action 各不超过 9 字，title 不超过 10 字，subtitle 不超过 20 字，detail 不超过 16 字，英文按两倍字符。勿输出代码、链接或索要敏感信息，仅模拟流程。`;
export function readPrototype(raw: unknown): Prototype {
  const p = raw as Prototype;
  const invalid = () => {
    throw Error("原型页面或跳转不完整，请重试");
  };
  function copy(value: string, max: number) {
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.length > max ||
      /<\/?[a-z]|(?:https?|javascript|data):\/\//i.test(value)
    )
      return invalid();
    return value.trim();
  }
  if (
    !p ||
    !["mini", "web"].includes(p.platform) ||
    typeof p.accent !== "string" ||
    !/^#[a-f0-9]{6}$/i.test(p.accent) ||
    !Array.isArray(p.screens) ||
    !p.screens.length ||
    p.screens.length > 5
  )
    return invalid();
  const art = p.art;
  if (
    art &&
    (!["linen", "mist", "ink"].includes(art.theme) ||
      !["photo", "vector", "none"].includes(art.medium) ||
      !motifs.includes(art.motif))
  )
    return invalid();
  return {
    ...(art
      ? {
          art: {
            theme: art.theme,
            medium: art.medium,
            motif: art.motif,
            scene: art.medium === "photo" ? copy(art.scene, 900) : "",
            mark:
              typeof art.mark === "string" &&
              /^[Mm][MmLlHhVvAaCcSsQqTtZz0-9, .+-]{3,600}$/.test(art.mark)
                ? art.mark
                : "",
          },
        }
      : {}),
    platform: p.platform,
    brand: copy(p.brand, 48),
    accent: p.accent,
    screens: p.screens.map((screen) => {
      if (
        !screen ||
        !["cards", "list", "form"].includes(screen.layout) ||
        !Array.isArray(screen.items) ||
        !screen.items.length ||
        screen.items.length > 3 ||
        !Number.isInteger(screen.destination) ||
        screen.destination < 1 ||
        screen.destination > p.screens.length
      )
        return invalid();
      return {
        layout: screen.layout,
        title: copy(screen.title, 80),
        subtitle: copy(screen.subtitle, 160),
        action: copy(screen.action, 48),
        destination: screen.destination,
        items: screen.items.map((item) => {
          if (
            !item ||
            typeof item.binding !== "string" ||
            !/^[a-z]{0,32}$/.test(item.binding) ||
            !symbols.includes(item.icon)
          )
            return invalid();
          return {
            binding: item.binding,
            icon: item.icon,
            label: copy(item.label, 60),
            detail: copy(item.detail, 120),
          };
        }),
      };
    }),
  };
}

// The photo is supplied by the image service, never a model-provided URL.
export function prototypePhoto(mime: string, data: string) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(mime) ||
    typeof data !== "string" ||
    data.length > 5_000_000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  )
    return;
  return "data:" + mime + ";base64," + data;
}
