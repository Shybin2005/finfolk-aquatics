# Finfolk Aquatics

A live-fish and aquarium supplies shop with email/password accounts, customer wishlists, a shopping bag, orders, payment review and a manager desk. The front end uses React and Next.js. Local development uses SQLite. Netlify uses the same schema in a persistent Turso database.

## Update your existing Mac project

Double-click Finfolk-Launch-Update.zip in Downloads. Keep the extracted folder there. Use your existing project terminal with Node 24 active. Press Control + C to stop the server. Run these commands from the folder containing your existing package.json and .env.local.

```sh
node ~/Downloads/Finfolk-Launch-Update/update.mjs
cd ../Finfolk-Launch
npm run dev
```

Open http://localhost:3000 in Chrome. In VS Code, use File → Open Folder and choose Finfolk-Launch to edit the new version. Keep the old folder and your virtual environment. If npm is missing in a new terminal, activate the original environment with source /path/to/your/.venv/bin/activate using its actual path.

The updater creates a sibling folder and copies your local database and environment. The original remains a fallback. The new copy uses the supplied code. Merge any custom source edits separately. The two databases are independent after the copy. Never run both shops for real orders. If your database is remote or uses another path, make a verified backup and test the migration on a separate copy first. The automatic updater will stop for that configuration.

## First steps after updating

1. Sign in with your usual manager email and password. In Manager desk → Inventory, edit each product and enter its actual available stock. New stock fields start at zero. Check the sample catalog, prices, care notes and images against what you sell.
2. Open Business settings → Delivery & policies. Enter serviceable six-digit PIN codes separated by commas. Enter shop contact information, delivery timing, live-arrival terms and your approved policies. Save. An empty list blocks checkout.
3. Orders use the product subtotal after coupon discounts rounded to whole rupees. Below ₹3,000 the delivery fee is ₹200. From ₹3,000 it is free. For example ₹2,800 plus ₹200 totals ₹3,000 and delivery is still charged. A ₹3,200 basket with 10% off totals ₹2,880 plus ₹200. No returns after delivery. Customers may request cancellation before delivery.
4. The supplied QR is static. Customers must enter the displayed total and send a transaction reference. Verify the exact amount and reference in the receiving account before confirming payment. A submitted reference alone never marks an order paid. Confirm payment, accept and mark delivered. For cash on delivery, accept first and record receipt when collected. Reserve stock at order placement. Review abandoned unpaid orders and cancel manually to release stock. For cancelled payments, reconcile funds outside the shop before recording a refund reference. No money is automatically refunded.
5. Enter product and other order costs for profit reports. Record monthly operating expenses separately to avoid double counting. Sales include delivery charged and discounts. The Excel file covers all orders, items and expenses. Review pending and cancelled rows separately. PDF invoices are simple order summaries with Latin text support and no tax calculation. Verify local invoice and policy requirements before launch.

## Fresh installation only

1. Unzip the download. In VS Code, choose **File → Open Folder** and select **Finfolk-Launch-Update**, the folder containing package.json.
2. Install Node.js 22.13 or newer. Open **Terminal → New Terminal** in VS Code.
3. Run the following commands. Setup asks for the email you want to use as manager and creates a private .env.local file and a local database.

```sh
npm ci
npm run setup
npm run dev
```

4. Open http://localhost:3000. Choose **Create account**. For the manager, use the email you entered during setup and a password of at least 12 characters. Expand **Manager setup** and copy the key from FINFOLK_MANAGER_SETUP_KEY in your .env.local file. Once enrolled, you sign in with just your email and password.
5. Sign out through **My orders** or the manager navigation. Create another account with a different email to test customer shopping. Customer registration never grants the manager role. No accounts or credentials are included in this download.

## Publish on Netlify

1. Create a Turso database for production and generate a database auth token. Keep its libsql:// database URL and token private. Production starts with the sample catalog and an empty account and order database. Existing hosted customer records are not exported.
2. Push this folder to your own Git repository. .gitignore excludes local credentials, installed packages and the local database. In Netlify choose **Add new project → Import an existing project**, then select your repository. The build needs server functions, so use repository import.
3. Before deploying, add these environment variables in Netlify with access for **Builds and Functions**.

| Variable | Value |
| --- | --- |
| TURSO_DATABASE_URL | Production libsql:// database URL |
| TURSO_AUTH_TOKEN | Turso database token with read/write access |
| SHOP_URL | Exact public HTTPS origin for account links |
| GMAIL_USER | Dedicated sender address ending in @gmail.com |
| GMAIL_APP_PASSWORD | Secret 16-character Google app password for this sender |
| FINFOLK_MANAGER_EMAIL | Email reserved for your manager |
| FINFOLK_MANAGER_SETUP_KEY | Generate a fresh private key with the command below |

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

4. Deploy. netlify.toml sets Node 22, the build command and .next output. The build applies pending schema migrations. Use a separate database and environment variables if enabling deploy previews for non-production branches.
5. Open your Netlify URL, register the manager account using the production setup key, then test with a customer account. After manager registration, you can remove the setup key and redeploy. Keep the manager email configured. Complete the checks below before sharing.
6. Use a private repository. Never commit credentials, database files, backups or real customer exports. The supplied UPI QR and payment identity are deliberately visible in the shop and in the project files. Confirm the payee before deployment. Editing the payee requires replacing both the QR and the matching details in components/payment.tsx.

## Integrations and launch checklist

- Local development works without email keys. With email configured, first login requires inbox confirmation. Password recovery uses single-use links valid for 30 minutes. Use SHOP_URL and both Gmail settings on Netlify. In your dedicated Google account enable 2-Step Verification, then open https://myaccount.google.com/apppasswords and generate an app password for Finfolk. Use the app password only in Netlify Production as a secret. Never use the regular Google password. Keep the sender separate from the manager login. Redeploy after changing environment variables.
- Gmail SMTP uses TLS on port 465. Test delivery from Netlify to a different mailbox. Existing unverified customers can use Forgot password to verify and set a new password. Check the function log for GMAIL_ACCEPTED or SMTP error codes without sharing credentials or email links. Acceptance alone does not confirm inbox delivery. For an authentication error, check the sender and its app password. Gmail may limit sending or block unusual sign-ins.
- Alternatively, remove both Gmail variables and set MAIL_FROM and RESEND_API_KEY for Resend. Use a verified sending domain for customer delivery. If either Gmail setting is present, the app requires both and does not retry via Resend.
- Manual UPI and cash on delivery need no gateway. Optional Razorpay requires RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET. Configure payment.captured events at /api/razorpay with the matching webhook secret. Test a signed capture, a failed payment, a duplicate event, and a payment arriving after cancellation in test mode before enabling live keys.
- Optional WhatsApp updates require WA_PHONE_ID, WA_ACCESS_TOKEN, WA_API_VERSION, WA_TEMPLATE and WA_LANGUAGE. Use an approved template with order number and status as two body parameters. Customers opt in at checkout. Verify delivery in a test account. Notifications are best effort and have no automatic retry queue.
- Run npm run backup for a private local snapshot in ~/Finfolk-Backups. The first npm run dev each UTC day also takes a snapshot if the local database exists. Protect these files. To test recovery, restore a copy into a separate project with the server stopped, run npm run db:migrate and inspect the restored records. For production, configure Turso retention, scheduled off-site backups and a restore test with your provider. Local snapshots do not cover Turso.
- Run npm run build followed by node scripts/test-shop.mjs to test with an isolated temporary database. Run npm audit --omit=dev before each release. Test a phone and desktop, QR scanning, upload, customer and manager accounts, policies, cancel and refund handling and a full delivery. Run a staging security review, configure provider rate limits and verify access controls before opening to the public.
- This package does not create vendor accounts, transfer local orders to Turso, send a real payment or deploy the website.
