# Local setup

[Loopify](../README.md) · [Mobile setup](../mobile/README.md) · [Database maintenance](../database/README.md)

Start MySQL and the Spring Boot API first. The website and mobile app can then use the same accounts and listings. Email registration works without Google or an outgoing mail server.

| Service | Default address |
| --- | --- |
| MySQL | `localhost:3306`, database `loopify` |
| Spring Boot | [localhost:8082/api](http://localhost:8082/api/categories) |
| Website and admin dashboard | [localhost:5173](http://localhost:5173) |
| Metro for Android and iOS | `localhost:8081` |
| Mobile browser preview | [localhost:4173](http://localhost:4173) |

## Prerequisites

- Git, JDK 21 and MySQL 8.0.16 or newer
- Node.js 22.12 or newer and Yarn 4 through Corepack
- [Android Studio or Xcode](../mobile/README.md) for native builds

The backend includes a Gradle wrapper. Run `java -version` and `node --version` to check your installation. If Corepack is missing, install it with `npm install --global corepack`. Run `corepack enable yarn` once. In PowerShell, the `.cmd` versions of these commands work if script execution is restricted.

## Get the project

```sh
git clone https://github.com/ChuaYiQian04/Loopify.git
cd Loopify
```

Start each terminal in the repository root unless a section specifies another directory.

## Create the database

Run this once in MySQL Workbench, DBeaver or the MySQL console.

```sql
CREATE DATABASE loopify CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

Use an account with permission to create and alter tables in `loopify`. Flyway creates the tables and seeds roles and categories on first startup. Existing Flyway-managed databases can be reused.

## Configure local settings

Copy [application-local.properties.example](../backend/config/application-local.properties.example) to `backend/config/application-local.properties`. If that file already exists, keep it and add only missing settings.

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

Set your MySQL credentials in the local file.

```properties
DB_USERNAME=your_mysql_username
DB_PASSWORD=your_mysql_password
```

Git ignores the local file. [Spring Boot](../backend/src/main/resources/application.properties) loads it at startup. Environment variables take priority. For another MySQL host or port, uncomment the `DB_URL` line and change the connection details.

## Start the backend

From the repository root, run one of these commands.

| Terminal | Command |
| --- | --- |
| PowerShell | `cd backend` then `.\gradlew.bat bootRun` |
| Git Bash, macOS or Linux | `cd backend` then `sh gradlew bootRun` |

Wait for `Started BackendApplication`. Open [the categories endpoint](http://localhost:8082/api/categories) and check for a JSON array. Leave the terminal running.

## Start the website

Open a second terminal.

```sh
cd web
yarn install --immutable
yarn dev
```

Visit [Loopify](http://localhost:5173). The website uses `http://localhost:8082/api` by default. For a different address, see [web/.env.example](../web/.env.example). Use the same hostname for the website and API, then restart Vite.

## Start the mobile app

```sh
cd mobile
yarn install --immutable
yarn start
```

Metro serves the JavaScript bundle. Use a separate terminal for [Android installation over USB](../mobile/README.md#android-phone-over-usb) or [iOS installation](../mobile/README.md#ios).

## Administrator access

The marketplace and [admin dashboard](http://localhost:5173/admin) share a [login page](http://localhost:5173/login). Public registration creates a customer account. Administrators use a separate email address and sign in on the web.

1. In `backend/config/application-local.properties`, temporarily set `ADMIN_EMAIL` to an unused email and `ADMIN_PASSWORD` to a password of 12–72 characters and at most 72 UTF-8 bytes.
2. From `backend/`, run `sh gradlew createAdmin` or `.\gradlew.bat createAdmin` in PowerShell.
3. After the account is created, remove both settings from the file. Save the credentials in your password manager.
4. Sign in on the website. Loopify opens `/admin` for the administrator.

The task rejects existing email addresses. There is no default administrator password.

## Try a purchase

Flyway seeds roles and categories. There are no sample users, administrators or products.

1. **Seller** — Sign up with an email and a password of at least 12 characters. Log in, choose **Sell**, upload a JPEG or PNG, set a price and enable self-pickup. Publish the listing.
2. **Buyer** — Open a private window or a different browser profile. Register a second account. Find the item in **Explore** and choose **Chat with seller**. Send an offer and accept it from the seller window.
3. **Buyer** — Add the item to the cart and choose self-pickup. Enter a meeting point, place the order and open **My orders → Pay now**. Choose **Simulate payment**. No real payment details are needed.
4. **Seller** — Open **My orders → Sales** and mark the item ready for pickup.
5. **Buyer** — Confirm collection. Both accounts can now leave a review.

For courier delivery, add an address under **My account → Addresses** before checkout. Keep any leading zero in a Malaysian postcode. To try a refund, place another order and choose **Cancel and refund** in payment details before the seller starts fulfilment.

## Optional integrations

Restart Spring Boot after changing any of these settings.

### Google sign-up and login

Create a [Google OAuth web client](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) with `http://localhost` and `http://localhost:5173` as authorised JavaScript origins. Set `GOOGLE_CLIENT_ID` in the backend’s local properties file to the web client ID. The website reads the ID from the API.

Loopify accepts verified Gmail and Google Workspace identities. A matching email alone does not link two login methods. For Android and iOS, see [native Google sign-in](../mobile/README.md#google-sign-in).

### Manage login methods

On the website, customers open **My account → Security**. Administrators select their profile in the left sidebar, then **Security**. Mobile customers use **Account → Account settings**.

| Action | What confirms ownership |
| --- | --- |
| Connect Google | Current Loopify password and a Google account with the same email |
| Set a password for a Google-only account | Verification through the linked Google account |
| Disconnect Google | Current Loopify password |

Changing a login method signs the account out on every device and cancels outstanding password reset links.

### Password reset emails

Set `SMTP_USERNAME` to the sending Gmail address and `SMTP_PASSWORD` to a [Google App Password](https://support.google.com/accounts/answer/185833). The defaults use Gmail SMTP on port 587 with STARTTLS. For another provider, change `SMTP_HOST` and `SMTP_PORT`. Set `LOOPIFY_MAIL_FROM` only for an authorised sender alias.

Use **Forgot password?** for an account with a Loopify password. The newest link works once, expires after 15 minutes and revokes previous sessions when used. Requests within a minute do not send another email. Google-only accounts use Google recovery.

Open the link on the development computer or paste it into **Use reset link** on mobile. The default web address is `http://localhost:5173/reset-password`. Change `LOOPIFY_WEB_ORIGIN` if your website uses another origin.

### Uploaded images

Photos are stored in `backend/uploads/` when Spring Boot runs from `backend/`. Set `LOOPIFY_MEDIA_DIR` to change the directory. Keep the files with your database backups.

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
