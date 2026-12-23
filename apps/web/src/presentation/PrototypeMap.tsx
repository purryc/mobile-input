import {
  ArrowDown,
  CornerUpLeft,
  GitFork,
  Home,
  List,
  TextCursorInput,
  LayoutGrid,
} from "lucide-react";
import {
  slideValue,
  type LiveSlide,
} from "../../../../packages/core/live-deck";
import { useUILanguage } from "../i18n";

function caption(page: LiveSlide, id: string) {
  const object = page.objects.find((o) => o.id === id);
  if (!object) return;
  const value = slideValue(object);
  return value.hidden ? undefined : value.text;
}

export function PrototypeMap({
  pages,
  current,
  onOpen,
}: {
  pages: LiveSlide[];
  current: string;
  onOpen: (id: string) => void;
}) {
  const en = useUILanguage() === "en";
  const title = en ? "Sitemap" : "页面地图";
  const names = pages.map(
    (p, i) => caption(p, "title") || (en ? "Screen " : "页面 ") + (i + 1),
  );
  return (
    <nav className="proto-map" aria-label={title}>
      <h3>
        <GitFork size={15} aria-hidden="true" />
        {title}
      </h3>
      <ol>
        {pages.map((p, i) => {
          const layout = p.prototype!.layout;
          const Icon =
            i === 0
              ? Home
              : layout === "form"
                ? TextCursorInput
                : layout === "list"
                  ? List
                  : LayoutGrid;
          const destination = p.prototype!.destination - 1;
          const action = caption(p, "action");
          const forward = destination === i + 1;
          const Edge = forward ? ArrowDown : CornerUpLeft;
          return (
            <li key={p.id}>
              <button
                className="ld-button"
                aria-current={p.id === current ? "page" : undefined}
                title={names[i]}
                onClick={() => onOpen(p.id)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{names[i]}</span>
              </button>
              {action && destination !== i && pages[destination] && (
                <div
                  className="proto-route"
                  title={action + " → " + names[destination]}
                >
                  <Edge size={13} aria-hidden="true" />
                  <span>
                    {action === names[destination]
                      ? en
                        ? "Continue"
                        : "继续"
                      : action}
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
