# __GULLYCORE_APP_NAME__

A one-page launch site on Gully Core: name, ticker and icon in, one wallet signature out. The page
simulates the exact transaction before it asks your wallet to sign, and it shows the launch fee.

```
npm install
npm run dev
```

`src/config.ts` names the chain (Base by default). The launch is the SDK's `quickLaunch`: No tax,
a $3,000 opening market cap, one pool holding the whole 1,000,000,000 supply, liquidity locked
forever. This page holds no key; your wallet signs.
