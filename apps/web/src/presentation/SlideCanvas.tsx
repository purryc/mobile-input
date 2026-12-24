import "./prototype.css";
import { useUILanguage } from "../i18n";
import { columnIds } from "../../../../packages/core/slide-sketch";
import { displayFont } from "../../../../packages/core/poster-adjustments";
import { useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  ArrowRight,Calendar,Clock,MapPin,Book,Coffee,Leaf,Heart,ShoppingBag,ChartColumn,User,Mail,Music,Camera,Bike,Sun,Ticket,House,
  Monitor,
  Tablet,
  Briefcase,
  Feather,
  Battery,
  Star,
  Link2,
  Search, ClipboardCheck,
} from "lucide-react";
import {
  slideTargets,
  slideValue,
  type LiveSlide,
  type SlideObject,
} from "../../../../packages/core/live-deck";
const icons: Record<string, typeof Monitor> = {
  calendar:Calendar,clock:Clock,pin:MapPin,star:Star,check:ClipboardCheck,book:Book,coffee:Coffee,leaf:Leaf,
  heart:Heart,bag:ShoppingBag,chart:ChartColumn,user:User,search:Search,mail:Mail,music:Music,camera:Camera,
  bike:Bike,sun:Sun,ticket:Ticket,home:House,
  显示器: Monitor,
  平板: Tablet,
  手提包: Briefcase,
  羽毛: Feather,
  电池: Battery,
  星形: Star,
  连接: Link2,
};
// Keep all of a scanned note in its box. Balance the last line and keep
// Chinese sentence punctuation with the preceding characters.
function flowNoteLines(note: string) {
  const rest = Array.from(note);
  const lines: string[] = [];
  while (rest.length) {
    let take = Math.ceil(rest.length / Math.ceil(rest.length / 12));
    if (/[，。；、：！？]/.test(rest[take] ?? "")) take += 1;
    lines.push(rest.splice(0, take).join(""));
  }
  return lines;
}

function FlowDiagram({nodes, tint, stroke}: {nodes: string[]; tint?:string; stroke?:number}) {
  const detailed = nodes.some(node => node.includes("\n"));
  const width = detailed ? 310 : 206;
  const step = Math.min(360, (1116 - width) / (nodes.length - 1));
  const start = 576 - (nodes.length - 1) * step / 2;
  const weight = stroke ?? 2;
  const rail = "#898C95";
  return (
    <svg viewBox="0 0 1152 434" role="img" aria-label={nodes.join(" → ")} data-flow-diagram="">
      <rect width="1152" height="434" fill="#F4F4F5"/>
      <line x1="46" y1="217" x2="1106" y2="217" stroke={rail} strokeWidth={weight}/>
      {nodes.map((label, i) => {
        const direction = i % 2 ? -1 : 1;
        const color = tint ?? (i % 2 ? "#303341" : "#BD202C");
        const [title, ...notes] = label.split("\n");
        const lines = flowNoteLines(notes.join(""));
        const size = Math.min(32, (width - 24) / Math.max(1, Array.from(title).length));
        const height = lines.length ? 160 : 84;
        const center = 112 * direction;
        return <g key={i} transform={`translate(${start + i * step} 217)`} textAnchor="middle">
          <line y2={center - direction * height / 2} stroke={rail} strokeWidth={weight}/>
          <circle r="14" fill="#F4F4F5" stroke={color} strokeWidth={weight} strokeOpacity=".5"/>
          <circle r="8" fill={color}/>
          <rect x={-width / 2} y={center - height / 2} width={width} height={height}
            fill="white" stroke={color} strokeWidth={weight} data-flow-box=""/>
          <text y={center - lines.length * 15} dy=".35em" fontSize={size} fontWeight="500"
            fill={color} data-flow-label="">{title}</text>
          {lines.map((line, j) =>
            <text key={j} y={center - lines.length * 15 + 41 + j * 29}
              dy=".35em" fontSize="22" fill="#363842" data-flow-note="">{line}</text>)}
        </g>;
      })}
    </svg>
  );
}

export function ProductArtwork({ object, menuPhoto }: { object: SlideObject; menuPhoto?: string }) {
  const v = slideValue(object),
    id = useId().replace(/:/g, "");
  if (object.role === "flow" && v.flowNodes?.length) return <FlowDiagram nodes={v.flowNodes} tint={v.tint} stroke={v["stroke-width"]}/>;
  // Source-atop keeps the product cutout transparent and leaves its outline intact.
  const tint = v.tint && <filter id={id+"-tint"} colorInterpolationFilters="sRGB">
    <feFlood floodColor={v.tint} floodOpacity=".42"/>
    <feComposite in2="SourceGraphic" operator="atop"/>
  </filter>;
  const filter = v.tint ? "url(#"+id+"-tint)" : undefined;
  if (v.src && v.imageViewport) {
    const b=v.imageViewport;
    return <svg viewBox={`${b.x} ${b.y} ${b.width} ${b.height}`} aria-label={object.label}>
      <defs>{tint}<clipPath id={id}><path d={v.outline}/></clipPath></defs>
      <image filter={filter} href={v.src} width={v.imageWidth} height={v.imageHeight} clipPath={`url(#${id})`}/>
    </svg>;
  }
  if (v.src)
    return (
      <>
        <img src={menuPhoto ?? v.src} alt={object.label} draggable={false} style={{filter,objectFit:menuPhoto ? "cover" : v.imageFit??"contain",objectPosition:menuPhoto ? "50% 76%" : undefined}} />
        {tint && <svg aria-hidden="true" style={{position:"absolute",width:0,height:0}}>
          <defs>{tint}</defs>
        </svg>}
      </>
    );
  // Reuse the existing raster and its product-only silhouette. No shadow or text is included.
  return (
    <svg viewBox="0 0 491 310" aria-label="华为折叠 PC">
      <defs>{tint}
        <clipPath id={id}>
          <polygon
            points="6,174 68,9 74,6 337,32 350,34 382,204 378,210 292,192 278,233 268,239 11,180"
            transform="scale(1.26713 1.2661)"
          />
        </clipPath>
      </defs>
      <image filter={filter}
        href="./assets/xiaoyi-work/poster/original.png"
        x="-183"
        y="-418"
        width="720"
        height="960"
        clipPath={`url(#${id})`}
      />
    </svg>
  );
}
// Wrap at natural glyph widths; never horizontally scale or shrink a sentence to one line.
function fittedSize(o:SlideObject, text:string, box:{width:number;height:number}) {
  if(o.type!=="text")return o.size;
  const minimum=Math.min(o.size,o.tag?15:o.role==="title"?36:22);
  let size=o.size;
  const lines=(n:number)=>text.split("\n").reduce((sum,line)=>sum+Math.max(1,Math.ceil(Array.from(line).reduce((w,c)=>w+(/[\u0000-\u00ff]/.test(c)?0.55:1),0)*n/box.width)),0);
  while(size>minimum && lines(size)*size*(o.style?.lineHeight??1.4)>box.height)size--;
  return size;
}
function contrast(hex:string) {
  const [r,g,b]=[1,3,5].map(i=>{const c=parseInt(hex.slice(i,i+2),16)/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4});
  return r*.2126+g*.7152+b*.0722>.179?"#101623":"#fff";
}
export function SlideCanvas({
  interactive,
  onFollow,
  page,
  total,
  selected,
  highlight,
  busy,
  onHover,
  onSelect,
  onSelectRange, renderPictureChip,
  thumbnail = false,
}: {
  page: LiveSlide;
  onFollow?:()=>void;
  interactive?:{values:Map<string,string>;set:(key:string,value:string)=>void;advance:()=>void};
  total?: number;
  selected?: string | string[];
  highlight?: string | string[];
  busy?: string[];
  onHover?: (id?: string) => void;
  renderPictureChip?: (id:string)=>React.ReactNode;
  onSelectRange?: (ids: string[]) => void;
  onSelect?: (id: string, additive: boolean) => void;
  thumbnail?: boolean;
}) {
  const drag = useRef<{id:number; x:number; y:number; moved:boolean} | undefined>(undefined);
  const [marquee,setMarquee] = useState<CSSProperties>();
  function range(e: PointerEvent<HTMLElement>, finish: boolean) {
    const start = drag.current;
    if (!onSelectRange || !start || start.id !== e.pointerId) return;
    if (!start.moved && Math.hypot(e.clientX-start.x,e.clientY-start.y) < 5) return;
    start.moved = true;
    const paper = e.currentTarget.getBoundingClientRect();
    const left = Math.min(start.x,e.clientX), right = Math.max(start.x,e.clientX);
    const top = Math.min(start.y,e.clientY), bottom = Math.max(start.y,e.clientY);
    if (!finish) {
      setMarquee({left:left-paper.left, top:top-paper.top,width:right-left,height:bottom-top});
      return;
    }
    const targets = e.currentTarget.querySelectorAll<HTMLElement>("[data-slide-object]:not(.ld-background)");
    const ids = Array.from(targets).filter(node => {
      const r = node.getBoundingClientRect();
      return r.left < right && r.right > left && r.top < bottom && r.bottom > top;
    }).map(node=>node.dataset.slideObject!);
    setMarquee(undefined);
    onSelectRange(ids);
  }
  const english = useUILanguage() === "en";
  const proto=page.prototype;
  const unit=proto?.platform==="mini"?3.6:12.8;
  const passive=thumbnail||!!interactive;
  const targets = passive ? undefined : slideTargets(page);
  const backdrop = page.objects.find((o) => o.role === "background")!;
  const bg = slideValue(backdrop);
  const generated = page.theme === "generated";
  const title = generated && page.objects.find(o=>o.role==="title" && !slideValue(o).hidden);
  const Paper = generated && !passive ? "section" : "div";
  const reference=bg.menuReference;
  const styledMenu = reference && proto?.platform === "mini" &&
    page.objects.some(o=>o.id==="product" && o.entries[0].value.src==="./assets/xiaoyi-work/hotpot.svg");
  const preserveBackground = styledMenu || backdrop.entries.slice(1,backdrop.index+1)
    .some(e=>e.kind==="color" || e.kind==="style");
  const background = bg.hidden ? "transparent" : reference && !preserveBackground ?
    `linear-gradient(165deg,${reference.surface} 48%,color-mix(in srgb,${reference.accent} 13%,${reference.surface}))` : generated ? bg.color : page.theme === "dark-product"
    ? `radial-gradient(ellipse at 85% 20%,#ffffff09,transparent 65%),${bg.color}`
    : `radial-gradient(ellipse at 85% 80%,${bg.color} 0%,#FFFCF7 85%)`;
  return (
    <Paper
      aria-label={generated && !passive ? title ? slideValue(title).text : page.name : undefined}
      className="ld-paper"
      data-sampled={reference ? true : undefined}
      data-menu-style={styledMenu || undefined}
      data-platform={proto?.platform} data-palette={proto?.palette}
      data-page={page.id}
      data-artifact-scope={targets?.scope}
      data-theme={page.theme}
      style={{
        ...(proto?{"--accent":reference?.accent??proto.accent,"--tile-radius":(unit===3.6?16:24)/unit+"cqw"}:{}),
        background: bg.opacity === undefined ? background : "transparent",
      }}
      onPointerDown={e => {
        drag.current = undefined;
        if (!onSelectRange || e.button !== 0 || e.pointerType === "touch" ||
            (e.target as Element).closest(".ld-object:not(.ld-background)")) return;
        drag.current = {id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
        (e.target as Element).setPointerCapture(e.pointerId);
      }}
      onPointerMove={e => range(e,false)}
      onPointerUp={e => {
        range(e,true);
        if (drag.current) drag.current.id = -1;
      }}
      onPointerCancel={() => {drag.current = undefined; setMarquee(undefined);}}
      onClickCapture={e => {
        if (drag.current?.moved && e.detail) e.stopPropagation();
        drag.current = undefined;
      }}
      onPointerLeave={() => onHover?.(undefined)}
    >
      {proto && proto.layout!=="form" && proto.panels.map((b,i)=>{
        const heading=page.objects.find(o=>o.id==="heading-"+(i+1))!;
        const label=slideValue(heading);
        const field=proto.layout==="cards"&&!label.hidden && heading.binding;
        const chosen=!!field&&!!interactive&&interactive.values.get(field)===label.text;
        if(label.hidden && page.objects.filter(o=>o.id==="detail-"+(i+1)||o.id==="symbol-"+(i+1)).every(o=>slideValue(o).hidden))return null;
        return <div className="proto-tile" data-option={field?true:undefined} key={heading.id} data-chosen={chosen||undefined}
          style={{left:b.x/unit+"%",top:b.y/7.2+"%",width:b.width/unit+"%",height:b.height/7.2+"%"}}>
          {interactive&&field&&<button className="proto-choice" aria-label={label.text} aria-pressed={chosen}
            onClick={()=>interactive.set(field,label.text??"")}/>}
        </div>
      })}
      {!page.theme && <div className="ld-eyebrow" aria-hidden="true">HUAWEI · MATEBOOK FOLD</div>}
      {!page.objects.some(o=>columnIds.includes(o.id) && !slideValue(o).hidden) && page.regions?.filter(r=>r.surface).map(r=>{
        const boxes=page.objects.filter(o=>r.objectIds.includes(o.id)&&!slideValue(o).hidden).map(o=>slideValue(o).box);
        if(!boxes.length)return null;
        const x=Math.min(...boxes.map(b=>b.x))-24,y=Math.min(...boxes.map(b=>b.y))-24;
        const right=Math.max(...boxes.map(b=>b.x+b.width))+24,bottom=Math.max(...boxes.map(b=>b.y+b.height))+20;
        return <div key={r.id} className="ld-region-surface" aria-hidden="true" style={{left:x/12.8+"%",top:y/7.2+"%",width:(right-x)/12.8+"%",height:(bottom-y)/7.2+"%"}}/>;
      })}
      {page.objects.filter(o=>o.id!=="notes").map((o) => {
        const v = slideValue(o);
        const text = o.id === "page-number" && total && v.text === o.entries[0].value.text
          ? v.text?.replace(/\d+$/, String(total).padStart(2, "0")) : v.text;
        const original = v.box;
        // Let edited copy use vacant space below its region before reducing type.
        // Stop at the next overlapping column object; very long copy remains scrollable.
        const floor = page.objects.filter(n=>n.id!==o.id && n.type!=="background" && !slideValue(n).hidden)
          .map(slideValue).filter(n=>n.box.y>=original.y+original.height-1 && n.box.x<original.x+original.width && n.box.x+n.box.width>original.x)
          .reduce((y,n)=>Math.min(y,n.box.y-10),656);
        const fontSize = v["font-size"] ?? o.size;
        const approximateLines=(v.text??"").split("\n").reduce((sum,line)=>sum+Math.max(1,Math.ceil(Array.from(line).reduce((n,c)=>n+(/[\u0000-\u00ff]/.test(c)?0.55:1),0)*fontSize/original.width)),0);
        const desired=approximateLines*fontSize*(o.style?.lineHeight??1.4)+2;
        const b=o.type==="text" && v.sizeLocked === undefined && (o.index>0 || v["font-size"] !== undefined)?{...original,height:Math.max(original.height,Math.min(desired,floor-original.y))}:original;
        if (v.hidden) return null;
        const placeholder = columnIds.includes(o.id) && !v.src;
        const isSelected = !thumbnail && (Array.isArray(selected) ? selected.includes(o.id) : selected === o.id);
        const highlighted = !thumbnail && (Array.isArray(highlight) ? highlight.includes(o.id) : highlight === o.id);
        const Tag = o.tag ?? (o.role === "title" ? "h1" : o.role === "subtitle" ? "h2" :
          o.role === "body" || o.role === "detail" ? "p" : "span");
        const Icon = icons[v.text ?? ""] ?? Monitor;
        const radius = v["corner-radius"] === undefined ? undefined : v["corner-radius"]/unit+"cqw";
        const border = o.type === "image" && !v.flowNodes && v["stroke-width"] !== undefined
          ? v["stroke-width"]/unit+"cqw solid currentColor" : undefined;
        const style: CSSProperties & { "--font": string } = {
          left: b.x / unit + "%",
          top: b.y / 7.2 + "%",
          ...(generated && !proto && o.type==="text" && v.sizeLocked === undefined ? {
            width:"max-content",
            height:"max-content",
            maxWidth:b.width/unit+"%",
            maxHeight:b.height/7.2+"%",
          } : {
            width:b.width/unit+"%",
            height:b.height/7.2+"%",
          }),
          ...(proto?.platform==="web" && !page.objects.some(o=>o.id==="product") && (o.role==="title" || o.role==="subtitle")
            ? {alignItems:o.role==="title"?"flex-end":"flex-start"} : {}),
          transform: v.angle ? "rotate("+v.angle+"deg)" : undefined,
          opacity: v.opacity === undefined ? undefined : v.opacity/100,
          background: o.type === "background" && v.opacity !== undefined ? background : undefined,
          borderRadius: radius, border,
          overflow: radius && o.type === "image" ? "hidden" : undefined,
          color: v.color,
          fontFamily: v.fontFamily ? displayFont(v.fontFamily) : undefined,
          "--font": (v["font-size"] ?? fittedSize(o, v.text??"", b))/unit+"cqw",
          fontWeight:o.style?.weight,
          lineHeight:o.style?.lineHeight??1.4,
          letterSpacing:v.spacing !== undefined ? v.spacing/unit+"cqw" : o.style?.tracking ? o.style.tracking/unit+"cqw":undefined,
          textAlign:o.style?.align??"left",
          justifyContent:o.style?.align==="center"?"center":o.style?.align==="right"?"flex-end":"flex-start",
        };
        const button=o.component==="button",field=o.component==="input";
        if(button||field)style.borderWidth=v["stroke-width"] ? v["stroke-width"]/unit+"cqw" : 0;
        const accent=reference && v.color===proto?.accent ? reference.accent : v.color;
        if(reference && o.type==="icon")style.color=accent;
        if(styledMenu && o.type==="text" && !button && v.color===o.entries[0].value.color){
          if(o.id==="title" || o.id.startsWith("heading-")){
            style.color="#151518";
            style.fontWeight=750;
          } else if(o.id==="subtitle" || o.id.startsWith("detail-")) style.color="#65656d";
        }
        const price=styledMenu && o.id.startsWith("heading-") && v.color===o.entries[0].value.color
          ? text?.match(/(¥[0-9]+)$/)?.[0] : undefined;
        if(button){style.backgroundColor=accent;style.color=contrast(accent)}
        const pulse=button && v.pulse;
        if(pulse&&!interactive&&!thumbnail) {
          style.animation="reference-pulse "+pulse.ms+"ms ease-in-out 2";
          Object.assign(style,{"--pulse-size":pulse.scale});
        }
        const slot=o.binding||page.id+"-"+o.id;
        if(interactive&&button)return <button type="button" key={o.id} style={style} className="ld-object ld-text" data-component="button" onClick={e=>{
          const el=e.currentTarget;
          if(!pulse||matchMedia("(prefers-reduced-motion: reduce)").matches)return interactive.advance();
          if(el.disabled)return;
          el.disabled=true;
          const animation=el.animate([{scale:"1"},{scale:"0.94"},{scale:String(pulse.scale)},{scale:"1"}],{duration:pulse.ms,easing:"ease-in-out"});
          animation.onfinish=()=>{el.disabled=false;if(el.isConnected&&el.closest("dialog[open]"))interactive.advance()};
        }}>
          {text}
          {proto?.platform==="mini" && page.id!=="screen-"+proto.destination &&
            <span className="proto-follow" aria-hidden="true"><ArrowRight/></span>}
        </button>;
        if(interactive&&field)return <input key={o.id} style={style} className="ld-object ld-text" data-component="input"
          autoComplete="off" placeholder={text} aria-label={text} maxLength={100} value={interactive.values.get(slot)??""}
          onChange={e=>interactive.set(slot,e.target.value)}/>;
        const content=interactive && proto?.layout==="list" && o.binding ? interactive.values.get(o.binding)||text : text;
        return (
          <div
            data-component={o.component}
            key={o.id}
            id={generated && !passive ? page.id+"-"+o.id : undefined}
            data-target={passive ? undefined : o.id}
            data-slide-object={o.id}
            data-artifact-part={targets?.get(o.id)?.part}
            data-artifact-label={targets?.label(o.id,english)}
            data-region={o.groupId}
            data-role={o.role}
            data-value={text}
            data-color={v.color}
            data-transparent={v.opacity === 0 || undefined}
            data-font-family={v.fontFamily ?? ""}
            className={`ld-object${placeholder ? " ld-picture-slot" : ""} ld-${o.type}${isSelected ? " selected" : ""}${highlighted ? " highlighted" : ""}${!thumbnail && busy?.includes(o.id) ? " busy" : ""}`}
            style={style}
            role={passive || placeholder ? undefined : "button"}
            tabIndex={passive || placeholder ? undefined : 0}
            aria-label={passive ? undefined : o.label}
            aria-pressed={passive || placeholder ? undefined : isSelected}
            onPointerEnter={() => onHover?.(o.id)}
            onClick={placeholder ? undefined : (e) => onSelect?.(o.id, e.shiftKey || e.metaKey || e.ctrlKey)}
            onKeyDown={placeholder ? undefined : (e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                onSelect?.(o.id, e.shiftKey || e.metaKey || e.ctrlKey);
              }
            }}
          >
            {o.type === "text" ? (
              Tag === "li" ? <ul><li>{text}</li></ul> : <Tag>{price && content===text ? <>{text?.slice(0,-price.length)}<strong className="menu-price">{price}</strong></> : content}</Tag>
            ) : o.type === "image" ? (
              placeholder ? renderPictureChip?.(o.id) : <ProductArtwork object={o} menuPhoto={styledMenu && v.src==="./assets/xiaoyi-work/hotpot.svg" ? "./assets/xiaoyi-work/hotpot-table.jpg" : undefined} />
            ) : o.type === "icon" ? (
              <div className="ld-badge" style={{borderRadius:radius}}>
                {o.id==="brand-mark" && v.text==="品牌标志" ?
                  <svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor">
                    <path fillRule="evenodd" d={proto?.mark || "M2 16L16 2L30 16L16 30ZM10 16L16 22L22 16L16 10Z"}/>
                  </svg> : <Icon size="50%" strokeWidth={v["stroke-width"] ?? 1.5} />}
              </div>
            ) : null}
            {button && onFollow && <span className="proto-follow" aria-hidden="true"
              title={english?"Go to linked screen":"前往关联页面"}
              onClick={e=>{e.stopPropagation();onFollow()}}><ArrowRight/></span>}
          </div>
        );
      })}
      {marquee && <div className="ld-marquee" style={marquee} aria-hidden="true"/>}
      {!page.theme && <div className="ld-page-number" aria-hidden="true">{page.name}</div>}
    </Paper>
  );
}
