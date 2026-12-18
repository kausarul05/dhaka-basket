# Dhaka Basket

A mobile-first grocery storefront for Dhaka. Customers can search the catalog, open a shareable product page, review a basket, choose a delivery window, and revisit confirmed orders.

**Stack** · React, Vite, Express and SQLite via Node's built-in `node:sqlite`.

## Run locally

Install Node.js **24 or newer**, then run the following from the repository root.

```sh
npm ci
npm run build
npm start
```

Open [http://localhost:3001](http://localhost:3001). The server creates `data/basket.sqlite` and seeds the demo coupon on first startup.

In PowerShell, use `npm.cmd` if script execution is restricted. To use port 3000 for the built preview, run `$env:PORT = '3000'; npm.cmd start` and open [http://localhost:3000](http://localhost:3000).

For development, run `npm run api` in one terminal and `npm run dev` in another. Open [http://localhost:5173](http://localhost:5173). Vite proxies API requests to Express on port 3001.

Run the pricing, scheduling and order API checks with `npm test`.

## Deploy on Vercel

Import this repository using the Vite preset. The root `api/` directory connects the Express routes to Vercel Functions, and `vercel.json` builds the storefront into `dist`.

In the project's **Storage** tab, connect a [Turso Cloud SQLite database](https://vercel.com/marketplace/tursocloud) to the **Production** environment, then redeploy. The integration supplies the server-only variables `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. The server creates its tables and demo coupon when it first connects. Keep these variables in Vercel and out of Git.

Verify that `/api/products` returns groceries and `/api/slots` returns delivery windows. Then sign in with the demo account, place a test order, and verify the receipt in **My Orders** after refreshing. Browsing can use the bundled catalog while the API is temporarily unavailable. Local development continues to use the SQLite file under `data/`.

## Try a demo order

1. Open **Apple** to see its product details, then add one Apple and one Eggs. Use **Basket** to review the items and continue to checkout. On mobile, the fixed **Checkout** button also opens checkout directly.
2. Select **Sign in with demo account**. It signs in through DummyJSON using the public `emilys` / `emilyspass` account. An internet connection is required. Use a fictional address for the demo.
3. Apply **FRESH10**, enter a Dhaka address and choose an available delivery window.
4. Place the order. **My Orders** displays the confirmation, delivery window, items and total. Refresh to verify that the order is saved.

## Screenshots

| Storefront | Checkout on mobile | My Orders |
| --- | --- | --- |
| [![Storefront with search, categories and product cards](docs/storefront.png)](docs/storefront.png) | <img src="docs/mobile-checkout.png" alt="Checkout with delivery windows and basket totals on a phone" width="240"> | [Order history and receipt](docs/my-orders.png) |

[Product detail with related groceries](docs/product-detail.png) · [Mobile basket review](docs/basket-review.png)

## Decisions

- **BDT conversion.** I assumed a fixed demo rate of ৳120 per USD and rounded each item to the nearest taka. Prices stay predictable and the same catalog prices reach both the frontend and the order API.
- **Minimum and delivery.** I apply both thresholds to the merchandise subtotal after the coupon. Exactly ৳500 qualifies. Exactly ৳1,500 still incurs the assumed ৳60 delivery fee. Free delivery starts at ৳1,501. If a coupon pushes the basket below ৳500, the checkout shows how much more is needed and lets the customer add products or remove the coupon.
- **Delivery windows.** I assumed one-hour windows from 9 AM to 10 PM in Dhaka and a seven-calendar-day booking horizon. The first eligible window starts at least two hours after the current server time. A window can finish at 10 PM. If today's windows have passed the cutoff, checkout offers the next eligible day.
- **Slot capacity and retries.** Each window has three bookings. Full windows appear disabled. The order API rechecks the slot and inserts the booking inside one SQLite transaction. If another customer fills the slot first, checkout retains the basket and asks for another window. Retrying the same request ID returns the existing order.
- **Slow connections.** The browser shows its last loaded grocery catalog immediately and refreshes it in the background. Search previews cached matches while typing and sends one request after a 350 ms pause. The browser cancels older lookup requests, and Express searches its cached grocery catalog. Sorting and category filters run locally. The hero uses a responsive WebP of about 26 KB on phones, and product images load lazily and reserve their space to reduce layout shifts.
- **Checkout.** The basket survives reloads. Sign-in, address, delivery time and totals are on one page, with a visible progress checklist and a fixed total and order button on phones. The customer explicitly selects a slot. The order API recalculates totals from product IDs and quantities and asks for review if the displayed price changed. Cash on delivery is the assumed payment flow.
- **Product details and basket review.** Each grocery has a shareable URL, a copy-link action, and related items from the cached DummyJSON catalog. Returning to the store retains the current search and filters. Customers can adjust quantities in a keyboard-accessible side panel on desktop or bottom sheet on mobile. The mobile checkout shortcut goes directly to checkout.
- **Basket feedback.** An add action updates quantity in place, animates the product image to the basket and confirms the change on the product card. With reduced motion enabled, the quantity, basket count and confirmation update immediately. Keyboard focus stays on the quantity control. In checkout, each line keeps its quantity beneath the product name and its extended price on the right.
- **Identity.** Express validates credentials through DummyJSON and issues an HTTP-only session cookie. SQLite queries order history by authenticated user ID. The provided DummyJSON accounts are shared demo identities, so demo order history is visible to anyone using the same credentials on that installation.
- **With more time.** I would time first-time and returning checkout on a throttled connection, validate delivery addresses against a Dhaka service map, and add stock reservations and order status updates.

## API

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/products` | DummyJSON groceries with BDT prices, with an optional `q` search parameter |
| POST | `/api/login` | Validate DummyJSON credentials and start a basket session |
| GET / POST | `/api/session` / `/api/logout` | Read or end the basket session |
| GET | `/api/slots` | Return eligible windows and remaining booking capacity |
| POST | `/api/coupons/validate` | Calculate a quote from the basket and coupon |
| POST | `/api/orders` | Validate and save an order for the signed-in customer |
| GET | `/api/orders` | List the signed-in customer's orders |

Grocery metadata and product imagery come from [DummyJSON](https://dummyjson.com/docs/products). Demo authentication follows the [DummyJSON auth API](https://dummyjson.com/docs/auth).

### Hero photography

The homepage photograph was created with the built-in ImageGen tool and encoded as two WebP sizes in `public/images`.

<details>
<summary>ImageGen prompt</summary>

> Use case: photorealistic-natural. Asset: the right-hand photograph in a premium Dhaka grocery delivery website hero, landscape 3:2. Photograph a tactile handwoven market basket with fresh groceries: leafy greens, crisp cucumbers, ripe red tomatoes, red onions, lemons, and eggs nestled in a paper carton. Set it on a deep forest green linen-covered counter, backed by a rich dark green studio wall with soft natural window light from the upper right. Modern artisan grocery campaign art direction, warm realistic highlights, very dark evergreen shadows, subtle olive tones. Frame as a medium close-up at a 30-degree angle. Keep the basket centered slightly to the right with enough space around it to crop to a square; avoid cropping the main basket. Use believable natural materials and fresh produce, editorial commercial food photography, crisp textures, understated and warm. The entire image is a photograph, with no text, stickers, logos, borders, UI or watermark. Avoid people, hands and packaging labels.

</details>
