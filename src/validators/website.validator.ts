import { z } from 'zod';

export const addHomeArticleSchema = z.object({
	Title: z.string().min(1).max(100),
	Content: z.string().min(1).max(1000),
	Images: z.array(z.string()),
	Button: z
		.object({
			Text: z.string().min(1).max(100),
			Link: z.string().url(),
		})
		.nullable()
		.optional(),
	Order: z.number().int().nonnegative(),
});

export const updateHomeArticleSchema = z.object({
	ID: z.string().min(1).max(100),
	Title: z.string().min(1).max(100),
	Content: z.string().min(1).max(1000),
	Images: z.array(z.string()),
	Button: z
		.object({
			Text: z.string().min(1).max(100),
			Link: z.string().url(),
		})
		.nullable()
		.optional(),
	Order: z.number().int().nonnegative(),
	OldOrder: z.number().int().nonnegative(),
});

export const addSponsorSchema = z.object({
	Name: z.string().min(1).max(100),
	Logo: z.string().min(1).max(100),
	Link: z.string().url(),
	Tier: z.enum(['Gold', 'Silver', 'Bronze']),
});

export const updateSponsorSchema = z.object({
	ID: z.string().min(1).max(100),
	Name: z.string().min(1).max(100),
	Logo: z.string().min(1).max(100),
	Link: z.string().url(),
	Tier: z.enum(['Gold', 'Silver', 'Bronze']),
});

export const sponsorIdSchema = z.object({
	id: z.string().min(1).max(100),
});

export const addRenovationsArticleSchema = z.object({
	Title: z.string().min(1).max(100),
	Content: z.string().min(1).max(1000),
	Image: z.string().optional(),
	Order: z.number().int().nonnegative(),
});

export const updateRenovationsArticleSchema = z.object({
	ID: z.string().min(1).max(100),
	Title: z.string().min(1).max(100),
	Content: z.string().min(1).max(1000),
	Image: z.string().optional(),
	Order: z.number().int().nonnegative(),
	OldOrder: z.number().int().nonnegative(),
});

export const addShopArticleSchema = z.object({
	Title: z.string().min(1).max(100),
	Content: z.string().min(1).max(1000),
	Image: z.string().min(1).max(100),
	Order: z.number().int().nonnegative(),
});

export const updateShopArticleSchema = z.object({
	ID: z.string().min(1).max(100),
	Title: z.string().min(1).max(100),
	Content: z.string().min(1).max(1000),
	Image: z.string().min(1).max(100),
	Order: z.number().int().nonnegative(),
	OldOrder: z.number().int().nonnegative(),
});

export const shopTitleSchema = z.object({
	Title: z.string().min(1).max(100),
});

export const articleIdSchema = z.object({
	id: z.string().min(1).max(100),
});

export default {
	addHomeArticleSchema,
	updateHomeArticleSchema,
	addSponsorSchema,
	updateSponsorSchema,
	sponsorIdSchema,
	addRenovationsArticleSchema,
	updateRenovationsArticleSchema,
	addShopArticleSchema,
	updateShopArticleSchema,
	shopTitleSchema,
	articleIdSchema,
};
