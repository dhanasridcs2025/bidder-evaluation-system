# Dynamic Bidder-Wise Comparative Technical Evaluation — Backend

Backend for the Dynamic Bidder-Wise Comparative Technical Evaluation and PDF Generation System.

**Technology:** Node.js 20+, Express.js, MySQL 8+, Prisma ORM, JWT authentication, bcrypt password hashing, and PDFKit PDF generation.

## 1. Requirements

- Node.js 20 or newer
- MySQL 8.0 or newer (MySQL Server + MySQL Workbench is a convenient setup)
- npm

## 2. Create the MySQL database

Start MySQL Server. Open MySQL Workbench and run:

```sql
CREATE DATABASE bidder_evaluation
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

You can also create the database from the MySQL command line:

```bash
mysql -u root -p
```

Then run the `CREATE DATABASE` statement above.

## 3. Install and configure the backend

Open a terminal inside this project folder:

```bash
npm install
```

Create your environment file:

**Windows CMD:**
```cmd
copy .env.example .env
```

**PowerShell:**
```powershell
Copy-Item .env.example .env
```

**macOS/Linux:**
```bash
cp .env.example .env
```

Open `.env` and update the MySQL username and password:

```env
NODE_ENV=development
PORT=5000
DATABASE_URL="mysql://root:YOUR_MYSQL_PASSWORD@localhost:3306/bidder_evaluation"
JWT_SECRET="replace-with-a-long-random-secret-at-least-32-characters"
JWT_EXPIRES_IN=8h
CORS_ORIGIN=http://localhost:5500
PDF_OUTPUT_DIR=generated-pdfs
MAX_BIDDERS=30
MAX_DOCUMENTS=500
```

Replace `YOUR_MYSQL_PASSWORD` with the password you created for your MySQL `root` account. If your password contains special URL characters (for example `@`, `#`, `/`, or `:`), URL-encode those characters in `DATABASE_URL`.

If you use a different MySQL username, host, or port, update those values too. Do not share your `.env` file or commit it to GitHub.

## 4. Create the tables and seed the admin account

Run these commands in order from the backend project folder:

```bash
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

Prisma connects to the MySQL database from `DATABASE_URL`, creates the tables, and records the migration. The seed command creates the first administrator account.

## 5. Start the backend

```bash
npm run dev
```

When it starts successfully:

- API base: `http://localhost:5000/api`
- API documentation: `http://localhost:5000/api/docs`
- Health check: `http://localhost:5000/api/health`

Seed administrator defaults:

- Email: `admin@example.com`
- Password: `ChangeMe!12345`

Change the default password and configure `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `.env` before seeding in a real environment. Do not deploy default credentials.

## 6. Authentication

Login:

```http
POST /api/auth/login
Content-Type: application/json

{"email":"admin@example.com","password":"ChangeMe!12345"}
```

Use the returned token on protected requests:

```http
Authorization: Bearer <token>
```

`POST /api/auth/logout` is stateless: the client discards its JWT. For immediate token revocation, add a token denylist or rotate signing keys. Tokens expire according to `JWT_EXPIRES_IN`.

## 7. Create a report

The create/update report endpoint accepts a complete report document and saves the report graph in a single database transaction. Evaluations are separate database records with independently stored `status` and `remarks`.

```http
POST /api/reports
Authorization: Bearer <token>
Content-Type: application/json
```

Example request:

```json
{
  "title": "Preliminary Technical Evaluation",
  "purpose": "Technical compliance review",
  "evaluationDate": "2026-11-19T00:00:00.000Z",
  "tenderBidNumber": "GEM/2026/B/8083094",
  "estimatedValue": "Rs. 27,81,366/-",
  "bidders": [
    {"id":"b1","name":"Bidder A","sortOrder":0},
    {"id":"b2","name":"Bidder B","sortOrder":1}
  ],
  "documents": [
    {
      "id":"d1",
      "name":"EMD",
      "sortOrder":0,
      "subDocuments":[{"id":"s1","name":"NEFT/EPBG","sortOrder":0}]
    },
    {
      "id":"d2",
      "name":"Acceptance Letter",
      "sortOrder":1,
      "subDocuments":[{"id":"s2","name":"Annexure-I","sortOrder":0}]
    }
  ],
  "evaluations": [
    {"bidderId":"b1","documentId":"d1","subDocumentId":"s1","status":"SUBMITTED","remarks":"Submitted with UDIN (25240099BMHXXU8652)"},
    {"bidderId":"b2","documentId":"d1","subDocumentId":"s1","status":"NOT_SUBMITTED","remarks":null},
    {"bidderId":"b1","documentId":"d2","subDocumentId":"s2","status":null,"remarks":null}
  ]
}
```

The IDs in the example are temporary frontend keys. The backend creates database UUIDs and resolves evaluation references using those keys. On update, send the same shape with matching bidder/document/sub-document IDs in that request. The update endpoint replaces child collections atomically.

Allowed statuses: `SUBMITTED`, `NOT_SUBMITTED`, `PARTIALLY_SUBMITTED`, `IMPROPERLY_SUBMITTED`, `NOT_PROPERLY_SUBMITTED`, and `CUSTOM`. For `CUSTOM`, include `customStatus`.

## 8. API endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/login` | Public | Login |
| POST | `/api/auth/logout` | Authenticated | Client logout |
| GET | `/api/auth/profile` | Authenticated | Current profile |
| POST | `/api/users` | Admin | Create user |
| GET | `/api/users` | Admin | List users |
| PUT | `/api/users/:id` | Admin | Update user/password/role/status |
| DELETE | `/api/users/:id` | Admin | Disable user |
| POST | `/api/reports` | User/Admin | Create report |
| GET | `/api/reports` | User/Admin | List/search/filter reports |
| GET | `/api/reports/:id` | Owner/Admin | Retrieve complete report |
| PUT | `/api/reports/:id` | Owner/Admin | Update report transactionally |
| DELETE | `/api/reports/:id` | Owner/Admin | Delete report |
| GET | `/api/reports/:id/pdf` | Owner/Admin | PDF inline; `?download=1` downloads |
| GET | `/api/reports/:id/pdf/preview` | Owner/Admin | PDF preview |
| POST | `/api/reports/:reportId/bidders` | Owner/Admin | Add bidder |
| PUT/DELETE | `/api/bidders/:id` | Owner/Admin | Edit/delete bidder |
| POST | `/api/reports/:reportId/documents` | Owner/Admin | Add document |
| PUT/DELETE | `/api/documents/:id` | Owner/Admin | Edit/delete document |
| POST | `/api/documents/:documentId/sub-documents` | Owner/Admin | Add requirement |
| PUT/DELETE | `/api/sub-documents/:id` | Owner/Admin | Edit/delete requirement |
| POST | `/api/evaluations` | Owner/Admin | Create evaluation status/remarks |
| GET | `/api/reports/:reportId/evaluations` | Owner/Admin | List evaluation cells |
| PUT/DELETE | `/api/evaluations/:id` | Owner/Admin | Edit/delete evaluation cell |
| GET | `/api/config/header` | Authenticated | Read default header |
| PUT | `/api/config/header` | Admin | Update default header |
| GET | `/api/config/disclaimer` | Authenticated | Read default disclaimer |
| PUT | `/api/config/disclaimer` | Admin | Update default disclaimer |

List query parameters: `search`, `page`, `limit`, `from`, and `to`.

## 9. Frontend integration

The uploaded HTML currently keeps login state, users, and saved reports in browser JavaScript. Those temporary arrays are not persistent or secure. Connect the page to this backend by making its login form call `POST /api/auth/login`, loading saved reports from `GET /api/reports`, saving/opening/updating reports through the report endpoints, and sending the JWT in the `Authorization` header for protected requests.

The frontend's bidder/document/requirement rows and evaluation status/remarks should be sent using the report JSON structure shown above. Header and disclaimer configuration use `/api/config/header` and `/api/config/disclaimer`. PDF preview uses `/api/reports/:id/pdf/preview`; download uses `/api/reports/:id/pdf?download=1`.

The API creates a real PDF on the server. The current HTML's print implementation is browser-based; it should be replaced with calls to the PDF endpoints when the frontend is connected.

## 10. PDF behavior

- Landscape PDF output.
- A3 for up to four bidders; custom landscape pages for larger bidder counts.
- Organization header and table headings repeat on evaluation-table pages.
- Status and remarks appear together in the bidder cell; no separate Remarks column is generated.
- Text wraps inside bordered cells and rows move to the next page when required.
- Page numbers use `current/total`.
- A final declaration page uses the configured disclaimer and signature details.

The HTML upload did not contain the three reference images mentioned in the project description. Exact pixel-level matching to those images requires the images and a visual comparison pass.

## 11. Data and security notes

- IDs are UUID strings stored in MySQL `CHAR(36)` columns.
- `EvaluationDetail.status` and `EvaluationDetail.remarks` are independently nullable.
- `SubDocument` represents a requirement under a document.
- Header and disclaimer snapshots preserve the configuration used when a report was saved.
- Deleting a report cascades to its bidders, documents, requirements, and evaluations.
- Non-admin users can access only reports they created; admins can access all reports.
- User deletion disables the account to preserve report ownership and audit history.
- Prisma handles parameterized database queries; do not build SQL queries by concatenating user input.

## 12. Production checklist

- Use HTTPS and a secure reverse proxy.
- Use a dedicated least-privilege MySQL database user rather than `root`.
- Set strong secrets and production database credentials.
- Configure a strict CORS origin.
- Change seed credentials and disable public admin seeding.
- Add password reset/email verification if required.
- Back up MySQL and test database restoration.
- Run integration tests against a disposable MySQL database before deployment.
