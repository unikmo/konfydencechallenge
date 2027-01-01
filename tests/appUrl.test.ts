import { canonicalBaseUrl, canonicalUrl } from "../lib/appUrl";

describe("canonical app URLs", () => {
  const original = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
    else process.env.NEXT_PUBLIC_APP_URL = original;
  });

  it("falls back to the public site, never localhost", () => {
    delete process.env.NEXT_PUBLIC_APP_URL;
    expect(canonicalBaseUrl()).toBe("https://konfydence.com");
    expect(canonicalUrl("/account/verify/link?token=abc").href).toBe(
      "https://konfydence.com/account/verify/link?token=abc",
    );
  });

  it("uses NEXT_PUBLIC_APP_URL when set", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://konfydence.com/";
    expect(canonicalUrl("/de/account/verify").origin).toBe("https://konfydence.com");
  });
});
