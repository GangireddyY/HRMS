DROP TABLE IF EXISTS "celebration_wish_images";
ALTER TABLE "celebration_wishes" DROP CONSTRAINT IF EXISTS "celebration_wishes_image_source_check";
ALTER TABLE "celebration_wishes" DROP COLUMN IF EXISTS "image_url";
ALTER TABLE "celebration_wishes" DROP COLUMN IF EXISTS "image_source";