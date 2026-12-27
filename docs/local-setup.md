# Run Loopify locally

[Project overview](../README.md) · [API reference](api-documentation.md) · [Database management](../database/README.md)

The website needs two processes and a running MySQL server. You can test registration, listings, chat and checkout without setting up Google, sending email or installing the [mobile app](../mobile/).

## Prerequisites

| Tool | Requirement |
| --- | --- |
| Git | Clone the repository |
| JDK 21 | Run Spring Boot using the included Gradle wrapper |
| MySQL 8.0.16 or newer | A local server and a development account that can create and alter tables in `loopify` |
| Node.js | Use Node 22.12 or newer for the web app |
| Yarn | The [web package](../web/package.json) pins Yarn 4.19.0 through Corepack |

Check `java -version` and `node --version`. If Corepack is missing, install it with `npm install --global corepack`. Run `corepack enable yarn` once. If PowerShell blocks a script shim, use `npm.cmd`, `corepack.cmd` or `yarn.cmd`.

## Get the project

```sh
git clone https://github.com/ChuaYiQian04/Loopify.git
cd Loopify
```

The commands below start in the repository root unless a step names a different folder.

## Create the database

Start MySQL and run this SQL once in your MySQL client, such as DBeaver or MySQL Workbench.

```sql
CREATE DATABASE loopify CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

If you already have a Loopify database managed by Flyway, keep it. For a first installation, use an empty schema. Spring Boot automatically applies the [migrations](../backend/src/main/resources/db/migration/) and validates the schema at startup.

## Configure local settings

Copy [the template](../backend/config/application-local.properties.example) to `backend/config/application-local.properties` **only if the local file does not already exist**.

**PowerShell**

```powershell
if (-not (Test-Path backend/config/application-local.properties)) {
    Copy-Item backend/config/application-local.properties.example backend/config/application-local.properties
}
```

**Git Bash, macOS or Linux**

```sh
test -f backend/config/application-local.properties || cp backend/config/application-local.properties.example backend/config/application-local.properties
```

If you already have a local file, copy any missing settings from the template and keep your existing values. Only the two MySQL fields are required for the default setup.

```properties
DB_USERNAME=your_mysql_username
DB_PASSWORD=your_mysql_password
```

Keep all personal settings in `backend/config/application-local.properties`. Git ignores this file, and [application.properties](../backend/src/main/resources/application.properties) loads it automatically. Environment variables take precedence. The default database is `loopify` on `localhost:3306`. To use a different port, remove the leading `#` from the local `DB_URL` line and adjust the port.

Keep passwords and signing keys out of tracked files and browser configuration. If `JWT_SECRET` is unset, the backend generates a temporary signing key at startup. To persist it across restarts, set `JWT_SECRET` in the local file to a Base64-encoded random key of at least 32 bytes.

## Start the backend

In terminal 1, run one of the following.

**PowerShell**

```powershell
cd backend
.\gradlew.bat bootRun
```

**Git Bash, macOS or Linux**

```sh
cd backend
sh gradlew bootRun
```

Wait for `Started BackendApplication`. Keep the terminal open. Visit [the categories API](http://localhost:8082/api/categories). A successful response is a JSON array. Gradle's progress percentage alone does not confirm that the API is running.

## Start the website

Open terminal 2 at the repository root.

```sh
cd web
yarn install --immutable
yarn dev
```

Open [http://localhost:5173](http://localhost:5173). The website uses `http://localhost:8082/api` by default. No web environment file is required. For a different API, see [web/.env.example](../web/.env.example). Use the same hostname on both sides for browser sessions. Restart Vite after changing its environment.

Stop each process with **Ctrl+C** in its terminal.

## Administrator access

Customers and administrators use the same [login page](http://localhost:5173/login) and web server. After login, Loopify opens the [dashboard](http://localhost:5173/admin) for administrators and the marketplace for customers. Mobile sign-in is for customers only.

1. Choose a new email address that is unused on the marketplace. In the ignored `backend/config/application-local.properties`, temporarily set `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Use 12 to 72 characters and at most 72 UTF-8 bytes.
2. From `backend/`, run `./gradlew createAdmin` or `.\gradlew.bat createAdmin` in Windows PowerShell. This creates one account with the ADMIN role and a hashed password. It refuses existing email addresses. There is no default password or public admin registration.
3. Remove those two entries from the local file after creation. Keep the credentials in your password manager. Restart the backend if it was already running before the update.
4. Run `yarn dev` from `web/` and sign in with your new administrator credentials. Log out to switch accounts.

Use a separate email for each role. Accounts manually assigned both roles cannot sign in.

## Try a purchase

Flyway seeds roles and categories. There are no sample users, administrators or products.

1. **Seller** — Sign up with an email and a password of at least 12 characters. Log in, choose **Sell**, upload a JPEG or PNG, set a price and enable self-pickup. Publish the listing.
2. **Buyer** — Open a private window or a different browser profile. Register a second account. Find the item in **Explore** and choose **Chat with seller**. Send an offer and accept it from the seller window.
3. **Buyer** — Add the item to the cart and choose self-pickup. Enter a meeting point, place the order and open **My orders → Pay now**. Choose **Simulate payment**. No real payment details are needed.
4. **Seller** — Open **My orders → Sales** and mark the item ready for pickup.
5. **Buyer** — Confirm collection. Both accounts can now leave a review.

For courier delivery, add an address under **My account → Addresses** before checkout. Keep any leading zero in a Malaysian postcode. To try a refund, place another order and choose **Cancel and refund** in payment details before the seller starts fulfilment.

## Optional integrations

Restart the backend after changing credentials. Each integration works independently.

### Google sign-up and login

1. Create a [Google OAuth web client](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid). Add `http://localhost` and `http://localhost:5173` as authorized JavaScript origins for local testing.
2. Paste the web client ID after `GOOGLE_CLIENT_ID=` in `backend/config/application-local.properties`. The website reads it from the backend. No client secret or separate frontend setting is needed.
3. Open **Sign up** or **Log in**. The Google button appears when a client ID is configured. Loopify accepts verified Gmail and Google Workspace identities. Matching email addresses never link accounts automatically. Public sign-up always creates a customer.

### Manage login methods

Customers open **My account > Security** and administrators open **Security** on the dashboard. Mobile customers use **Account settings**. Use the website for Google verification if the native Google client is unavailable.

- To add Google to a password account, choose **Connect Google**, enter the current Loopify password and verify the Google account with the same email.
- To add a Loopify password after joining with Google, choose **Set password**, enter a new password twice on the website and confirm the linked Google account.
- Once both methods are active, use either to log in. **Disconnect Google** requires the current Loopify password. Changing a login method signs you out on every device and cancels outstanding password reset links.
- Google administrators can use the shared website login. Their role stays unchanged. Mobile login remains limited to customers.

### Password reset emails

In `application-local.properties`, set `SMTP_USERNAME` to the sending Gmail address and `SMTP_PASSWORD` to a [Google App Password](https://support.google.com/accounts/answer/185833). Loopify defaults to Gmail SMTP on port 587 with STARTTLS. For another STARTTLS provider, uncomment and edit `SMTP_HOST` and `SMTP_PORT`. The sender defaults to the authenticated address. Set `LOOPIFY_MAIL_FROM` to use an authorized alias.

Use **Forgot password?** with an active password account whose inbox you can access. The sender and recipient can be different. Google-only members recover their accounts through Google. Loopify shows the same confirmation for unknown and registered addresses.

The newest link works once, expires after 15 minutes and revokes prior sessions when used. Requests within one minute do not send a second email. The default link opens `http://localhost:5173/reset-password`, so open it on the development computer. Set `LOOPIFY_WEB_ORIGIN` to the HTTPS website origin for a deployment that serves this route.

### Uploaded images

Starting the backend from `backend/` stores photos under `backend/uploads/`. To change the location, set `LOOPIFY_MEDIA_DIR` to an absolute persistent directory outside the public web root. Back up the files with the database.

## Run tests

From `web/`, run the following. The browser tests simulate API responses. Playwright starts Vite automatically or reuses port 5173.

```sh
yarn lint
yarn build
yarn playwright install chromium
yarn playwright test
```

From `backend/`, run `sh gradlew test` or `.\gradlew.bat test`. Integration tests create and remove isolated MySQL schemas. See the [database guide](../database/README.md) for test permissions and validation commands.

To exercise live chat, checkout, refunds, delivery and moderation against a temporary database, install the web dependencies and Chromium first. Leave port 4173 free. Run the following from `backend/` in Git Bash, macOS or Linux.

```sh
LOOPIFY_CHAT_BROWSER=true sh gradlew test --tests "*ChatBrowserTests" --rerun-tasks
```

In PowerShell, set `$env:LOOPIFY_CHAT_BROWSER='true'` and run `.\gradlew.bat test --tests "*ChatBrowserTests" --rerun-tasks`. Remove the setting afterwards with `Remove-Item Env:LOOPIFY_CHAT_BROWSER`.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Connection refused on port 8082 | Look for the first startup exception in terminal 1. Confirm that MySQL is running and try the categories API again. |
| Access denied or unknown database | Check the database name, MySQL user permissions and the local credentials file. Environment variables take precedence. |
| Flyway checksum mismatch | Restore the original applied migration from Git. Put new schema changes in a new migration. See [migration management](../database/README.md) before changing any history. |
| Port 5173 is busy | Vite requires that port. Check for a running copy of the website before starting a second instance. |
| No listings | Publish an item from a seller account. Drafts and paused listings are private. |
| Forgot password returns 503 | Check both SMTP fields and restart Spring Boot. |
| Reset email missing | Confirm you used a registered password account. Check spam, wait at least one minute and look for `Reset delivery failed` in the backend log. |
| Protected API returns 401 | Log in again and use the current access token. See [authentication examples](api-documentation.md#authentication). |

## Mobile application

Start the API, then run `yarn install --immutable` and `yarn start` from `mobile/`. Follow the [React Native CLI guide](../mobile/README.md) for USB debugging, native installation, the browser preview and integration tests.
