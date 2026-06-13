const Document = require("../models/Document");
const slugify = require("../utils/slugify");
const logger = require("../utils/logger");

// ── Word / content generators ──────────────────────────────

const ADJECTIVES = [
  "Advanced", "Complete", "Modern", "Essential", "Practical",
  "Comprehensive", "Ultimate", "Definitive", "Simplified", "Deep",
  "Beginner", "Expert", "Hands-On", "Interactive", "Illustrated",
  "Quick", "Professional", "Effective", "Scalable", "Robust",
];

const NOUNS = [
  "Guide", "Tutorial", "Reference", "Handbook", "Overview",
  "Walkthrough", "Blueprint", "Playbook", "Masterclass", "Primer",
  "Workshop", "Cheatsheet", "Cookbook", "Compendium", "Manifesto",
];

const TOPICS = [
  "MongoDB", "Express", "Node.js", "Docker", "Kubernetes",
  "GraphQL", "React", "TypeScript", "Redis", "PostgreSQL",
  "Microservices", "REST APIs", "WebSockets", "CI/CD", "Terraform",
  "Linux", "Git", "Nginx", "Security", "Performance",
  "Caching", "Testing", "Observability", "Serverless", "gRPC",
];

const TAGS_POOL = [
  "mongodb", "express", "nodejs", "docker", "kubernetes",
  "graphql", "react", "typescript", "redis", "postgresql",
  "microservices", "rest", "websockets", "cicd", "terraform",
  "linux", "git", "nginx", "security", "performance",
  "caching", "testing", "observability", "serverless", "grpc",
  "backend", "frontend", "devops", "database", "guide",
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickN(arr, min, max) {
  const n = min + Math.floor(Math.random() * (max - min + 1));
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, n);
}

function randomTitle() {
  return `${pick(ADJECTIVES)} ${pick(TOPICS)} ${pick(NOUNS)}`;
}

function randomContent() {
  const paragraphs = 2 + Math.floor(Math.random() * 5);
  const lines = [];
  for (let p = 0; p < paragraphs; p++) {
    const sentenceCount = 3 + Math.floor(Math.random() * 5);
    const sentences = [];
    for (let s = 0; s < sentenceCount; s++) {
      sentences.push(
        `${pick(ADJECTIVES)} ${pick(TOPICS).toLowerCase()} concepts are crucial for ${pick(NOUNS).toLowerCase()} development.`
      );
    }
    lines.push(sentences.join(" "));
  }
  return lines.join("\n\n");
}

// ── Seeder ─────────────────────────────────────────────────

const TOTAL_DOCS = 10_000;
const LEGACY_RATIO = 0.1; // 10 %
const BATCH_SIZE = 1000;

/**
 * Seed the `documents` collection if it is empty.
 * - Generates 10 000 wiki-style documents.
 * - 10 % use the old string-based author schema for migration testing.
 * - Inserts in batches of 1 000 for performance.
 */
async function seedIfEmpty() {
  const count = await Document.estimatedDocumentCount();
  if (count > 0) {
    logger.info(`Seeder skipped – collection already has ${count} documents`);
    return;
  }

  logger.info(`Seeding ${TOTAL_DOCS} documents …`);

  const legacyCount = Math.floor(TOTAL_DOCS * LEGACY_RATIO);
  const docs = [];

  for (let i = 0; i < TOTAL_DOCS; i++) {
    const title = `${randomTitle()} ${i + 1}`;
    const slug = slugify(title);
    const content = randomContent();
    const tags = pickN(TAGS_POOL, 1, 5);
    const wordCount = content.split(/\s+/).length;
    const isLegacy = i < legacyCount; // first 10 % are legacy

    const now = new Date(
      Date.now() - Math.floor(Math.random() * 90 * 24 * 60 * 60 * 1000) // random date in last 90 days
    );

    // Build revision history (1-5 fake revisions)
    const revCount = 1 + Math.floor(Math.random() * 5);
    const revisions = [];
    for (let r = 1; r <= revCount; r++) {
      revisions.push({
        version: r,
        updatedAt: new Date(now.getTime() + r * 3600000),
        authorId: isLegacy ? null : `user${(i % 50) + 1}`,
        contentDiff: r === 1 ? "Initial version" : `+${Math.floor(Math.random() * 20)} lines, -${Math.floor(Math.random() * 10)} lines`,
      });
    }

    const doc = {
      slug,
      title,
      content,
      version: revCount,
      tags,
      metadata: {
        author: isLegacy
          ? `Legacy Author ${(i % 20) + 1}` // ← old string schema
          : {
              id: `user${(i % 50) + 1}`,
              name: `Author ${(i % 50) + 1}`,
              email: `author${(i % 50) + 1}@example.com`,
            },
        createdAt: now,
        updatedAt: revisions[revisions.length - 1].updatedAt,
        wordCount,
      },
      revision_history: revisions,
    };

    docs.push(doc);
  }

  // Batch insert
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    const batch = docs.slice(i, i + BATCH_SIZE);
    await Document.insertMany(batch, { ordered: false });
    logger.info(`  Inserted ${Math.min(i + BATCH_SIZE, TOTAL_DOCS)} / ${TOTAL_DOCS}`);
  }

  logger.info("Seeding complete ✓");
}

module.exports = { seedIfEmpty };
