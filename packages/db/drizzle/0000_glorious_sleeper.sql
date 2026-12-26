CREATE TABLE `appointments` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`branch_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`date` varchar(24) NOT NULL,
	`queue_number` int NOT NULL,
	`status` varchar(24) NOT NULL,
	`payload_json` json NOT NULL,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `appointments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64),
	`actor_id` varchar(64) NOT NULL,
	`actor_name` varchar(190) NOT NULL,
	`actor_role` varchar(64) NOT NULL,
	`action` varchar(120) NOT NULL,
	`entity_type` varchar(64) NOT NULL,
	`entity_id` varchar(64),
	`details` text NOT NULL,
	`ip_address` varchar(64),
	`is_ghost_impersonation` boolean DEFAULT false,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `branches` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`name_ar` varchar(190) NOT NULL,
	`name_en` varchar(190) NOT NULL,
	`address` text NOT NULL,
	`phone` varchar(40) NOT NULL,
	`working_hours` varchar(190) NOT NULL,
	`is_main` boolean NOT NULL DEFAULT false,
	CONSTRAINT `branches_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `care_episodes` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`title` varchar(190) NOT NULL,
	`category` varchar(80) NOT NULL,
	`status` varchar(24) NOT NULL,
	`target_goal` text NOT NULL,
	`started_at` varchar(40) NOT NULL,
	`next_followup_date` varchar(24),
	`risk_level` varchar(24) NOT NULL,
	`summary_notes` text,
	CONSTRAINT `care_episodes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clinic_memberships` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`branch_id` varchar(64) NOT NULL,
	`role` varchar(40) NOT NULL,
	`title_ar` varchar(190) NOT NULL,
	`commission_percent` double NOT NULL DEFAULT 0,
	`is_active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `clinic_memberships_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `clinics` (
	`id` varchar(64) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`name_ar` varchar(190) NOT NULL,
	`name_en` varchar(190) NOT NULL,
	`specialty` varchar(64) NOT NULL,
	`country_code` varchar(12) NOT NULL,
	`currency` varchar(12) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`plan_id` varchar(64) NOT NULL,
	`subscription_status` varchar(32) NOT NULL,
	`trial_ends_at` varchar(40) NOT NULL,
	`subscription_ends_at` varchar(40) NOT NULL,
	`grace_ends_at` varchar(40) NOT NULL,
	`booking_mode` varchar(24) NOT NULL,
	`consultation_fee` double NOT NULL,
	`followup_fee` double NOT NULL,
	`free_followup_days` int NOT NULL,
	`ai_used_this_month` int NOT NULL DEFAULT 0,
	`config_json` json NOT NULL,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `clinics_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `encounters` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`branch_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`episode_id` varchar(64),
	`doctor_id` varchar(64) NOT NULL,
	`diagnosis` text NOT NULL,
	`payload_json` json NOT NULL,
	`next_followup_date` varchar(24),
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `encounters_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `followup_alerts` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`type` varchar(40) NOT NULL,
	`severity` varchar(24) NOT NULL,
	`is_resolved` boolean NOT NULL DEFAULT false,
	`payload_json` json NOT NULL,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `followup_alerts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `global_settings` (
	`id` varchar(64) NOT NULL,
	`flags_json` json NOT NULL,
	`updated_at` varchar(40) NOT NULL,
	CONSTRAINT `global_settings_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`branch_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`total_amount` double NOT NULL,
	`paid_amount` double NOT NULL,
	`payload_json` json NOT NULL,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `invoices_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `kv_snapshots` (
	`snapshot_key` varchar(120) NOT NULL,
	`payload_json` json NOT NULL,
	`updated_at` varchar(40) NOT NULL,
	CONSTRAINT `kv_snapshots_snapshot_key` PRIMARY KEY(`snapshot_key`)
);
--> statement-breakpoint
CREATE TABLE `lab_results` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`title` varchar(190) NOT NULL,
	`category` varchar(32) NOT NULL,
	`reviewed_by_doctor` boolean NOT NULL DEFAULT false,
	`payload_json` json NOT NULL,
	`recorded_at` varchar(40) NOT NULL,
	CONSTRAINT `lab_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`file_number` varchar(40) NOT NULL,
	`full_name` varchar(190) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`family_head_phone` varchar(40),
	`gender` varchar(16) NOT NULL,
	`birth_date` varchar(24) NOT NULL,
	`portal_pin_code` varchar(24) NOT NULL,
	`medical_json` json NOT NULL,
	`outstanding_balance` double NOT NULL DEFAULT 0,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `patients_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `plans` (
	`id` varchar(64) NOT NULL,
	`code` varchar(40) NOT NULL,
	`name_ar` varchar(190) NOT NULL,
	`name_en` varchar(190) NOT NULL,
	`price_monthly_egp` double NOT NULL,
	`price_monthly_usd` double NOT NULL,
	`max_branches` int NOT NULL,
	`max_doctors` int NOT NULL,
	`max_staff` int NOT NULL,
	`monthly_ai_quota` int NOT NULL,
	`telemedicine_enabled` boolean NOT NULL DEFAULT true,
	`whatsapp_api_enabled` boolean NOT NULL DEFAULT true,
	`custom_print_enabled` boolean NOT NULL DEFAULT true,
	CONSTRAINT `plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `platform_security_events` (
	`id` varchar(64) NOT NULL,
	`severity` varchar(24) NOT NULL,
	`event_type` varchar(80) NOT NULL,
	`actor` varchar(190) NOT NULL,
	`ip_address` varchar(64) NOT NULL,
	`details` text NOT NULL,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `platform_security_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `prescriptions` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`encounter_id` varchar(64) NOT NULL,
	`qr_token` varchar(80) NOT NULL,
	`payload_json` json NOT NULL,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `prescriptions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `subscription_payments` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`clinic_name` varchar(190) NOT NULL,
	`plan_id` varchar(64) NOT NULL,
	`amount` double NOT NULL,
	`currency` varchar(12) NOT NULL,
	`method` varchar(40) NOT NULL,
	`reference_number` varchar(120) NOT NULL,
	`receipt_url` text,
	`promo_code` varchar(64),
	`status` varchar(24) NOT NULL,
	`submitted_at` varchar(40) NOT NULL,
	`reviewed_at` varchar(40),
	CONSTRAINT `subscription_payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ultra_admin_vault` (
	`id` varchar(64) NOT NULL,
	`username` varchar(120) NOT NULL,
	`email` varchar(190) NOT NULL,
	`display_name` varchar(190) NOT NULL,
	`password_hash` text NOT NULL,
	`totp_secret_encrypted` text NOT NULL,
	`totp_enabled` boolean NOT NULL DEFAULT true,
	`recovery_code_hashes` json NOT NULL,
	`trusted_devices` json NOT NULL,
	`passkeys` json NOT NULL,
	`allowed_ips` json NOT NULL,
	`immutable_lock` boolean NOT NULL DEFAULT true,
	`bootstrapped_at` varchar(40) NOT NULL,
	`last_login_at` varchar(40),
	`failed_attempts` int NOT NULL DEFAULT 0,
	`locked_until` varchar(40),
	CONSTRAINT `ultra_admin_vault_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(64) NOT NULL,
	`email` varchar(190) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`name_ar` varchar(190) NOT NULL,
	`name_en` varchar(190) NOT NULL,
	`password_hash` text NOT NULL,
	`platform_role` varchar(24) NOT NULL DEFAULT 'USER',
	`sub_admin_permissions` json,
	`is_active` boolean NOT NULL DEFAULT true,
	`created_at` varchar(40) NOT NULL,
	CONSTRAINT `users_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `vitals_logs` (
	`id` varchar(64) NOT NULL,
	`clinic_id` varchar(64) NOT NULL,
	`patient_id` varchar(64) NOT NULL,
	`source` varchar(32) NOT NULL,
	`is_red_flag` boolean NOT NULL DEFAULT false,
	`payload_json` json NOT NULL,
	`recorded_at` varchar(40) NOT NULL,
	CONSTRAINT `vitals_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_appt_clinic_date` ON `appointments` (`clinic_id`,`date`);--> statement-breakpoint
CREATE INDEX `idx_audit_clinic` ON `audit_logs` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_audit_created` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_branch_clinic` ON `branches` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_episode_clinic_pat` ON `care_episodes` (`clinic_id`,`patient_id`);--> statement-breakpoint
CREATE INDEX `idx_member_clinic` ON `clinic_memberships` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_member_user` ON `clinic_memberships` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_clinic_slug` ON `clinics` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_enc_clinic_pat` ON `encounters` (`clinic_id`,`patient_id`);--> statement-breakpoint
CREATE INDEX `idx_alert_clinic` ON `followup_alerts` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_inv_clinic` ON `invoices` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_labs_clinic_pat` ON `lab_results` (`clinic_id`,`patient_id`);--> statement-breakpoint
CREATE INDEX `idx_patient_clinic` ON `patients` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_patient_phone` ON `patients` (`phone`);--> statement-breakpoint
CREATE INDEX `idx_sec_created` ON `platform_security_events` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_rx_clinic` ON `prescriptions` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_rx_qr` ON `prescriptions` (`qr_token`);--> statement-breakpoint
CREATE INDEX `idx_subpay_clinic` ON `subscription_payments` (`clinic_id`);--> statement-breakpoint
CREATE INDEX `idx_user_email` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `idx_vitals_clinic_pat` ON `vitals_logs` (`clinic_id`,`patient_id`);