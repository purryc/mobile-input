import { useId, type CSSProperties } from "react";
import {
  Monitor,
  Tablet,
  Briefcase,
  Feather,
  Battery,
  Star,
  Link2,
  Search, PencilRuler, ClipboardCheck, Send, FileText,
} from "lucide-react";
import {
  slideValue,
  type LiveSlide,
  type SlideObject,
} from "../../../../packages/core/live-deck";
const icons: Record<string, typeof Monitor> = {
  显示器: Monitor,
  平板: Tablet,
  手提包: Briefcase,
  羽毛: Feather,
  电池: Battery,
  星形: Star,
  连接: Link2,
};
function FlowDiagram({nodes}: {nodes: string[]}) {
  const spacing = Math.min(392, 1152 / nodes.length);
  const radius = Math.min(80, spacing * .29);
  return (
    <svg viewBox="0 0 1152 434" role="img" aria-label={nodes.join(" → ")} data-flow-diagram="">
      {nodes.map((label,i) => {
        const Icon = /调研|需求|分析/.test(label) ? Search :
          /设计|方案|制作/.test(label) ? PencilRuler :
          /评审|审核|确认|验证/.test(label) ? ClipboardCheck :
          /发布|上线|交付/.test(label) ? Send : FileText;
        const x = 576 + (i-(nodes.length-1)/2)*spacing;
        const end = spacing-radius-20;
        return <g key={i} transform={`translate(${x} 159)`} textAnchor="middle">
          {i<nodes.length-1 && <path d={`M${radius+20} 0H${end}m-13 -10l13 10 -13 10`}
            stroke="#EF655F" fill="none" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>}
          <circle r={radius} fill="#242832" stroke="#545862" strokeWidth="2"/>
          <Icon x={-radius*.45} y={-radius*.45} width={radius*.9} height={radius*.9}
            stroke="#F4F1EC" strokeWidth="1.4"/>
          <rect x="-27" y={radius-17} width="54" height="34" rx="17" fill="#B83535"/>
          <text y={radius+7} fontSize="21" fontWeight="600" fill="white">{String(i+1).padStart(2,"0")}</text>
          {label.match(/.{1,5}/gu)?.map((line,j)=>
            <text key={j} y={radius+78+j*46} fontSize={Math.min(39,(spacing-18)/5)}
              fontWeight="600" fill="#F4F1EC" data-flow-label="">{line}</text>)}
        </g>;
      })}
      <rect x="2" y="2" width="1148" height="430" rx="8" className="ld-product-outline"/>
    </svg>
  );
}

export function ProductArtwork({ object }: { object: SlideObject }) {
  const v = slideValue(object),
    id = useId().replace(/:/g, "");
  if (object.role === "flow" && v.flowNodes?.length) return <FlowDiagram nodes={v.flowNodes}/>;
  if (v.src && v.imageViewport) {
    const b=v.imageViewport;
    return <svg viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`} aria-label={object.label}>
      <defs><clipPath id={id}><path d={v.outline}/></clipPath></defs>
      <image href={v.src} width={v.imageWidth} height={v.imageHeight} clipPath={`url(#${id})`}/>
      <path d={v.outline} className="ld-product-outline"/>
    </svg>;
  }
  if (v.src)
    return (
      <>
        <img src={v.src} alt={object.label} draggable={false} style={{objectFit:v.imageFit??"contain"}} />
        <svg
          className="ld-subject-outline"
          viewBox={v.imageFit==="cover"?`0 0 ${v.box.width} ${v.box.height}`:`0 0 ${v.imageWidth ?? 1280} ${v.imageHeight ?? 720}`}
          preserveAspectRatio={v.imageFit==="cover"?"none":"xMidYMid meet"}
          aria-hidden="true"
        >
          <path
            className="ld-product-outline"
            d={
              v.imageFit==="cover"?`M0 0H${v.box.width}V${v.box.height}H0Z`:v.outline ??
              `M0 0H${v.imageWidth ?? 1280}V${v.imageHeight ?? 720}H0Z`
            }
          />
        </svg>
      </>
    );
  // Reuse the existing raster and its product-only silhouette. No shadow or text is included.
  return (
    <svg viewBox="0 0 491 310" aria-label="华为折叠 PC">
      <defs>
        <clipPath id={id}>
          <polygon
            points="6,174 68,9 74,6 337,32 350,34 382,204 378,210 292,192 278,233 268,239 11,180"
            transform="scale(1.26713 1.2661)"
          />
        </clipPath>
      </defs>
      <image
        href="./assets/xiaoyi-work/poster/original.png"
        x="-183"
        y="-418"
        width="720"
        height="960"
        clipPath={`url(#${id})`}
      />
      <polygon
        className="ld-product-outline"
        points="6,174 68,9 74,6 337,32 350,34 382,204 378,210 292,192 278,233 268,239 11,180"
        transform="scale(1.26713 1.2661)"
      />
    </svg>
  );
}
// Wrap at natural glyph widths; never horizontally scale or shrink a sentence to one line.
function fittedSize(o:SlideObject, text:string, box:{width:number;height:number}) {
  if(o.type!=="text")return o.size;
  const minimum=Math.min(o.size,o.role==="title"?36:22);
  let size=o.size;
  const lines=(n:number)=>text.split("\n").reduce((sum,line)=>sum+Math.max(1,Math.ceil(Array.from(line).reduce((w,c)=>w+(/[\u0000-\u00ff]/.test(c)?0.55:1),0)*n/box.width)),0);
  while(size>minimum && lines(size)*size*(o.style?.lineHeight??1.4)>box.height)size--;
  return size;
}
export function SlideCanvas({
  page,
  total,
  selected,
  highlight,
  busy,
  onHover,
  onSelect,
  thumbnail = false,
}: {
  page: LiveSlide;
  total?: number;
  selected?: string;
  highlight?: string;
  busy?: string;
  onHover?: (id?: string) => void;
  onSelect?: (id: string) => void;
  thumbnail?: boolean;
}) {
  const bg = slideValue(page.objects.find((o) => o.role === "background")!);
  return (
    <div
      className="ld-paper"
      data-page={page.id}
      data-theme={page.theme}
      style={{
        background: page.theme === "dark-product" ? `radial-gradient(ellipse at 85% 20%,#ffffff09,transparent 65%),${bg.color}` : `radial-gradient(ellipse at 85% 80%,${bg.color} 0%,#FFFCF7 85%)`,
      }}
      onPointerLeave={() => onHover?.(undefined)}
    >
      {!page.theme && <div className="ld-eyebrow" aria-hidden="true">HUAWEI · MATEBOOK FOLD</div>}
      {page.regions?.filter(r=>r.surface).map(r=>{
        const boxes=page.objects.filter(o=>r.objectIds.includes(o.id)&&!slideValue(o).hidden).map(o=>slideValue(o).box);
        if(!boxes.length)return null;
        const x=Math.min(...boxes.map(b=>b.x))-24,y=Math.min(...boxes.map(b=>b.y))-24;
        const right=Math.max(...boxes.map(b=>b.x+b.width))+24,bottom=Math.max(...boxes.map(b=>b.y+b.height))+20;
        return <div key={r.id} className="ld-region-surface" aria-hidden="true" style={{left:x/12.8+"%",top:y/7.2+"%",width:(right-x)/12.8+"%",height:(bottom-y)/7.2+"%"}}/>;
      })}
      {page.objects.map((o) => {
        const v = slideValue(o);
        const text = o.id === "page-number" && total && v.text === o.entries[0].value.text
          ? v.text?.replace(/\d+$/, String(total).padStart(2, "0")) : v.text;
        const original = v.box;
        // Let edited copy use vacant space below its region before reducing type.
        // Stop at the next overlapping column object; very long copy remains scrollable.
        const floor = page.objects.filter(n=>n.id!==o.id && n.type!=="background" && !slideValue(n).hidden)
          .map(slideValue).filter(n=>n.box.y>=original.y+original.height-1 && n.box.x<original.x+original.width && n.box.x+n.box.width>original.x)
          .reduce((y,n)=>Math.min(y,n.box.y-10),656);
        const approximateLines=(v.text??"").split("\n").reduce((sum,line)=>sum+Math.max(1,Math.ceil(Array.from(line).reduce((n,c)=>n+(/[\u0000-\u00ff]/.test(c)?0.55:1),0)*o.size/original.width)),0);
        const desired=approximateLines*o.size*(o.style?.lineHeight??1.4)+2;
        const b=o.type==="text" && o.index>0?{...original,height:Math.max(original.height,Math.min(desired,floor-original.y))}:original;
        if (v.hidden) return null;
        const Icon = icons[v.text ?? ""] ?? Monitor;
        const style = {
          left: b.x / 12.8 + "%",
          top: b.y / 7.2 + "%",
          width: b.width / 12.8 + "%",
          height: b.height / 7.2 + "%",
          color: v.color,
          fontFamily: v.fontFamily ? `"${v.fontFamily}", "Noto Sans SC", sans-serif` : undefined,
          "--font": fittedSize(o, v.text??"", b)*100/1280+"cqw",
          fontWeight:o.style?.weight,
          lineHeight:o.style?.lineHeight??1.4,
          letterSpacing:o.style?.tracking ? o.style.tracking/12.8+"cqw":undefined,
          textAlign:o.style?.align??"left",
          justifyContent:o.style?.align==="center"?"center":o.style?.align==="right"?"flex-end":"flex-start",
        } as CSSProperties;
        return (
          <div
            key={o.id}
            data-target={o.id}
            data-slide-object={o.id}
            data-region={o.groupId}
            data-role={o.role}
            data-value={text}
            data-color={v.color}
            data-font-family={v.fontFamily ?? ""}
            className={`ld-object ld-${o.type}${selected === o.id ? " selected" : ""}${highlight === o.id ? " highlighted" : ""}${busy === o.id ? " busy" : ""}`}
            style={style}
            role={thumbnail ? undefined : "button"}
            tabIndex={thumbnail ? undefined : 0}
            aria-label={thumbnail ? undefined : o.label}
            aria-pressed={thumbnail ? undefined : selected === o.id}
            onPointerEnter={() => onHover?.(o.id)}
            onClick={() => onSelect?.(o.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onSelect?.(o.id);
              }
            }}
          >
            {o.type === "text" ? (
              <span>{text}</span>
            ) : o.type === "image" ? (
              <ProductArtwork object={o} />
            ) : o.type === "icon" ? (
              <div className="ld-badge">
                <Icon size="50%" strokeWidth={1.5} />
              </div>
            ) : null}
          </div>
        );
      })}
      {!page.theme && <div className="ld-page-number" aria-hidden="true">{page.name}</div>}
    </div>
  );
}
