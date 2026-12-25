export const phoneFormats = {
  iphone: { width: 1080, height: 2340, label: "iPhone · tall" },
  android: { width: 1080, height: 2400, label: "Android · tall" },
  classic: { width: 1080, height: 1920, label: "Classic · 9:16" },
} as const;
export type PhoneFormat = keyof typeof phoneFormats;
export type ReminderPosition = "middle" | "lower";
export type WallpaperMode = "photo" | "artwork";

// Conservative preview bands, not guaranteed OS safe areas: clock, system
// shortcuts and notification layouts vary by device and user preferences.
export function wallpaperLayout(format: PhoneFormat, position: ReminderPosition) {
  const { width, height } = phoneFormats[format];
  const panelHeight = Math.round(width * .26);
  const panelWidth = Math.round(width * .82);
  const y = Math.round(height * (position === "middle" ? .385 : .655));
  return { width, height, panel: { x: Math.round((width - panelWidth) / 2), y, width: panelWidth, height: panelHeight }, clockEnd: Math.round(height * .28), controlsStart: Math.round(height * .87) };
}

export function coverCrop(sourceWidth: number, sourceHeight: number, width: number, height: number) {
  if ([sourceWidth, sourceHeight, width, height].some(n => !Number.isFinite(n) || n <= 0)) throw new Error("Invalid image dimensions");
  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  return { x: (width - sourceWidth * scale) / 2, y: (height - sourceHeight * scale) / 2, width: sourceWidth * scale, height: sourceHeight * scale };
}
