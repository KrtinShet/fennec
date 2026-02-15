CREATE TABLE "environment_variable" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"key" text NOT NULL,
	"encrypted_value" text NOT NULL,
	"is_secret" boolean DEFAULT true NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cost_event" ADD COLUMN "model" text;--> statement-breakpoint
ALTER TABLE "cost_event" ADD COLUMN "input_tokens" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "cost_event" ADD COLUMN "output_tokens" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "environment_variable" ADD CONSTRAINT "environment_variable_repository_id_repository_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repository"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "env_var_repository_id_idx" ON "environment_variable" USING btree ("repository_id");--> statement-breakpoint
CREATE INDEX "env_var_repository_key_idx" ON "environment_variable" USING btree ("repository_id","key");--> statement-breakpoint
ALTER TABLE "cost_event" ADD CONSTRAINT "cost_event_thread_id_thread_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."thread"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cost_event_thread_id_idx" ON "cost_event" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "cost_event_workspace_created_idx" ON "cost_event" USING btree ("workspace_id","created_at");