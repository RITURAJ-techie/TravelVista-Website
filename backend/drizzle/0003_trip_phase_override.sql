CREATE TYPE "public"."trip_phase_override" AS ENUM('upcoming', 'completed');--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "trip_phase_override" "trip_phase_override";