ALTER TABLE "celebration_wishes" DROP CONSTRAINT IF EXISTS "celebration_wishes_image_size_check";
ALTER TABLE "celebration_wishes" DROP CONSTRAINT IF EXISTS "celebration_wishes_image_align_check";
ALTER TABLE "celebration_wishes" DROP CONSTRAINT IF EXISTS "celebration_wishes_image_fit_check";
ALTER TABLE "celebration_wishes" DROP COLUMN IF EXISTS "image_size";
ALTER TABLE "celebration_wishes" DROP COLUMN IF EXISTS "image_align";
ALTER TABLE "celebration_wishes" DROP COLUMN IF EXISTS "image_fit";