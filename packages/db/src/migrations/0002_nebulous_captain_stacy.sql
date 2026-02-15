CREATE TYPE "public"."agent_type" AS ENUM('claude', 'gemini', 'codex', 'amp', 'opencode');--> statement-breakpoint
CREATE TYPE "public"."github_check_run_status" AS ENUM('queued', 'in_progress', 'completed');--> statement-breakpoint
CREATE TYPE "public"."github_pr_state" AS ENUM('open', 'closed', 'merged');--> statement-breakpoint
CREATE TYPE "public"."credential_status" AS ENUM('valid', 'invalid', 'untested');--> statement-breakpoint
CREATE TYPE "public"."credential_type" AS ENUM('api_key', 'oauth', 'platform');--> statement-breakpoint
CREATE TYPE "public"."automation_action_type" AS ENUM('create_thread', 'run_task', 'send_notification');--> statement-breakpoint
CREATE TYPE "public"."automation_trigger_type" AS ENUM('cron', 'pr_event', 'github_mention', 'manual');--> statement-breakpoint
CREATE TYPE "public"."credit_type" AS ENUM('signup_bonus', 'purchase', 'auto_reload', 'deduction', 'refund');--> statement-breakpoint
CREATE TYPE "public"."subscription_status" AS ENUM('active', 'past_due', 'cancelled', 'trialing', 'incomplete');--> statement-breakpoint
CREATE TYPE "public"."subscription_tier" AS ENUM('free', 'pro', 'team');--> statement-breakpoint
CREATE TYPE "public"."flow_run_step_status" AS ENUM('pending', 'running', 'completed', 'failed', 'skipped');--> statement-breakpoint
CREATE TABLE "github_check_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid,
	"check_run_id" integer NOT NULL,
	"name" text NOT NULL,
	"status" "github_check_run_status" DEFAULT 'queued' NOT NULL,
	"conclusion" text,
	"head_sha" text NOT NULL,
	"html_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "github_pr" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid,
	"pr_number" integer NOT NULL,
	"title" text NOT NULL,
	"body" text,
	"state" "github_pr_state" DEFAULT 'open' NOT NULL,
	"head_branch" text NOT NULL,
	"base_branch" text NOT NULL,
	"html_url" text NOT NULL,
	"draft" boolean DEFAULT false NOT NULL,
	"installation_id" integer NOT NULL,
	"repo_full_name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "credential" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"type" "credential_type" NOT NULL,
	"encrypted_value" text,
	"status" "credential_status" DEFAULT 'untested' NOT NULL,
	"last_validated_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mcp_server" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"name" text NOT NULL,
	"command" text NOT NULL,
	"args" jsonb DEFAULT '[]'::jsonb,
	"env" jsonb DEFAULT '{}'::jsonb,
	"transport" text DEFAULT 'stdio',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setup_script" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repository_id" uuid NOT NULL,
	"content" text NOT NULL,
	"last_run_at" timestamp,
	"last_exit_code" integer,
	"last_duration_ms" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "setup_script_repository_id_unique" UNIQUE("repository_id")
);
--> statement-breakpoint
CREATE TABLE "user_onboarding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"completed_steps" jsonb DEFAULT '[]'::jsonb,
	"skipped_steps" jsonb DEFAULT '[]'::jsonb,
	"dismissed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_onboarding_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "automation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"trigger_type" "automation_trigger_type" NOT NULL,
	"trigger_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"action_type" "automation_action_type" NOT NULL,
	"action_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"next_run_at" timestamp,
	"last_run_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"tier" "subscription_tier" DEFAULT 'free' NOT NULL,
	"status" "subscription_status" DEFAULT 'active' NOT NULL,
	"stripe_customer_id" text,
	"stripe_subscription_id" text,
	"stripe_price_id" text,
	"current_period_start" timestamp with time zone,
	"current_period_end" timestamp with time zone,
	"cancel_at_period_end" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usage_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"period_start" timestamp with time zone NOT NULL,
	"period_end" timestamp with time zone NOT NULL,
	"total_tokens" integer DEFAULT 0 NOT NULL,
	"total_cost_usd" real DEFAULT 0 NOT NULL,
	"task_count" integer DEFAULT 0 NOT NULL,
	"reported_to_stripe" boolean DEFAULT false,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_credit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"amount" real NOT NULL,
	"type" "credit_type" NOT NULL,
	"description" text,
	"task_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_credit_balance" (
	"user_id" text PRIMARY KEY NOT NULL,
	"balance" real DEFAULT 0 NOT NULL,
	"auto_reload_enabled" boolean DEFAULT false,
	"auto_reload_threshold" real DEFAULT 10,
	"auto_reload_amount" integer DEFAULT 100,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flow_run_step" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"flow_run_id" uuid NOT NULL,
	"node_id" text NOT NULL,
	"node_name" text,
	"node_type" text,
	"status" "flow_run_step_status" DEFAULT 'pending' NOT NULL,
	"input" jsonb,
	"output" jsonb,
	"error" text,
	"started_at" timestamp,
	"completed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "budget_daily_usd" real;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "budget_weekly_usd" real;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "budget_monthly_usd" real;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "budget_hard_stop" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "budget_auto_downgrade" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "agent_type" "agent_type" DEFAULT 'claude';--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "agent_model" text;--> statement-breakpoint
ALTER TABLE "github_check_run" ADD CONSTRAINT "github_check_run_thread_id_thread_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."thread"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "github_pr" ADD CONSTRAINT "github_pr_thread_id_thread_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."thread"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "credential" ADD CONSTRAINT "credential_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_server" ADD CONSTRAINT "mcp_server_repository_id_repository_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repository"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "setup_script" ADD CONSTRAINT "setup_script_repository_id_repository_id_fk" FOREIGN KEY ("repository_id") REFERENCES "public"."repository"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_onboarding" ADD CONSTRAINT "user_onboarding_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automation" ADD CONSTRAINT "automation_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscription" ADD CONSTRAINT "subscription_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_record" ADD CONSTRAINT "usage_record_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usage_record" ADD CONSTRAINT "usage_record_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_credit" ADD CONSTRAINT "user_credit_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_credit" ADD CONSTRAINT "user_credit_task_id_task_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."task"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_credit_balance" ADD CONSTRAINT "user_credit_balance_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flow_run_step" ADD CONSTRAINT "flow_run_step_flow_run_id_flow_run_id_fk" FOREIGN KEY ("flow_run_id") REFERENCES "public"."flow_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "github_check_run_thread_id_idx" ON "github_check_run" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "github_check_run_head_sha_idx" ON "github_check_run" USING btree ("head_sha");--> statement-breakpoint
CREATE INDEX "github_pr_thread_id_idx" ON "github_pr" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "github_pr_pr_number_idx" ON "github_pr" USING btree ("pr_number");--> statement-breakpoint
CREATE INDEX "github_pr_head_branch_idx" ON "github_pr" USING btree ("head_branch");--> statement-breakpoint
CREATE INDEX "github_pr_repo_full_name_idx" ON "github_pr" USING btree ("repo_full_name");--> statement-breakpoint
CREATE INDEX "credential_workspace_id_idx" ON "credential" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "credential_workspace_provider_idx" ON "credential" USING btree ("workspace_id","provider");--> statement-breakpoint
CREATE INDEX "mcp_server_repository_id_idx" ON "mcp_server" USING btree ("repository_id");--> statement-breakpoint
CREATE INDEX "mcp_server_repository_name_idx" ON "mcp_server" USING btree ("repository_id","name");--> statement-breakpoint
CREATE INDEX "automation_workspace_id_idx" ON "automation" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "automation_enabled_next_run_idx" ON "automation" USING btree ("enabled","next_run_at");--> statement-breakpoint
CREATE INDEX "subscription_workspace_id_idx" ON "subscription" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "subscription_user_id_idx" ON "subscription" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "subscription_stripe_customer_id_idx" ON "subscription" USING btree ("stripe_customer_id");--> statement-breakpoint
CREATE INDEX "subscription_stripe_subscription_id_idx" ON "subscription" USING btree ("stripe_subscription_id");--> statement-breakpoint
CREATE INDEX "usage_record_workspace_id_idx" ON "usage_record" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "usage_record_user_id_idx" ON "usage_record" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "usage_record_period_idx" ON "usage_record" USING btree ("period_start","period_end");--> statement-breakpoint
CREATE INDEX "user_credit_user_id_idx" ON "user_credit" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_credit_type_idx" ON "user_credit" USING btree ("type");--> statement-breakpoint
CREATE INDEX "user_credit_user_created_idx" ON "user_credit" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "flow_run_step_flow_run_id_idx" ON "flow_run_step" USING btree ("flow_run_id");--> statement-breakpoint
CREATE INDEX "flow_run_step_status_idx" ON "flow_run_step" USING btree ("status");--> statement-breakpoint
ALTER TABLE "public"."thread" ALTER COLUMN "status" SET DATA TYPE text;--> statement-breakpoint
DROP TYPE "public"."thread_status";--> statement-breakpoint
CREATE TYPE "public"."thread_status" AS ENUM('active', 'working', 'awaiting_input', 'complete', 'archived', 'locked');--> statement-breakpoint
ALTER TABLE "public"."thread" ALTER COLUMN "status" SET DATA TYPE "public"."thread_status" USING "status"::"public"."thread_status";