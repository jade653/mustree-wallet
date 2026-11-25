# REFERENCES

All checks were made on **2026-11-25** by reading each repository's LICENSE file directly
(shallow clone without checkout, `git show HEAD:LICENSE`). Reference repositories were only
read; none of their code was run, built, or installed.

## A. Code taken (adapted) — permissive licenses only

| Repository | Commit | License (checked) | Files | What was taken | What was changed |
| --- | --- | --- | --- | --- | --- |
| [shadcn-ui/ui](https://github.com/shadcn-ui/ui) | `055aa6b7837b1808456a24beb4c97a677864aa82` | MIT (`LICENSE.md`) | `apps/v4/registry/new-york-v4/ui/button.tsx` | `buttonVariants` cva structure, Button with `asChild` | `@radix-ui/react-slot` instead of the `radix-ui` meta package; sizes tuned for 360px; removed `dark:` variants (tokens handle dark mode); added `danger-outline` variant; default `type="button"` |
| 〃 | 〃 | 〃 | `.../ui/dialog.tsx` | Dialog wrapper components (Overlay, Content, Header, Footer, Title, Description) | `@radix-ui/react-dialog` package; removed `tw-animate-css` animations; localized close label passed as a prop; footer is a 2-column grid |
| 〃 | 〃 | 〃 | `.../ui/input.tsx` | Input class list | Height 40px, removed `dark:` and `file:` classes |
| 〃 | 〃 | 〃 | `.../ui/badge.tsx` | `badgeVariants` structure | Wallet status variants (success / caution / danger / demo); no `asChild` |
| 〃 | 〃 | 〃 | `.../ui/skeleton.tsx` | Skeleton | `bg-muted` |
| 〃 | 〃 | 〃 | `apps/v4/lib/utils.ts`, `apps/v4/app/globals.css` | `cn()` helper idea (clsx + tailwind-merge); token naming and `@theme inline` mapping pattern | All color values are our own (teal); fewer tokens; added `danger-soft`, `caution-*`, `success-*` |

Files that carry adapted code have a comment at the top naming the source file.

## B. Used as documentation / API reference (no code copied)

| Repository | Commit | License (checked) | What was referenced |
| --- | --- | --- | --- |
| [wxt-dev/wxt](https://github.com/wxt-dev/wxt) | `a4e5a8f28d60e632ea53a5b3cbd54408303ccc7c` | MIT | `templates/react/` (wxt.config.ts, package.json scripts, tsconfig extends `.wxt/tsconfig.json`); `defineBackground` / `wxt/browser` import paths; how `srcDir`, `publicDir`, aliases and `imports: false` resolve (read from the installed package) |
| [radix-ui/primitives](https://github.com/radix-ui/primitives) | `eb3a2b7091293e27df8f9ba906632d8daa3d81a3` | MIT | Used as an npm dependency only (`onOpenAutoFocus` to move first focus to "Go back") |
| [enkryptcom/enKrypt](https://github.com/enkryptcom/enKrypt) | `c5434c2d8160884d33c77c506db0e419f5e04ad9` | MIT | Directory layout of `packages/extension/src/ui/action/views/` (lock screen, send process, add network, settings split into separate views) to sanity-check our screen split. No code copied |
| [MetaMask/metamask-design-system](https://github.com/MetaMask/metamask-design-system) | `737a5e78af37f501e850406e49d56067fa8976fc` | MIT | Layout of `packages/design-tokens/src/` (separate light/dark theme token files, brand vs. semantic colors) as a reference for token structure. No code or colors copied |

## C. Read-only references (layout and flow ideas only, no code)

| Repository | Commit | License (checked) | What was looked at |
| --- | --- | --- | --- |
| [MetaMask/metamask-extension](https://github.com/MetaMask/metamask-extension) | `54976daace9f28281f1a09570053c737084dd8aa` | Proprietary ConsenSys license (all rights reserved terms) | Directory names under `ui/pages/confirmations/components/confirm/info/` (approve, native transfer, NFT transfer, batch) — confirms that approvals, transfers and simulations are separate views |
| [rainbow-me/browser-extension](https://github.com/rainbow-me/browser-extension) | `62ea10cc0e98cf05eab68b6dafc8d392183f87dc` | GPL-3.0 | Directory names under `src/entries/popup/pages/messages/` (RequestAccounts, SendTransaction, SignMessage, AddEthereumChain) — one approval screen per request type |
| [RabbyHub/Rabby](https://github.com/RabbyHub/Rabby) | `99db3534192f6d70c23409bc2b5e13244336e470` | **MIT** (confirmed today) | Directory names under `src/ui/views/Approval/components/` and the props of `NoActionAlert.tsx` — the idea that an undecodable request gets its own explicit "no action recognized" treatment. Kept read-only as instructed even though the license is MIT |
| [tahowallet/extension](https://github.com/tahowallet/extension) | `ffd72e87d710eac3d005471bbe5b72a0594beaeb` | **GPL-3.0 + additional terms** (`LICENSE-GPLv3.txt`, `LICENSE-additional-terms.txt`) | File names under `ui/components/Signing/SignatureDetails/` (message vs. typed-data vs. transaction details) |

## npm dependencies

Installed packages (not copied code) and their licenses: wxt (MIT), @wxt-dev/module-react (MIT),
react / react-dom (MIT), tailwindcss / @tailwindcss/vite (MIT), @radix-ui/react-dialog (MIT),
@radix-ui/react-slot (MIT), class-variance-authority (Apache-2.0), clsx (MIT), tailwind-merge (MIT),
lucide-react (ISC), uqr (MIT); dev: typescript (Apache-2.0), eslint (MIT), @eslint/js (MIT),
typescript-eslint (MIT), eslint-plugin-react-hooks (MIT), globals (MIT).

## Not used

No blog posts, tutorials, or "wallet template" repositories were used.
