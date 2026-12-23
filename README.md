# Saif Atelier — Firebase E-Commerce Storefront

A dynamic e-commerce storefront connected to your Firebase project (`saif-fc356`) with a **10-product slot catalog system**, **Cash on Delivery / bKash checkout**, and a dedicated **Admin Panel** (`#/admin`).

## Features
- **Curated 10-Product Storefront**: Responsive catalog with live search, category filtering, sorting, product detail view (PDP), variant selector, and stock indicators.
- **Shopping Bag & Checkout**: Slide-over cart drawer with free shipping progress indicator (`৳2,500` threshold), Cash on Delivery & bKash reference form, and instant Order Confirmation Receipts saved to Firestore (`orders`).
- **Admin Panel (`#/admin`)**:
  - Firebase Authentication (Google Sign-In & Email/Password).
  - Enforced 10-product slot manager (`01`–`10`) with live capacity meter, Add/Edit/Delete, live card preview, studio photo presets, custom image URLs, and one-click **Load 10 Starter Products**.
  - Customer Orders management with status filtering and live status updates.
  - Built-in Firestore connection check and copyable security rules.
- **GitHub Pages Ready**: Hash-based routing (`#/`, `#/admin`), bundled Vite assets, and included `.github/workflows/deploy.yml`.

## Firebase Console Setup (`saif-fc356`)
1. Go to **Firebase Console → Build → Firestore Database** and create a database (if not already created).
2. Open the **Rules** tab and paste the contents of `firestore.rules` (also copyable inside the app's Admin Panel → Firebase & GitHub Setup tab), then click **Publish**.
3. Go to **Authentication → Sign-in method** and enable **Google** and/or **Email/Password**.
4. If using Email/Password, add your admin account under **Authentication → Users**.
5. Under **Authentication → Settings → Authorized domains**, add your GitHub Pages domain (e.g. `yourusername.github.io`).

> Note: Please review and further harden `firestore.rules` (for example restricting admin writes to your specific admin UID or email) before launching broadly.

## Hosting on GitHub Pages
1. Push this repository to GitHub on the `main` branch.
2. In your GitHub repo, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. Every push to `main` automatically builds and publishes your live storefront via `.github/workflows/deploy.yml`.
