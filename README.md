# DocSync – Collaborative Document Store Backend

A production-ready collaborative wiki/document backend built with **Node.js**, **Express**, **MongoDB 7**, and **Docker**.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                      Docker Compose                          │
│                                                              │
│  ┌─────────────────────┐      ┌────────────────────────┐    │
│  │    DocSync API       │      │     MongoDB 7           │    │
│  │    (Node.js)         │─────▶│     (mongo:7)           │    │
│  │                      │      │                         │    │
│  │  ┌───────────────┐   │      │  ┌──────────────────┐  │    │
│  │  │ Express Router │   │      │  │ documents (coll) │  │    │
│  │  └──────┬────────┘   │      │  │  • slug (unique)  │  │    │
│  │         │             │      │  │  • text index     │  │    │
│  │  ┌──────▼────────┐   │      │  └──────────────────┘  │    │
│  │  │  Controllers   │   │      │                         │    │
│  │  │  • document    │   │      │  Volume: mongo_data     │    │
│  │  │  • search      │   │      └────────────────────────┘    │
│  │  │  • analytics   │   │                                    │
│  │  └──────┬────────┘   │                                    │
│  │         │             │                                    │
│  │  ┌──────▼────────┐   │                                    │
│  │  │   Services     │   │                                    │
│  │  │  • seed        │   │                                    │
│  │  │  • migration   │   │                                    │
│  │  │  • diff        │   │                                    │
│  │  └───────────────┘   │                                    │
│  └─────────────────────┘                                     │
└──────────────────────────────────────────────────────────────┘
```

### Request Flow

```
Client → Express Middleware → Route → Validator → Controller → Mongoose → MongoDB
                                                       ↕
                                              Services (diff, migration)
```

---

## Quick Start

### Prerequisites

- Docker & Docker Compose installed

### 1. Clone and run

```bash
git clone <repo-url> DocSync
cd DocSync
docker-compose up --build
```

That's it. The API will:
1. Wait for MongoDB to become healthy (healthcheck)
2. Connect to the database
3. Seed 10,000 documents if the collection is empty
4. Start listening on **port 5000**

### 2. Verify

```bash
curl http://localhost:5000/health
# → {"status":"ok"}
```

### Local development (without Docker)

```bash
cp .env.example .env
# Edit .env to point MONGO_URI to your local MongoDB
npm install
npm run dev
```

---

## API Reference

### Documents

#### Create Document

```http
POST /api/documents
Content-Type: application/json

{
  "title": "MongoDB Guide",
  "content": "# Learning MongoDB\n\nMongoDB is a document database...",
  "tags": ["mongodb", "guide"],
  "authorName": "John Doe",
  "authorEmail": "john@example.com"
}
```

**Response** `201 Created`:

```json
{
  "slug": "mongodb-guide",
  "version": 1
}
```

#### Get Document

```http
GET /api/documents/mongodb-guide
```

**Response** `200 OK`: Full document object. Legacy author fields are transparently migrated in the response.

**Response** `404 Not Found`: `{"error": "Document not found"}`

#### Update Document (OCC)

```http
PUT /api/documents/mongodb-guide
Content-Type: application/json

{
  "title": "Updated MongoDB Guide",
  "content": "Updated content here...",
  "version": 1
}
```

**Success** `200 OK`: Returns the updated document with `version` incremented.

**Conflict** `409 Conflict`: Returns the latest document so the client can merge.

```json
{
  "error": "Version conflict – document was modified by another user",
  "latestDocument": { ... }
}
```

#### Delete Document

```http
DELETE /api/documents/mongodb-guide
```

**Response** `204 No Content`

---

### Search

#### Full-text search

```http
GET /api/search?q=mongodb
```

Returns documents sorted by relevance score (textScore) descending.

#### Search with tag filter

```http
GET /api/search?q=mongodb&tags=guide,backend
```

Matches documents containing the search query **AND** all specified tags (`$all`).

---

### Analytics

#### Most Edited Documents

```http
GET /api/analytics/most-edited
```

Returns top 10 documents by revision count:

```json
[
  { "slug": "advanced-docker-guide-42", "title": "...", "editCount": 5 },
  ...
]
```

#### Tag Co-occurrence

```http
GET /api/analytics/tag-cooccurrence
```

Returns the most common tag pairs across all documents:

```json
[
  { "tags": ["mongodb", "backend"], "count": 842 },
  { "tags": ["docker", "devops"], "count": 731 },
  ...
]
```

---

## Optimistic Concurrency Control (OCC)

DocSync uses **Optimistic Concurrency Control** to handle concurrent edits without database-level locks.

### How it works

1. Client reads a document and receives its current `version` (e.g., `5`).
2. Client sends an update with `"version": 5` in the request body.
3. The server performs an **atomic** `findOneAndUpdate()` with `{ slug, version: 5 }` as the filter.
4. **If the version matches**: The update succeeds, `version` is atomically incremented to `6`, and a revision entry is pushed.
5. **If the version doesn't match**: Another user already updated the document (version is now `6+`). The query matches nothing → server returns `409 Conflict` with the latest document so the client can review and retry.

### Why OCC?

- **No locks** → better throughput for read-heavy workloads
- **Atomic MongoDB operations** → no race conditions
- **Automatic conflict detection** → no data loss from concurrent edits

### Revision History

Each successful update appends a revision entry. Only the **last 20 revisions** are kept (using `$push` with `$slice: -20`) to bound storage growth.

---

## Full-Text Search

DocSync creates a compound **text index** on `title` and `content`:

```javascript
documentSchema.index({ title: "text", content: "text" });
```

### How it works

- The `$text` operator performs a full-text search against the index
- Results include a `score` field (`$meta: "textScore"`) indicating relevance
- Results are sorted by score descending (most relevant first)
- Optional `tags` parameter uses `$all` to require ALL specified tags

---

## Schema Migration

### The Problem

Early documents stored the author as a plain string:
```json
{ "metadata": { "author": "John Doe" } }
```

The new schema uses a structured object:
```json
{ "metadata": { "author": { "id": "user123", "name": "John Doe", "email": "john@example.com" } } }
```

### Lazy Migration (Read-time)

When a document with a legacy string author is read via the API, the response **transparently** transforms it into the new object format. The database is **not modified** during reads.

### Background Migration Script

To permanently migrate all legacy documents in the database:

```bash
# Inside the container
docker-compose exec api node scripts/migrate_author_schema.js

# Or locally
node scripts/migrate_author_schema.js
```

The script:
- Finds all documents where `metadata.author` is a string (`$type: "string"`)
- Processes in batches of 1,000 using `bulkWrite()` for efficiency
- Logs progress as it runs
- Is **idempotent** – safe to run multiple times

---

## Seeder

On startup, if the `documents` collection is empty, the seeder automatically generates **10,000** wiki-style documents with:

- Random titles (combinations of adjectives, topics, and nouns)
- Random markdown-like content
- Random tags from a pool of 30 tech topics
- 1–5 revision history entries per document
- **10% of documents** use the legacy string author format for migration testing

---

## Docker Commands

```bash
# Build and start
docker-compose up --build

# Start in background
docker-compose up -d --build

# View logs
docker-compose logs -f api

# Stop
docker-compose down

# Stop and remove volumes (reset data)
docker-compose down -v

# Run migration script
docker-compose exec api node scripts/migrate_author_schema.js

# Access MongoDB shell
docker-compose exec mongo mongosh docsync
```

---

## Environment Variables

| Variable        | Default                      | Description           |
|----------------|------------------------------|-----------------------|
| `PORT`         | `5000`                       | API server port       |
| `MONGO_URI`    | `mongodb://mongo:27017`      | MongoDB connection URI|
| `DATABASE_NAME`| `docsync`                    | Database name         |

---

## Project Structure

```
DocSync/
├── docker-compose.yml       # Docker orchestration
├── Dockerfile               # Multi-stage production build
├── .env.example             # Environment template
├── package.json
├── src/
│   ├── app.js               # Express app setup
│   ├── server.js            # Entry point (connect, seed, listen)
│   ├── config/
│   │   └── db.js            # MongoDB connection
│   ├── models/
│   │   └── Document.js      # Mongoose schema + indexes
│   ├── controllers/
│   │   ├── documentController.js   # CRUD + OCC
│   │   ├── searchController.js     # Full-text search
│   │   └── analyticsController.js  # Aggregation pipelines
│   ├── routes/
│   │   ├── documentRoutes.js
│   │   ├── searchRoutes.js
│   │   └── analyticsRoutes.js
│   ├── services/
│   │   ├── seedService.js          # 10k document seeder
│   │   ├── migrationService.js     # Lazy author migration
│   │   └── diffService.js          # Content diff utility
│   ├── middleware/
│   │   ├── errorHandler.js         # Centralized error handler
│   │   └── validateRequest.js      # express-validator middleware
│   └── utils/
│       ├── slugify.js              # URL slug generator
│       └── logger.js               # Winston logger
├── scripts/
│   └── migrate_author_schema.js    # Batch migration script
└── README.md
```

---

## License

MIT
