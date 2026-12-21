/* ============================================================================
   <GullyCoreConnectButton />

   RainbowKit's `ConnectButton` with Gully Core chrome.

   Built on `ConnectButton.Custom` rather than styling `ConnectButton` through
   the theme, because the sidebar's wallet control is a specific shape from the
   design spec — 22px avatar, mono address, pulsing status dot — that no theme
   token reaches. `ConnectButton.Custom` is RainbowKit's supported render-prop
   escape hatch: we still get their connection state machine, modal wiring and
   ENS resolution, and only own the markup.

   Every state RainbowKit can be in is handled explicitly. The `unsupported`
   branch matters most: a user connected to a chain the config does not list must
   be sent to the chain modal, never allowed to fall through to a normal
   connected pill, or the app will happily build transactions for a chain with no
   Gully Core deployment on it.
   ============================================================================ */

import { ConnectButton } from '@rainbow-me/rainbowkit'

export interface GullyCoreConnectButtonProps {
  /**
   * `sidebar` fills its container and matches the dapp sidebar's footer control.
   * `inline` is a compact pill for headers and toolbars.
   */
  readonly variant?: 'sidebar' | 'inline'
  /** Show the current network next to the account. Defaults to false. */
  readonly showChain?: boolean
  /** Show the native balance in the account pill. Defaults to false. */
  readonly showBalance?: boolean
  /** Label for the disconnected state. */
  readonly label?: string
  /** Extra class on the outer element. */
  readonly className?: string
  /**
   * What to render while the wallet is on a chain the config does not list.
   * `prompt` (default): a "Wrong network" button that opens the chain modal.
   * `account`: the normal account pill - for an app that already tells the
   * reader, in one place of its own, that the wallet is elsewhere and gates
   * every write on the chain itself, so a second warning would only repeat it.
   */
  readonly unsupported?: 'prompt' | 'account'
}

function cx(...parts: readonly (string | false | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}

export function GullyCoreConnectButton({
  variant = 'sidebar',
  showChain = false,
  showBalance = false,
  label = 'Connect wallet',
  className,
  unsupported = 'prompt',
}: GullyCoreConnectButtonProps) {
  const root = cx('gullycore-connect', `gullycore-connect--${variant}`, className)

  return (
    <ConnectButton.Custom>
      {({
        account,
        chain,
        openAccountModal,
        openChainModal,
        openConnectModal,
        authenticationStatus,
        mounted,
      }) => {
        // RainbowKit is not ready until the wagmi store has rehydrated from
        // storage. Rendering the connected state before that flashes
        // "Connect wallet" at an already-connected user on every reload, so the
        // whole tree is hidden — not unmounted — to keep layout stable.
        const ready = mounted && authenticationStatus !== 'loading'
        const connected =
          ready &&
          account &&
          chain &&
          (!authenticationStatus || authenticationStatus === 'authenticated')

        return (
          <div
            className={root}
            {...(!ready && {
              'aria-hidden': true,
              style: { opacity: 0, pointerEvents: 'none', userSelect: 'none' },
            })}
          >
            {(() => {
              if (!connected) {
                return (
                  <button
                    type="button"
                    className="gullycore-connect__btn gullycore-connect__btn--cta"
                    onClick={openConnectModal}
                  >
                    <svg className="gullycore-connect__ic" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3M4 7.5V17a2 2 0 0 0 2 2h14V8H6.5A2.5 2.5 0 0 1 4 5.5M16 13.5h.01" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="gullycore-connect__label">{label}</span>
                  </button>
                )
              }

              if (chain.unsupported && unsupported === 'prompt') {
                return (
                  <button
                    type="button"
                    className="gullycore-connect__btn gullycore-connect__btn--error"
                    onClick={openChainModal}
                  >
                    <span className="gullycore-dot gullycore-dot--error" aria-hidden="true" />
                    <span className="gullycore-connect__label">Wrong network</span>
                    <span className="gullycore-connect__sr">
                      Connected to an unsupported network. Activate to switch.
                    </span>
                  </button>
                )
              }

              return (
                <>
                  {showChain && !chain.unsupported ? (
                    <button
                      type="button"
                      className="gullycore-connect__btn gullycore-connect__btn--chain"
                      onClick={openChainModal}
                    >
                      {chain.hasIcon && chain.iconUrl ? (
                        <img
                          className="gullycore-connect__chain-icon"
                          src={chain.iconUrl}
                          alt=""
                          style={
                            chain.iconBackground
                              ? { background: chain.iconBackground }
                              : undefined
                          }
                        />
                      ) : (
                        <span className="gullycore-connect__chain-icon" aria-hidden="true" />
                      )}
                      <span className="gullycore-connect__chain-name">{chain.name}</span>
                      <span className="gullycore-connect__sr">Switch network</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="gullycore-connect__btn gullycore-connect__btn--account"
                    onClick={openAccountModal}
                  >
                    {account.ensAvatar ? (
                      <img className="gullycore-connect__avatar" src={account.ensAvatar} alt="" />
                    ) : (
                      <span className="gullycore-connect__avatar" aria-hidden="true" />
                    )}
                    <span className="gullycore-connect__address">{account.displayName}</span>
                    {showBalance && account.displayBalance ? (
                      <span className="gullycore-connect__balance">{account.displayBalance}</span>
                    ) : null}
                    <span
                      className={cx(
                        'gullycore-dot',
                        account.hasPendingTransactions
                          ? 'gullycore-dot--pending'
                          : 'gullycore-dot--success',
                        'gullycore-dot--pulse',
                      )}
                      aria-hidden="true"
                    />
                    <span className="gullycore-connect__sr">
                      {account.hasPendingTransactions
                        ? 'Wallet connected, transaction pending. Activate for account details.'
                        : 'Wallet connected. Activate for account details.'}
                    </span>
                  </button>
                </>
              )
            })()}
          </div>
        )
      }}
    </ConnectButton.Custom>
  )
}
