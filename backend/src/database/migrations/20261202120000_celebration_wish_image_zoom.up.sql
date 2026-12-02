-- Zoom level for celebration wish greeting images (100 = normal, up to 250).
ALTER TABLE "celebration_wishes"
  ADD COLUMN "image_zoom" SMALLINT NOT NULL DEFAULT 100;

ALTER TABLE "celebration_wishes"
  ADD CONSTRAINT "celebration_wishes_image_zoom_check"
  CHECK ("image_zoom" >= 100 AND "image_zoom" <= 250);
