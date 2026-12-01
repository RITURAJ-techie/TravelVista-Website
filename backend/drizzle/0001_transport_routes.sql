-- TravelVista 0001: replace hotels with bus and train travel.
--   * flights  -> transport_routes (mode = flight | bus | train); existing flights are kept
--   * offerings.flight_id -> offerings.route_id, checked by a composite FK (route_id, type) -> (id, mode)
--   * hotels and hotel stays are removed (with their bookings and payments)

-- 1. Remove hotel stays and the rows that depend on them
DELETE FROM "payments" WHERE "booking_id" IN (SELECT b."id" FROM "bookings" b JOIN "offerings" o ON o."id" = b."offering_id" WHERE o."type" = 'hotel');--> statement-breakpoint
DELETE FROM "reviews" WHERE "booking_id" IN (SELECT b."id" FROM "bookings" b JOIN "offerings" o ON o."id" = b."offering_id" WHERE o."type" = 'hotel');--> statement-breakpoint
DELETE FROM "bookings" WHERE "offering_id" IN (SELECT "id" FROM "offerings" WHERE "type" = 'hotel');--> statement-breakpoint
DELETE FROM "offerings" WHERE "type" = 'hotel';--> statement-breakpoint
ALTER TABLE "offerings" DROP CONSTRAINT "offerings_exactly_one_parent";--> statement-breakpoint
ALTER TABLE "offerings" DROP CONSTRAINT "offerings_hotel_id_hotels_id_fk";--> statement-breakpoint
DROP INDEX "offerings_hotel_stay_unique";--> statement-breakpoint
ALTER TABLE "offerings" DROP COLUMN "hotel_id";--> statement-breakpoint
DROP TABLE "hotels";--> statement-breakpoint

-- 2. New set of offering types: flight, bus, train, tour
ALTER TYPE "public"."offering_type" RENAME TO "offering_type_old";--> statement-breakpoint
CREATE TYPE "public"."offering_type" AS ENUM('flight', 'bus', 'train', 'tour');--> statement-breakpoint
ALTER TABLE "offerings" ALTER COLUMN "type" SET DATA TYPE "public"."offering_type" USING "type"::text::"public"."offering_type";--> statement-breakpoint
DROP TYPE "public"."offering_type_old";--> statement-breakpoint

-- 3. flights -> transport_routes
ALTER TABLE "flights" RENAME TO "transport_routes";--> statement-breakpoint
ALTER SEQUENCE "flights_id_seq" RENAME TO "transport_routes_id_seq";--> statement-breakpoint
ALTER TABLE "transport_routes" RENAME CONSTRAINT "flights_pkey" TO "transport_routes_pkey";--> statement-breakpoint
ALTER TABLE "transport_routes" RENAME CONSTRAINT "flights_duration_positive" TO "transport_routes_duration_positive";--> statement-breakpoint
ALTER TABLE "transport_routes" RENAME CONSTRAINT "flights_destination_id_destinations_id_fk" TO "transport_routes_destination_id_destinations_id_fk";--> statement-breakpoint
ALTER TABLE "transport_routes" RENAME COLUMN "airline" TO "operator";--> statement-breakpoint
ALTER TABLE "transport_routes" RENAME COLUMN "flight_number" TO "service_number";--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "mode" "public"."offering_type" DEFAULT 'flight' NOT NULL;--> statement-breakpoint
ALTER TABLE "transport_routes" ALTER COLUMN "mode" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "service_name" varchar(100);--> statement-breakpoint
ALTER TABLE "transport_routes" ADD COLUMN "service_class" varchar(60) DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE "transport_routes" SET "service_class" = 'Economy';--> statement-breakpoint
DROP INDEX "flights_number_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "transport_routes_mode_number_unique" ON "transport_routes" USING btree ("mode","service_number");--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_id_mode_unique" UNIQUE("id","mode");--> statement-breakpoint
ALTER TABLE "transport_routes" ADD CONSTRAINT "transport_routes_mode_is_transport" CHECK ("transport_routes"."mode" IN ('flight', 'bus', 'train'));--> statement-breakpoint

-- 4. offerings.flight_id -> route_id, and the type must match the route's mode
ALTER TABLE "offerings" DROP CONSTRAINT "offerings_flight_id_flights_id_fk";--> statement-breakpoint
ALTER TABLE "offerings" RENAME COLUMN "flight_id" TO "route_id";--> statement-breakpoint
ALTER INDEX "offerings_flight_departure_unique" RENAME TO "offerings_route_departure_unique";--> statement-breakpoint
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_route_matches_type_fk" FOREIGN KEY ("route_id","type") REFERENCES "public"."transport_routes"("id","mode") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_exactly_one_parent" CHECK (("offerings"."type" IN ('flight', 'bus', 'train') AND "offerings"."route_id" IS NOT NULL AND "offerings"."tour_package_id" IS NULL)
       OR ("offerings"."type" = 'tour' AND "offerings"."tour_package_id" IS NOT NULL AND "offerings"."route_id" IS NULL));
