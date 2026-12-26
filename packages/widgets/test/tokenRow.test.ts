import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PICKED_ON_OTHER_SIDE, tokenLine, TokenRow } from "../src/components/swap/TokenSelect.js";
import { WIDGET_CSS } from "../src/styles/css.js";
import type { TokenInfo } from "../src/index.js";

/* Owner screenshot, 2026-12-25, "Select a token": ETH was grey with no reason, and each second line read "also in Native
   currency mark, Robinhood Chain tokens" and was cut off. */
const usdg = { address: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168", symbol: "USDG", name: "Global Dollar", decimals: 6, listSource: { name: null, alsoIn: ["Native currency mark", "Robinhood Chain tokens"] } } as unknown as TokenInfo;
const eth = { address: "0x0000000000000000000000000000000000000000", symbol: "ETH", name: "Ether", decimals: 18, isNative: true } as TokenInfo;
const row = (token: TokenInfo, taken: boolean) => renderToStaticMarkup(createElement(TokenRow, { token, taken, selected: false, onPick: () => undefined }));

describe("a token row", () => {
  it("the second line is the name and the address, never which lists carry it", () => {
    expect(tokenLine(usdg)).toBe("Global Dollar · 0x5fc5...d168");
    expect(tokenLine(eth)).toBe("Ether");
    expect(row(usdg, false)).not.toMatch(/also in|currency mark/);
  });
  it("a token that cannot be picked says why", () => {
    expect(row(eth, true)).toContain(PICKED_ON_OTHER_SIDE);
    expect(row(eth, true)).toContain("disabled");
    expect(row(eth, false)).not.toContain(PICKED_ON_OTHER_SIDE);
  });
  it("the line wraps instead of being cut, and the reason is not faded out", () => {
    const css = WIDGET_CSS;
    const rule = (sel: string) => css.split(`${sel} {`)[1]?.split("}")[0] ?? "";
    expect(rule(".gullycore-token-row__name")).toMatch(/overflow-wrap: anywhere/);
    expect(rule(".gullycore-token-row__name")).not.toMatch(/nowrap|ellipsis/);
    expect(rule(".gullycore-token-row:disabled")).not.toContain("opacity");
  });
});
