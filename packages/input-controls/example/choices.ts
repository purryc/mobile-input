import {expertsDefinition, formatsDefinition, skillsDefinition} from "../src/choice-presets";
import {windowsFontDefinition} from "../src/windows-fonts";
import type {ChoiceDefinition, WidgetKind, ControlOption} from "../src/types";
const option = (
  id: string,
  zh: string,
  en: string,
  detail?: string,
  detailEn?: string,
): ControlOption => ({
  id,
  zh,
  en,
  ...(detail ? { detail } : {}),
  ...(detailEn ? { detailEn } : {}),
});
export const controlDefinitions: ChoiceDefinition[] = [
  { kind: "duration", zh: "时间", en: "Duration", options: [] },
  { kind: "color", zh: "颜色", en: "Color", options: [] },
  windowsFontDefinition,
  {
    kind: "palette",
    zh: "配色方案",
    en: "Palette",
    options: [
      {
        ...option("warm", "温暖自然", "Warm & natural"),
        swatches: ["#C86D51", "#E6B89C", "#FAF3EB", "#2C221E"],
      },
      {
        ...option("calm", "沉静专业", "Calm & professional"),
        swatches: ["#4F63D2", "#8E9CEF", "#F4F6FD", "#182038"],
      },
      {
        ...option("fresh", "清新简洁", "Fresh & simple"),
        swatches: ["#2A9D8F", "#8AB17D", "#F2F9F6", "#1B322C"],
      },
      {
        ...option("aurora", "极光流体", "Aurora glass"),
        swatches: ["#6366F1", "#A855F7", "#EC4899", "#F5F3FF"],
      },
      {
        ...option("minimal", "极简曜石", "Minimal obsidian"),
        swatches: ["#18181B", "#52525B", "#E4E4E7", "#FAFAFA"],
      },
      {
        ...option("sunset", "暮光琥珀", "Sunset amber"),
        swatches: ["#EA580C", "#F59E0B", "#FEF3C7", "#291811"],
      },
      {
        ...option("nordic", "北欧冰川", "Nordic glacier"),
        swatches: ["#0284C7", "#38BDF8", "#F0F9FF", "#0F172A"],
      },
      {
        ...option("morandi", "雅致莫兰迪", "Morandi rose"),
        swatches: ["#9D6B7B", "#C9ADA7", "#F7F3F2", "#2B252C"],
      },
    ],
  },
  {
    kind: "document",
    zh: "参考文件",
    en: "Reference file",
    options: [],
  },
  { kind: "photo", zh: "图片", en: "Image", options: [] },
  { kind: "scanner", zh: "拍照／文档扫描", en: "Photo / Document Scan", options: [] },
  { kind: "sketch", zh: "手绘画板", en: "Sketch", options: [] },
  expertsDefinition,
  skillsDefinition,
  {
    kind: "connectors",
    zh: "连接器",
    en: "Connectors",
    multiple: true,
    demo: true,
    options: [
      option(
        "tencent-docs",
        "腾讯文档",
        "Tencent Docs",
        "同步在线文档、表格与团队协作知识库",
        "Sync online docs, sheets & team files",
      ),
      option(
        "feishu",
        "飞书",
        "Feishu",
        "接入飞书云文档、多维表格与群组纪要",
        "Connect Feishu docs, Base tables & notes",
      ),
      option(
        "wecom",
        "企业微信",
        "WeCom",
        "读取企业微信汇报记录、客户与项目资料",
        "Access WeCom reports, client & project records",
      ),
      option(
        "mail",
        "邮箱",
        "Mail",
        "检索往来邮件正文、附件材料与决策记录",
        "Retrieve email threads, attachments & logs",
      ),
      option(
        "ima",
        "ima 知识库",
        "ima Knowledge",
        "调用个人与团队沉淀的结构化知识库与资料",
        "Query curated personal & team knowledge base",
      ),
    ],
  },
  formatsDefinition,
  { kind: "capture", zh: "截图／录屏", en: "Screen capture", options: [] },
];
export const definitions = controlDefinitions;
export const definition = (kind:WidgetKind) => definitions.find(d=>d.kind===kind)! as ChoiceDefinition;
