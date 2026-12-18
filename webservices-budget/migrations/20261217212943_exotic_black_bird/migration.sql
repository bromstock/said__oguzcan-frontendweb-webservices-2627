CREATE TABLE `build_categories` (
	`build_id` int NOT NULL,
	`category_id` int NOT NULL,
	CONSTRAINT PRIMARY KEY(`build_id`,`category_id`),
	CONSTRAINT `build_categories_build_id_builds_build_id_fk` FOREIGN KEY (`build_id`) REFERENCES `builds`(`build_id`) ON DELETE CASCADE,
	CONSTRAINT `build_categories_category_id_categories_category_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`category_id`)
);
--> statement-breakpoint
INSERT INTO `build_categories` (`build_id`, `category_id`)
SELECT `build_id`, `category_id` FROM `builds`;
--> statement-breakpoint
ALTER TABLE `builds` DROP FOREIGN KEY `builds_category_id_categories_category_id_fk`;--> statement-breakpoint
DROP INDEX `builds_category_id_categories_category_id_fk` ON `builds`--> statement-breakpoint
ALTER TABLE `builds` DROP COLUMN `category_id`;