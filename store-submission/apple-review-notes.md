# App Review notes – BuyLow India

Paste each answer into App Store Connect › App Review Information › Notes, or into the reply in Resolution Center.

---

## 1. What is the purpose of the app and who is it for?

BuyLow India is a shopping app for a single local store. Customers in Zirakpur, Punjab (India) use it to buy kitchen appliances, crockery, grocery, home decor and household electronics, and get them delivered to their home.

Audience: adults living in Zirakpur (PIN codes 140603 and 140604) who want to order household products online. The app is in English, Hindi and Punjabi.

## 2. How do I use the app? (demo account)

No account is needed to browse, search or add items to the cart. An account is needed only to place an order, write or report a review, and see orders.

Demo account:

- Email: `appreview@buylowindia.com`
- Password: entered in App Store Connect (App Review Information, Sign-in information). It is kept locally in `store-submission/demo-credentials.local.md`, which is not in git.

Products that already have reviews from another user (for testing Report and Block user):

- Real Crest SC-303 2L Glass Electric Kettle 1500W
- MEGASTAR - Glass Tumbler

Main flows to try:

1. **Browse:** open the app. The Home tab shows categories and products. Tap a card or product.
2. **Search:** open the Search tab and type "kettle".
3. **Cart:** on a product page tap "Add to Cart", then open the Cart tab.
4. **Checkout:** tap Checkout. If you are not logged in, the app shows "Please login to place your order" with a Login button. Log in with the demo account and you return to checkout with the same cart.
5. **Delivery area:** at checkout enter PIN `140603` (accepted). Enter any other PIN, for example `110001`, and a message says delivery is only available in Zirakpur (PIN 140603, 140604).
6. **Payment:** "Place order" opens Razorpay checkout. In review builds, please stop at the Razorpay screen. A real payment is needed to finish an order.
7. **Reviews (user-generated content):** open one of the two products listed above (search 'Real Crest' or 'Glass Tumbler'). Under each review from another user there are two links:
   - **Report:** pick a reason (spam, offensive, harassment, false information, other). The report is saved on our server and the review is hidden for you right away. Reports appear in our admin panel under "Reported Reviews", where staff delete the review or dismiss the report.
   - **Block user:** confirm, and all reviews from that person are hidden for you.
8. **Delete account:** Account tab › "Delete Account & Data" at the bottom › confirm "Delete Forever". The account, saved addresses, cart, wishlist and that user's reviews are deleted from our server, and you are logged out.

## 3. Which external services, tools or platforms does the app use?

- **BuyLow India API** (`https://buylowindia.com/api`): our own server for products, cart, accounts, orders, reviews and support requests. Data is stored in MongoDB.
- **Razorpay:** online payment (UPI, cards, net banking, wallets). The app opens Razorpay's checkout (`checkout.razorpay.com`). We do not store card or UPI details.
- **Location:** only when the user taps "Current Location" to fill a delivery address. On iOS the address is looked up with the system geocoder (Expo Location). The web version uses OpenStreetMap Nominatim.
- **Camera and photo library:** only when the user adds photos to a review they are writing (Expo Image Picker).

The app has no ads and no third-party analytics or tracking SDKs. Sign in with Google and Sign in with Apple are switched off in this version. Login is email and password only.

## 4. Are there regional differences?

Yes. The app is for India only. Prices are in Indian rupees (₹), and delivery is only available in Zirakpur, Punjab (PIN codes 140603 and 140604). Anyone can browse the catalog, but checkout only accepts those two PIN codes.

## 5. Is the app in a regulated industry?

No. It sells general household goods (kitchen, crockery, grocery, home decor, electronics). No medicines, alcohol, tobacco, financial products, gambling or other regulated goods or services. Payments are handled by Razorpay, a licensed payment gateway in India.

## 6. Screen recording (record on a physical iPhone)

Record in one take and upload it in App Store Connect (App Review Information › Attachment) or share a link in the notes.

1. Open the app from the Home Screen (show the launch screen).
2. Browse the Home tab and open a category or card.
3. Use Search: type "kettle" and open a product.
4. Tap "Add to Cart" while logged out. Open the Cart and tap Checkout.
5. Show the "Please login to place your order" message. Tap Login and log in with the demo account.
6. Show that you return to checkout with the same cart.
7. Enter PIN `110001` and show the Zirakpur-only message. Change it to `140603`.
8. Tap "Current Location" and show the iOS location permission prompt with its text.
9. Tap Place order and show the Razorpay screen opening. Close it without paying.
10. Open a product with reviews. Tap **Report** on a review, pick a reason, and show the review disappear.
11. Tap **Block user** on another review, confirm, and show their reviews disappear.
12. Start writing a review and tap add photo. Show the camera or photo library permission prompt with its text.
13. Open the Account tab: show Orders, Saved addresses and Help.
14. Tap "Delete Account & Data", show the confirmation, confirm, and show that you are logged out.
15. Try to log in again with the deleted account and show that it fails. Use a separate test account for this step, not the demo account.
