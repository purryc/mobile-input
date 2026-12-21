import {parameterPresets, type ParameterKind} from '../src/parameter-presets';
import type {WidgetKind} from '../src';
import spec from './intent-spec.json' with {type:'json'};
export {spec};
type Pair=[string,string];
interface Entry {title:Pair;description:Pair;before:Pair;after:Pair;suggestion:Pair;limit?:Pair}
function parameter(kind: ParameterKind, description: Pair, suggestion: Pair): Entry {
  const {zh, en} = parameterPresets[kind];
  return {title:[zh, en], description, suggestion, before:[zh + '设为', 'Set ' + en.toLowerCase() + ' to '], after:['。','.']};
}
export const catalog:Record<WidgetKind,Entry>={
 opacity:parameter('opacity',['调整图层的透明程度。','Adjust how much of a layer is visible.'],['半透明','Translucent']),
 'corner-radius':parameter('corner-radius',['调整卡片或形状的圆角半径。','Adjust the corner radius of a card or shape.'],['柔和圆角','Soft corners']),
 angle:parameter('angle',['旋转表盘选择角度，按一度微调。','Turn the dial or adjust in one-degree steps.'],['轻微倾斜','Slight tilt']),
 'font-size':parameter('font-size',['调整标题或正文的字号。','Set the size of a heading or body text.'],['放大标题','Larger title']),
 spacing:parameter('spacing',['调整相邻元素之间的距离。','Set the gap between adjacent elements.'],['拉开间距','Wider gap']),
 'stroke-width':parameter('stroke-width',['调整线条或描边的粗细。','Set the thickness of lines or outlines.'],['精细描边','Fine outline']),
 size:parameter('size',['分别调整宽高，或锁定比例同步缩放。','Adjust width and height separately or lock the aspect ratio.'],['横版尺寸','Landscape']),

 'web-search':{title:['网页搜索','Web Search'],description:['根据当前任务在后台搜索，自动插入相关摘录和来源。','Search in the background and insert a relevant excerpt with its source.'],before:['参考','Use '],after:['整理资料。',' as a reference.'],suggestion:['查找网页资料','Find sources'],limit:['宿主提供搜索主题。未匹配到结果时保留原稿。','The host supplies the topic. No match leaves the draft unchanged.']},
 document:{title:['文件选择','File Picker'],description:['从当前项目推荐相关文档，也可添加本地文件。','Use suggested documents from the current project or add local files.'],before:['参考','Refer to '],after:['，准备一份产品介绍。',' for a product introduction.'],suggestion:['产品资料','Product brief'],limit:['选择项目文件夹后在本地筛选文件，文件内容不会上传。','Project files are filtered locally. No file contents are uploaded.']},
 photo:{title:['图库','Media Gallery'],description:['从项目推荐或本地图库选图，确认后加入参考。','Choose images from project picks or your gallery, then confirm to attach.'],before:['用','Use '],after:['介绍产品的实际样子。',' to show the real product.'],suggestion:['产品照片','Product photos'],limit:['当前支持已有图片；拍照请用摄像头。','Choose existing images. Use Camera to take a new photo.']},
 scanner:{title:['摄像头','Camera'],description:['拍照、录像或扫描文档，预览后确认加入附件。','Take a photo, record video or scan a document, then review and confirm it as an attachment.'],before:['我会提供','I will provide '],after:['作为内容参考。',' as a content reference.'],suggestion:['拍摄参考材料','Capture a reference'],limit:['默认扫描文档，可在取景框下方切换拍照或录像。','Document scan is the default. Switch to Photo or Video below the viewfinder.']},
 sketch:{title:['手绘批注','Freehand annotation'],description:['在画布上标出布局或关系，确认后将批注作为参考附件。','Mark layouts or relationships on the canvas, then confirm to attach the annotation.'],before:['页面关系用','Explain the screen relationships with '],after:['来说明。','.'],suggestion:['手绘批注','Freehand annotation']},
 color:{title:['颜色','Color'],description:['为一个明确的对象选择具体颜色。','Choose a specific color for one object.'],before:['标题使用','Use '],after:['，其他颜色保持不变。',' for the title; keep the other colors.'],suggestion:['柔和的蓝色','A softer blue']},
 duration:{title:['时间','Time'],description:['明确演讲或内容的时长。','Specify the duration of a presentation or content.'],before:['产品演讲控制在','Keep the product presentation to '],after:['。','.'],suggestion:['简短的演讲','A brief pitch'],limit:['可设置 1–120 秒、1–60 分钟或 1–24 小时。','Choose 1–120 seconds, 1–60 minutes or 1–24 hours.']},
 capture:{title:['截图／录屏','Screenshot / Recording'],description:['将屏幕画面或操作过程作为生成参考，确认后加入附件。','Use a screen image or recorded interaction as a reference, then confirm it as an attachment.'],before:['提供','Provide '],after:['作为界面和操作过程的参考。',' as a reference for the interface and interaction.'],suggestion:['屏幕参考材料','Screen reference'],limit:['屏幕共享需要浏览器授权；录屏最长60秒，当前不采集麦克风。','Browser screen-sharing permission is required. Recording is limited to 60 seconds without microphone audio.']},
 formats:{title:['输出格式','Output Format'],description:['选择交付文件的格式；选择不会生成文件。','Choose delivery formats. Selecting them does not generate files.'],before:['最后交付','Deliver '],after:['版本。',' versions.'],suggestion:['可编辑的版本','Editable version']},
 skills:{title:['技能','Skills'],description:['选择可用技能组合，只记录选择，不安装或执行。','Choose available skills. Selection does not install or run them.'],before:['制作这份报告时使用','Prepare the report using '],after:['。','.'],suggestion:['文档处理能力','Document processing']},
 palette:{title:['配色方案','Color Palette'],description:['为多个元素选择协调的配色，区别于单一对象的颜色。','Coordinate colors across elements, separately from a single-object color.'],before:['整套材料使用','Use '],after:['的配色。',' for the materials.'],suggestion:['温暖自然的颜色','Warm, natural colors']},
 connectors:{title:['连接器','Connectors'],description:['选择任务使用的已有服务，授权与实际操作由宿主负责。','Choose available services. Authorization and operations belong to the host.'],before:['这次任务使用','Use '],after:['中的资料。',' for this task.'],suggestion:['资料来源服务','Reference services']},
 font:{title:['字体','Font'],description:['选择字体家族，并查看文字样例。','Choose a font family and inspect its text preview.'],before:['正文使用','Set the body text in '],after:['。','.'],suggestion:['适合阅读的字体','A readable typeface'],limit:['10 款 Windows 字体附真实字样。实际排版取决于目标设备安装的字体。','Includes specimens of ten Windows fonts. Document rendering depends on the fonts installed on the target device.']},
 expert:{title:['专家','Expert'],description:['选择一位专家或一个专家团队，新选择替换当前选择。','Choose one expert or team; a new selection replaces the current one.'],before:['请','Ask '],after:['把关这份方案。',' to review this proposal.'],suggestion:['相关领域专家','A domain expert']},
};
