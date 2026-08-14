CREATE TYPE "public"."conversation_state" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TYPE "public"."message_author" AS ENUM('shopper', 'staff');--> statement-breakpoint
CREATE TABLE "conversation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"customer_id" uuid,
	"cart_token" text,
	"state" "conversation_state" DEFAULT 'open' NOT NULL,
	"locale" text NOT NULL,
	"last_message_at" timestamp with time zone,
	"shopper_read_at" timestamp with time zone,
	"staff_read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conversation_message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"author" "message_author" NOT NULL,
	"author_name" text,
	"body" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "conversation" ADD CONSTRAINT "conversation_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "conversation_message" ADD CONSTRAINT "conversation_message_conversation_id_conversation_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "public"."conversation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversation_inbox_idx" ON "conversation" USING btree ("state","last_message_at");--> statement-breakpoint
CREATE INDEX "conversation_customer_idx" ON "conversation" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "conversation_token_idx" ON "conversation" USING btree ("cart_token");--> statement-breakpoint
CREATE INDEX "conversation_message_thread_idx" ON "conversation_message" USING btree ("conversation_id","sent_at");