CREATE TABLE "fare_classes" (
	"id" serial PRIMARY KEY NOT NULL,
	"offering_id" integer NOT NULL,
	"code" varchar(20) NOT NULL,
	"label" varchar(60) NOT NULL,
	"price_paise" integer NOT NULL,
	"capacity" integer NOT NULL,
	"booked_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fare_classes_code_known" CHECK (code IN ('UR', 'SL', 'CC', '3A', '2A', 'EC', '1A', 'ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST', 'SEATER', 'AC_SEATER', 'SLEEPER', 'AC_SLEEPER', 'STANDARD')),
	CONSTRAINT "fare_classes_price_positive" CHECK ("fare_classes"."price_paise" > 0),
	CONSTRAINT "fare_classes_capacity_non_negative" CHECK ("fare_classes"."capacity" >= 0),
	CONSTRAINT "fare_classes_booked_within_capacity" CHECK ("fare_classes"."booked_count" >= 0 AND "fare_classes"."booked_count" <= "fare_classes"."capacity")
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "fare_class_id" integer;--> statement-breakpoint
-- Backfill: every existing offering gets ONE class that carries its current price, capacity and bookings
INSERT INTO "fare_classes" ("offering_id", "code", "label", "price_paise", "capacity", "booked_count")
SELECT x.id, x.code,
  CASE x.code
    WHEN 'UR' THEN 'Unreserved (General)' WHEN 'SL' THEN 'Sleeper' WHEN 'CC' THEN 'AC Chair Car' WHEN '3A' THEN 'AC 3 Tier'
    WHEN '2A' THEN 'AC 2 Tier' WHEN 'EC' THEN 'Executive Chair Car' WHEN '1A' THEN 'AC First Class'
    WHEN 'ECONOMY' THEN 'Economy' WHEN 'SEATER' THEN 'Non-AC Seater' WHEN 'AC_SEATER' THEN 'AC Seater (Chair Car)'
    WHEN 'SLEEPER' THEN 'Non-AC Sleeper' WHEN 'AC_SLEEPER' THEN 'AC Sleeper' ELSE 'Standard package' END,
  x.price_paise, x.capacity, x.booked_count
FROM (
  SELECT o."id", o."price_paise", o."capacity", o."booked_count",
    CASE
      WHEN o."type" = 'tour' THEN 'STANDARD'
      WHEN o."type" = 'flight' THEN 'ECONOMY'
      WHEN o."type" = 'train' THEN CASE
        WHEN r."service_class" LIKE '%(1A)%' THEN '1A' WHEN r."service_class" LIKE '%(2A)%' THEN '2A'
        WHEN r."service_class" LIKE '%(3A)%' THEN '3A' WHEN r."service_class" LIKE '%(EC)%' THEN 'EC'
        WHEN r."service_class" LIKE '%(CC)%' THEN 'CC' WHEN r."service_class" LIKE '%(SL)%' THEN 'SL' ELSE 'UR' END
      ELSE CASE
        WHEN r."service_class" ~* 'non[- ]?ac' AND r."service_class" ~* 'sleeper' THEN 'SLEEPER'
        WHEN r."service_class" ~* 'non[- ]?ac' THEN 'SEATER'
        WHEN r."service_class" ~* 'sleeper' AND r."service_class" !~* 'semi' THEN 'AC_SLEEPER'
        ELSE 'AC_SEATER' END
    END AS code
  FROM "offerings" o LEFT JOIN "transport_routes" r ON r."id" = o."route_id"
) x;--> statement-breakpoint
UPDATE "bookings" b SET "fare_class_id" = fc."id" FROM "fare_classes" fc WHERE fc."offering_id" = b."offering_id";--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "fare_class_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "fare_classes" ADD CONSTRAINT "fare_classes_offering_id_offerings_id_fk" FOREIGN KEY ("offering_id") REFERENCES "public"."offerings"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "fare_classes_offering_code_unique" ON "fare_classes" USING btree ("offering_id","code");--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_fare_class_id_fare_classes_id_fk" FOREIGN KEY ("fare_class_id") REFERENCES "public"."fare_classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bookings_fare_class_idx" ON "bookings" USING btree ("fare_class_id");