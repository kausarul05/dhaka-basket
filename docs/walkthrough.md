# Walkthrough practice

## 1. Catalog থেকে শুরু করো

Storefront-এ আগে search আর category filter দেখাও। তারপর `src/main.jsx`-এর `refreshCatalog` থেকে follow করো। React প্রথমে localStorage থেকে আগের catalog দেখায়, তারপর `GET /api/products` দিয়ে নতুন data নেয়। `server/catalog.js` DummyJSON groceries fetch করে, BDT price বানায় এবং SQLite-এ cache করে। `src/Store.jsx` ইতিমধ্যে পাওয়া data-তে search করে, তাই প্রতিটি keystroke-এ network request লাগে না।

## 2. Cart আর checkout দেখাও

একটা Apple আর একটা Eggs add করে checkout খোলো। `src/main.jsx`-এর `change` quantity update করে, আর cart localStorage-এ save হয়। `src/Checkout.jsx`-এ sign-in, address, slot এবং order summary এক পেজে আছে। Frontend `server/rules.js` থেকে একই `totals` function দিয়ে estimate দেখায়। Order submit করলে server product ID দিয়ে price আবার বের করে।

## 3. Coupon আর threshold explain করো

`FRESH10` apply করে subtotal, discount ও delivery fee দেখাও। `server/rules.js`-এ `merchandise = subtotal - discount`। এই amount ৳500 বা তার বেশি হলে order eligible। Free delivery পেতে amount ৳1500 ছাড়াতে হবে। Coupon-এ amount ৳500-এর নিচে গেলে checkout-এ কত টাকা কম দেখায়। চাইলে Eggs একাই basket-এ রেখে coupon apply করে এই case demo করো।

## 4. Slot আর order save দেখাও

একটা window বেছে order দাও। `deliveryWindows` Dhaka-র calendar day ধরে সময় বানায়, আর এখন থেকে দুই ঘণ্টার আগের start time বাদ দেয়। শেষ window রাত ৯টা–১০টা। `server/app.js`-এ `POST /api/orders` SQLite transaction-এর মধ্যে ওই slot-এর booking count দেখে এবং order insert করে। শেষ জায়গাটা দুইজন একই সময়ে চাইলে একজন success পাবে, অন্যজন নতুন slot বেছে নিতে পারবে। একই request ID retry করলে আগের order ফেরত আসে।

## 5. My Orders দেখাও

Confirmation দেখিয়ে page refresh করো। `GET /api/orders` browser session থেকে user ID পায়। Query-তে সেই user ID দিয়ে filter হয় বলে অন্য demo account-এর order এখানে আসে না। Order-এ checkout-এর unit price, quantity ও total save থাকে, তাই পরে catalog বদলালেও আগের receipt ঠিক থাকে।

## 6. Live change practice

`server/rules.js`-এ delivery fee `60` থেকে `80` করো। `server/checkout.test.js`-এ fee আর coupon quote-এর expectations নতুন value অনুযায়ী edit করো, তারপর `npm test` চালাও। Dev setup-এ API restart করে checkout refresh করো। ঠিক ৳1500-তে নতুন fee আর তার বেশি হলে free delivery দেখাও। Practice শেষে নিজের edit ফিরিয়ে আনতে পারো।

## Submission

Reviewed code public GitHub repo-তে push করো, তারপর brief-এর Google Form-এ repo link দাও। Walkthrough-এর আগে demo account দিয়ে একবার sign in আর order flow চালিয়ে দেখো।

## Demo-র আগে দুইটা edge case দেখো

- Apple + Eggs-এ `FRESH10` দিলে ৳598 subtotal থেকে ৳59 discount হয়। Merchandise ৳539, delivery ৳60, মোট ৳599।
- Basket-এ শুধু একটা Eggs রেখে coupon apply করলে merchandise ৳500-এর নিচে থাকে। Checkout কত টাকা কম বলে এবং order button disabled থাকে। Apple যোগ করে দেখো checkout আবার চালু হয়।
