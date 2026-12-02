import { featureRows } from "../../../../packages/core/workbuddy-poster";
import { currentColor } from "../../../../packages/core/poster-adjustments";
import type { Poster } from "../../../../packages/core/workbuddy-poster";

export const badgeX = 94;
export const badgeRadius = 35;

export const defaultGlyphs = {
  icon1: "M-11-14H11Q14-14 14-11V11Q14 14 11 14H-11Q-14 14-14 11V-11Q-14-14-11-14ZM-14 0H14M0-14V14",
  icon2: "M-11-14H5L11-8V14H-11ZM5-14V-8H11M-7-7V8",
  icon3: "M-11-6H11L14 12Q14 14 11 14H-11Q-14 14-14 12ZM-5-6V-9A5 5 0 0 1 5-9V-6M-6 0Q0 4 6 0",
};

export function featureBacking(theme = "#D99DA6") {
  const hex = theme.slice(1);
  const rgb = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
  const mix = (tone: number, amount: number) =>
    "#" + rgb.map(channel => Math.round(channel * (1 - amount) + tone * amount)
      .toString(16).padStart(2, "0")).join("");
  return {
    light: mix(255, 0.36),
    dark: mix(18, 0.09),
    rim: mix(255, 0.63),
  };
}

export function drawInitialFeatureBadges(ctx: CanvasRenderingContext2D, poster: Poster) {
  const { light, dark, rim } = featureBacking();
  ctx.save();
  for (const row of featureRows) {
    ctx.save();
    ctx.translate(badgeX, row.centerY);
    const fill = ctx.createLinearGradient(0, -badgeRadius, 0, badgeRadius);
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    ctx.beginPath();
    ctx.arc(0, 0, badgeRadius, 0, 2 * Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = rim;
    ctx.stroke();
    ctx.lineWidth = 2.3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = currentColor(poster, row.icon);
    ctx.stroke(new Path2D(defaultGlyphs[row.icon]));
    ctx.restore();
  }
  ctx.restore();
}
