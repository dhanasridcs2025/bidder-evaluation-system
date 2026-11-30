# Production Deployment Guide: Bidder-Wise Comparative Technical Evaluation System

This guide provides end-to-end instructions for deploying the **Bidder-Wise Comparative Technical Evaluation and PDF Generation System** to production.

---

## 1. System Overview & Architecture

- **Backend**: Express.js (Node.js >= 20.0.0), Prisma ORM (`@prisma/client: ^6.19.0`), JWT Auth, Helmet, CORS, and PDFKit for dynamic PDF report generation.
- **Frontend**: Single-Page Application (HTML5, Vanilla JS, CSS3) with responsive UI, dynamic document/bidder matrix evaluation, and client-side PDF previewing.
- **Database**: MySQL 8.0+ (supports managed providers like Aiven, Railway, AWS RDS, PlanetScale, or self-hosted MySQL).

---

## 2. Safe Database Deployment & Migration

### Critical Safety Rule
> [!IMPORTANT]
> **NEVER run `prisma migrate reset` in production.** It drops all tables and wipes all existing records.

### Database Schema State:
The repository has an incremental migration `20261121000100_add_shared_requirements` covering shared requirements (`Requirement`, `DocumentRequirement`). If deploying to a brand-new production MySQL instance, use **`prisma db push`** or synchronize Prisma's migration table safely without resetting data.

### Step 1: Provision your Production MySQL Database
Create a database instance on your chosen provider (e.g., [Aiven](https://aiven.io), [Railway](https://railway.app), or [AWS RDS]):
- Ensure SSL/TLS is enabled if required by the provider (`?sslaccept=strict` or `?ssl-mode=REQUIRED`).
- Obtain the database connection URL:
  ```text
  mysql://<USER>:<PASSWORD>@<HOST>:<PORT>/<DATABASE>?sslaccept=strict
  ```

### Step 2: Push Schema to Production Database Safely
From the backend directory (`bidder-delivery/bidder-evaluation-backend`):
```bash
# 1. Generate Prisma client
npx prisma generate

# 2. Safely synchronize schema without deleting data
npx prisma db push
```

### Step 3: Seed Initial Admin Account (Only if starting fresh)
If the database has no users yet:
```bash
# Set environment variables for the seed admin:
SEED_ADMIN_EMAIL="admin@yourdomain.com" SEED_ADMIN_PASSWORD="YourStrongPassword123!" node prisma/seed.js
```
*(If you already have existing users in your database, skip this step to preserve them).*

---

## 3. Backend Deployment (e.g. Render / Railway)

### Recommended Platform: **Render (Web Service)**

1. **Create Web Service**:
   - Connect your Git repository.
   - Set **Root Directory**: `bidder-delivery/bidder-evaluation-backend`
   - Set **Runtime**: `Node`
   - Set **Build Command**:
     ```bash
     npm install && npx prisma generate
     ```
   - Set **Start Command**:
     ```bash
     node src/server.js
     ```

2. **Configure Environment Variables on Render**:
   | Variable | Value | Description |
   | :--- | :--- | :--- |
   | `NODE_ENV` | `production` | Enables production error sanitization |
   | `PORT` | `5000` | Port listened to by backend |
   | `DATABASE_URL` | `mysql://...` | Production MySQL connection URL |
   | `JWT_SECRET` | *(64-character random string)* | Cryptographic secret for signing tokens |
   | `JWT_EXPIRES_IN`| `8h` | Token expiration period |
   | `CORS_ORIGIN` | `https://your-frontend.vercel.app` | Exact URL of the deployed frontend (comma-separated if multiple) |
   | `MAX_BIDDERS` | `30` | Maximum allowed bidders per report |
   | `MAX_DOCUMENTS`| `500` | Maximum allowed documents per report |

3. **Verify Health Endpoint**:
   Once deployed, navigate to:
   `https://<your-backend-slug>.onrender.com/api/health`
   It should return:
   ```json
   { "success": true, "status": "ok" }
   ```

---

## 4. Frontend Deployment (e.g. Vercel / Netlify)

### Recommended Platform: **Vercel** or **Netlify**

The frontend is located in `bidder-delivery/frontend`. Configuration files (`vercel.json` and `netlify.toml`) have been added to handle routing and security headers.

### Deploying to Vercel:
1. Import repository on Vercel.
2. Set **Root Directory** to: `bidder-delivery/frontend`.
3. Set **Framework Preset**: `Other`.
4. Leave build command empty. Output directory is root (`.`).
5. Open `env-config.js` or configure runtime API URL:
   Edit `env-config.js` to point to your live backend:
   ```javascript
   window.__ENV__ = {
       API_BASE_URL: 'https://<your-backend-slug>.onrender.com/api'
   };
   ```
   *Tip: You can also change the API URL on the fly in the browser console using `localStorage.setItem('API_BASE_URL', 'https://your-backend.onrender.com/api')`.*

### Deploying to Netlify:
1. Add new site from Git.
2. Set **Base directory**: `bidder-delivery/frontend`.
3. Set **Publish directory**: `.`.
4. Deploy site.

---

## 5. Security & Verification Checklist

- [x] **CORS Configuration**: Restrict `CORS_ORIGIN` to the deployed frontend domain.
- [x] **Secrets Protection**: `.gitignore` configured to ignore all `.env` files across root, backend, and frontend.
- [x] **No Hardcoded URLs**: Frontend dynamically reads API URL from `window.__ENV__.API_BASE_URL` -> `localStorage` -> window origin.
- [x] **PDF Generation**: Streams directly in memory using `pdfkit` and sends standard HTTP headers (`Content-Type: application/pdf`), ensuring compatibility with cloud environments.
- [x] **Role Access**: Admin routes (`/api/users`) are protected with `authenticate` and `authorize('ADMIN')`.
- [x] **Data Integrity**: All requirements and document-requirement links support optionality and multiple bidders without constraint violations.
