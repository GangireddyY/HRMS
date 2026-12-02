-- Optional greeting image on celebration wishes (uploaded PNG/JPG/WebP, or the person's profile photo).
ALTER TABLE "celebration_wishes"
  ADD COLUMN "image_source" VARCHAR(12) NOT NULL DEFAULT 'NONE',
  ADD COLUMN "image_url" VARCHAR(200);

ALTER TABLE "celebration_wishes"
  ADD CONSTRAINT "celebration_wishes_image_source_check"
  CHECK ("image_source" IN ('NONE', 'PROFILE', 'UPLOAD'));

CREATE TABLE "celebration_wish_images" (
    "wish_id" UUID NOT NULL,
    "content_type" VARCHAR(50) NOT NULL,
    "data" BYTEA NOT NULL,
    "byte_size" INTEGER NOT NULL,
    "checksum" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "celebration_wish_images_pkey" PRIMARY KEY ("wish_id"),
    CONSTRAINT "celebration_wish_images_content_type_check" CHECK ("content_type" IN ('image/webp')),
    CONSTRAINT "celebration_wish_images_byte_size_check" CHECK ("byte_size" > 0 AND "byte_size" <= 1048576)
);

ALTER TABLE "celebration_wish_images"
  ADD CONSTRAINT "celebration_wish_images_wish_id_fkey"
  FOREIGN KEY ("wish_id") REFERENCES "celebration_wishes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
