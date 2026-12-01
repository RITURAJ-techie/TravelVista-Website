ALTER TABLE "tour_packages" ADD COLUMN "instagram_url" text;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "departure_point" varchar(100);--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "source_note" varchar(200);--> statement-breakpoint
ALTER TABLE "tour_packages" ADD CONSTRAINT "tour_packages_instagram_url_valid" CHECK ("tour_packages"."instagram_url" IS NULL OR "tour_packages"."instagram_url" ~ '^https://(www\.)?instagram\.com/(p|reel)/[A-Za-z0-9_-]+/?');