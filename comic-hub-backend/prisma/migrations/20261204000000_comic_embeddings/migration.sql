CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE "ComicEmbedding" (
  "comicId" integer PRIMARY KEY REFERENCES "Comic"(id) ON DELETE CASCADE,
  fingerprint text NOT NULL,
  embedding vector(512) NOT NULL
);

-- Both the indexer and the search use the current public catalog snapshot.
CREATE VIEW "ComicSearchDocument" AS
SELECT id, document, md5(document) AS fingerprint
FROM (
  SELECT c.id, left(concat_ws(E'\n', c.name, (
    SELECT string_agg(k.name, ', ' ORDER BY k.id)
    FROM "ComicCategory" cc JOIN "Category" k ON k.id = cc."categoryId"
    WHERE cc."comicId" = c.id
  ), c.description), 3500) AS document
  FROM "Comic" c WHERE c."isPublic" AND c."deletedAt" IS NULL
) catalog;
