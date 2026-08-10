CREATE TABLE `organizations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(255) NOT NULL,
	`type` enum('NGO','Eco-Startup','Research & Academia','Government Body','Student Activity') NOT NULL,
	`foundingYear` int,
	`latitude` float,
	`longitude` float,
	`governorate` varchar(100),
	`status` enum('Pending','Approved','Rejected') NOT NULL DEFAULT 'Pending',
	`lastRenewed` timestamp NOT NULL DEFAULT (now()),
	`expiryDate` timestamp,
	`renewalTaskUid` varchar(65),
	`submitterName` varchar(255),
	`submitterEmail` varchar(320),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `organizations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `privateData` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`challenges` text,
	`needsSupport` text,
	`ongoingProjects` text,
	`internalNotes` text,
	`adminReviewNotes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `privateData_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `publicProfiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`organizationId` int NOT NULL,
	`description` text,
	`latestAchievements` text,
	`website` varchar(500),
	`contactEmail` varchar(320),
	`contactPhone` varchar(50),
	`socialLinks` json,
	`logoUrl` text,
	`tags` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `publicProfiles_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `privateData` ADD CONSTRAINT `privateData_organizationId_organizations_id_fk` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `publicProfiles` ADD CONSTRAINT `publicProfiles_organizationId_organizations_id_fk` FOREIGN KEY (`organizationId`) REFERENCES `organizations`(`id`) ON DELETE no action ON UPDATE no action;