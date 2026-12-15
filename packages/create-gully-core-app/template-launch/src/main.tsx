// SPDX-License-Identifier: MIT
import { getDeployment } from "@gullylabs/core-sdk/deployments";
import { gullycoreTransport } from "@gullylabs/core-sdk";
import { planQuickLaunch, quickLaunch, type QuickLaunchPlan } from "@gullylabs/core-sdk/launchpad";
import { StrictMode, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { createPublicClient, createWalletClient, custom, type Address, type Chain } from "viem";

import { APP_NAME, CHAIN_ID } from "./config";

/** A launch page in one file: name, ticker, icon, then a plain review, then one signature. Your wallet signs; this page holds no key. */
const deployment = getDeployment(CHAIN_ID);
if (deployment === undefined) throw new Error(`Chain ${CHAIN_ID} is not a Gully Core chain.`);
const chain: Chain = { id: CHAIN_ID, name: deployment.name, nativeCurrency: deployment.nativeCurrency, rpcUrls: { default: { http: [] } } };
const publicClient = createPublicClient({ chain, transport: gullycoreTransport(CHAIN_ID) });

type Eth = { request(a: { method: string; params?: unknown[] }): Promise<unknown> };
const eth = (): Eth => {
  const e = (window as unknown as { ethereum?: Eth }).ethereum;
  if (e === undefined) throw new Error("No wallet found. Install a wallet extension and reload.");
  return e;
};

function App(): ReactElement {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [image, setImage] = useState("");
  const [plan, setPlan] = useState<QuickLaunchPlan | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function wallet() {
    const accounts = (await eth().request({ method: "eth_requestAccounts" })) as Address[];
    const account = accounts[0];
    if (account === undefined) throw new Error("The wallet gave no account.");
    return createWalletClient({ account, chain, transport: custom(eth() as never) });
  }

  async function review(): Promise<void> {
    setBusy(true);
    setMsg("");
    try {
      const w = await wallet();
      setPlan(await planQuickLaunch(publicClient, { name, symbol, image: image || undefined, launcher: w.account.address }));
    } catch (e) {
      setPlan(null);
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function launch(): Promise<void> {
    setBusy(true);
    try {
      const w = await wallet();
      const r = await quickLaunch({ public: publicClient, wallet: w }, { name, symbol, image: image || undefined, launcher: w.account.address });
      setMsg(`${symbol.toUpperCase()} is live: ${r.token}`);
      setPlan(null);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ maxWidth: 480, margin: "48px auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
      <h1>{APP_NAME}</h1>
      <p>Launch a token on {deployment.name}. One transaction makes the token, opens its pool and locks the liquidity.</p>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} style={{ display: "block", width: "100%", marginBottom: 12 }} /></label>
      <label>Ticker<input value={symbol} onChange={(e) => setSymbol(e.target.value)} style={{ display: "block", width: "100%", marginBottom: 12 }} /></label>
      <label>Icon (ipfs://...)<input value={image} onChange={(e) => setImage(e.target.value)} style={{ display: "block", width: "100%", marginBottom: 12 }} /></label>
      <button disabled={busy || name === "" || symbol === ""} onClick={() => void review()} style={{ minHeight: 44 }}>Review</button>
      {plan !== null && (
        <section aria-live="polite">
          <ul>{plan.summary.map((l) => <li key={l}>{l}</li>)}</ul>
          {plan.simulation.ok ? (
            <button disabled={busy} onClick={() => void launch()} style={{ minHeight: 44 }}>Launch {symbol.toUpperCase()}</button>
          ) : (
            <p role="alert">{plan.simulation.error}</p>
          )}
        </section>
      )}
      {msg !== "" && <p role="status">{msg}</p>}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
