# Cloudflare Workers API Reference

## Base URL
On Cloudflare Pages deployment, the API is served at the same domain as the static site.

## Endpoints

### Public (No Auth Required)

#### GET /api/organizations
Returns all approved, non-expired organizations with their profiles.

**Response:**
```json
[
  {
    "id": 1,
    "name": "Organization Name",
    "type": "NGO",
    "governorate": "Cairo",
    "latitude": 30.0444,
    "longitude": 31.2357,
    "foundingYear": 2010,
    "logoUrl": "",
    "submitterName": "Name",
    "submitterEmail": "email@example.com",
    "status": "Approved",
    "createdAt": "2024-01-01 00:00:00",
    "updatedAt": "2024-01-01 00:00:00",
    "approvedAt": "2024-01-01 00:00:00",
    "expiresAt": "2025-01-01 00:00:00",
    "profile": {
      "id": 1,
      "description": "...",
      "latestAchievements": "...",
      "website": "https://...",
      "contactEmail": "...",
      "contactPhone": "...",
      "tags": "tag1,tag2",
      "challenges": "...",
      "needs": "...",
      "projects": "...",
      "internalNotes": "..."
    }
  }
]
```

#### GET /api/organizations/stats
Returns statistics about active organizations.

**Response:**
```json
{
  "total": 42,
  "byType": { "NGO": 10, "Eco-Startup": 15, "Research & Academia": 8, "Government Body": 5, "Student Activity": 4 },
  "byGovernorate": { "Cairo": 20, "Giza": 12, "Alexandria": 10 }
}
```

#### POST /api/registration
Submit a new organization registration.

**Request Body:**
```json
{
  "org": {
    "name": "Organization Name",
    "type": "NGO",
    "foundingYear": 2010,
    "latitude": 30.0444,
    "longitude": 31.2357,
    "governorate": "Cairo",
    "submitterName": "Name",
    "submitterEmail": "email@example.com"
  },
  "profile": {
    "description": "...",
    "latestAchievements": "...",
    "website": "https://...",
    "contactEmail": "...",
    "contactPhone": "...",
    "socialLinks": {},
    "logoUrl": "",
    "tags": ["tag1", "tag2"]
  },
  "privateData": {
    "challenges": "...",
    "needsSupport": "...",
    "ongoingProjects": "...",
    "internalNotes": "..."
  }
}
```

**Response:**
```json
{ "success": true, "organizationId": 43 }
```

#### GET /api/renewal/due
Returns organizations that are due for renewal within 30 days.

### Admin (Requires Auth + Admin Role)

#### GET /api/admin/organizations
Returns all organizations (with optional filters).

**Query Params:** `status`, `type`, `keyword`

#### GET /api/admin/pending
Returns all pending organizations awaiting approval.

#### POST /api/admin/approve
Approve a pending organization.

**Request Body:** `{ "id": 1 }`

#### POST /api/admin/reject
Reject a pending organization.

**Request Body:** `{ "id": 1, "reason": "..." }`

#### POST /api/admin/delete
Delete an organization (marks as Rejected).

**Request Body:** `{ "id": 1 }`

#### POST /api/admin/renew
Renew an organization's listing for another year.

**Request Body:** `{ "id": 1 }`

#### GET /api/admin/analytics
Returns analytics data.

**Response:**
```json
{
  "total": 42,
  "byType": { "NGO": 10, ... },
  "byStatus": { "Approved": 35, "Pending": 5, "Rejected": 2 },
  "byMonth": [
    { "month": "2024-01", "NGO": 5, "Eco-Startup": 3, ... },
    ...
  ],
  "governorateCounts": [
    { "governorate": "Cairo", "count": 20 },
    ...
  ]
}
```

### Scheduled (Called by Cron)

#### POST /api/scheduled/renewalReminder
Send renewal reminder email to an organization.

**Request Body:** `{ "organizationId": 1 }`

---

## Environment Variables Required

| Variable | Description |
|---|---|
| `GOOGLE_SHEET_ID` | Google Sheets spreadsheet ID |
| `GOOGLE_SHEETS_API_KEY` | Google Sheets API key (for write operations) |
| `JWT_SECRET` | JWT secret for auth token verification |
| `RESEND_API_KEY` | Resend API key (for emails) |
| `SENDGRID_API_KEY` | SendGrid API key (alternative for emails) |
| `VITE_MAPBOX_TOKEN` | Mapbox public token |
| `VITE_APP_ID` | Manus OAuth App ID |
