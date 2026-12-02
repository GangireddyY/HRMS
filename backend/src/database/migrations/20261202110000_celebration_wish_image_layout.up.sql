-- Fit / align / size controls for celebration wish greeting images.
ALTER TABLE "celebration_wishes"
  ADD COLUMN "image_fit" VARCHAR(12) NOT NULL DEFAULT 'COVER',
  ADD COLUMN "image_align" VARCHAR(12) NOT NULL DEFAULT 'CENTER',
  ADD COLUMN "image_size" VARCHAR(4) NOT NULL DEFAULT 'MD';

ALTER TABLE "celebration_wishes"
  ADD CONSTRAINT "celebration_wishes_image_fit_check" CHECK ("image_fit" IN ('COVER', 'CONTAIN')),
  ADD CONSTRAINT "celebration_wishes_image_align_check" CHECK ("image_align" IN ('CENTER', 'TOP', 'BOTTOM', 'LEFT', 'RIGHT')),
  ADD CONSTRAINT "celebration_wishes_image_size_check" CHECK ("image_size" IN ('SM', 'MD', 'LG'));
