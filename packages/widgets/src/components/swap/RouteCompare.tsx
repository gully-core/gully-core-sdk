// SPDX-License-Identifier: MIT
/**
 * "Compared N venues": the router's own comparison for the quote on screen, as an expandable row under the swap
 * details. Every row is read off the same `/quote` answer the quote came from (`core/routed.ts`
 * `parseRouteComparison`): what the user would receive at each venue, net of any routing fee, and the route in use.
 *
 * Display only. The route the widget USES is the widget's own choice (a Gully Core pool unless a routed fill is
 * strictly better than the pool quote the widget read itself), so the "In use" mark follows that choice, not the
 * API's order.
 */

import { useId, useState, type ReactElement } from "react";
import { compareFeeText, compareGapText, comparedVenueCount, type RouteChoice, type RouteComparison, type RouteComparisonRow } from "../../core/routed.js";
import { formatAmount, formatPercentFromBps } from "../../core/format.js";

export interface RouteCompareProps {
  readonly comparison: RouteComparison;
  readonly choice: RouteChoice;
  readonly tokenOut: { readonly symbol: string; readonly decimals: number };
}

/** The row the widget is using: the routed venue it chose, else the best Gully Core row (`-1` when none is listed). */
export function rowInUse(rows: readonly RouteComparisonRow[], choice: RouteChoice): number {
  if (choice.kind === "routed") return rows.findIndex((r) => !r.core && r.venueId === choice.quote.venueId);
  return rows.findIndex((r) => r.core);
}

const OUTCOME_TEXT: Readonly<Record<string, string>> = { "no-pool": "no pool for this pair", error: "could not be read", unreadable: "could not be read", disabled: "switched off" };

export function RouteCompare(props: RouteCompareProps): ReactElement | null {
  const { comparison, choice, tokenOut } = props;
  const [open, setOpen] = useState(false);
  const id = useId();
  const n = comparedVenueCount(comparison);
  if (n === 0) return null;
  const best = comparison.rows.reduce((m, r) => (r.amountOut > m ? r.amountOut : m), 0n);
  const used = rowInUse(comparison.rows, choice);
  return (
    <div className="gullycore-compare" data-open={open ? "true" : "false"}>
      <button type="button" className="gullycore-compare__toggle" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <span>
          Compared {n} venue{n === 1 ? "" : "s"}
        </span>
        <span aria-hidden="true">{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <div id={id} className="gullycore-compare__body">
          <table className="gullycore-compare__table">
            <thead>
              <tr>
                <th scope="col">Venue</th>
                <th scope="col">You receive</th>
                <th scope="col">Routing fee</th>
              </tr>
            </thead>
            <tbody>
              {comparison.rows.map((r, i) => (
                <tr key={`${r.venueId}:${i}`} data-used={i === used ? "true" : undefined}>
                  <th scope="row">
                    {r.legs.length > 1 ? r.legs.map((l) => `${l.venueName} ${formatPercentFromBps(l.shareBps)}`).join(" + ") : r.venueName}
                    {i === used ? <span className="gullycore-compare__used">In use</span> : null}
                  </th>
                  <td>
                    {formatAmount(r.amountOut, tokenOut.decimals)} {tokenOut.symbol}
                    <span className="gullycore-compare__gap">{compareGapText(r, best)}</span>
                  </td>
                  <td>{compareFeeText(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {comparison.notQuoted.length > 0 ? (
            <p className="gullycore-compare__note">
              Also asked: {comparison.notQuoted.map((x) => `${x.venueName} (${OUTCOME_TEXT[x.outcome] ?? "no quote"})`).join(", ")}.
            </p>
          ) : null}
          <p className="gullycore-compare__note">Amounts are after the routing fee. A Gully Core pool pays no routing fee; a fill at another venue pays the fee read from the router contract.</p>
        </div>
      ) : null}
    </div>
  );
}
