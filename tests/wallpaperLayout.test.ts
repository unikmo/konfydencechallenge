import { coverCrop, phoneFormats, wallpaperLayout, type PhoneFormat } from "../lib/lockscreens/wallpaperLayout";
describe("wallpaper safe layout", () => {
  for (const key of Object.keys(phoneFormats) as PhoneFormat[]) {
    for (const position of ["middle","lower"] as const) {
      test(`${key} ${position}: reminder fits between illustrative system bands`, () => {
        const a=wallpaperLayout(key,position);
        expect(a.panel.x).toBeGreaterThan(a.width*.07);
        expect(a.panel.x+a.panel.width).toBeLessThan(a.width*.93);
        expect(a.panel.y).toBeGreaterThan(a.clockEnd);
        expect(a.panel.y+a.panel.height).toBeLessThan(a.controlsStart);
      });
    }
  }
  test("photo cover preserves aspect and fills viewport", () => {
    for (const source of [[1920,1080],[1080,1920],[2000,2000]]) {
      const crop=coverCrop(source[0],source[1],1080,2400);
      expect(crop.width).toBeGreaterThanOrEqual(1080);
      expect(crop.height).toBeGreaterThanOrEqual(2400);
      expect(crop.width/crop.height).toBeCloseTo(source[0]/source[1]);
    }
    expect(()=>coverCrop(0,20,1080,1920)).toThrow();
  });
});
