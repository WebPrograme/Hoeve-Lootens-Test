import type { Request, Response } from 'express';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../../errors.js';
import {
	ArticleType,
	type HomeArticle,
	type AddHomeArticleRequest,
	type UpdateHomeArticleRequest,
	type ArticleID,
	type Sponsor,
	type SponsorID,
	type AddSponsorRequest,
} from '../../types/website.type.js';
import websiteService from '../../services/website.service.js';
import { splitArticleContent } from '../../helpers/website.helper.js';
import { generateUniqueID } from '../../helpers/general.helper.js';
import logger from '../../helpers/logger.helper.js';

// Get all home articles
export const getHomeArticles = async (req: Request, res: Response) => {
	const articles: HomeArticle[] = await websiteService.getArticles(ArticleType.HOME);

	if (!articles) {
		throw new NotFoundError('No home articles found');
	}

	res.status(200).json(articles);
};

// Add a new home article
export const addHomeArticle = async (req: Request, res: Response) => {
	const articleData: AddHomeArticleRequest = req.body;
	const article: HomeArticle = {
		ID: generateUniqueID(),
		Title: articleData.Title,
		Content: splitArticleContent(articleData.Content),
		Images: articleData.Images,
		Button: articleData.Button
			? {
					Text: articleData.Button.Text,
					Link: articleData.Button.Link,
				}
			: null,
		Order: articleData.Order,
	};

	// Update the order of existing articles
	await websiteService.updateOrder(ArticleType.HOME, article.Order);

	// Add the new article to the database
	await websiteService.addArticle(ArticleType.HOME, article);

	// Log the addition of the new article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Add Home Article',
			Description: `Added a new home article with ID: ${article.ID}`,
			DeepInfo: { article },
		},
		req,
	);

	res.status(201).json({ message: 'Home article added successfully', article });
};

// Update home article
export const updateHomeArticle = async (req: Request, res: Response) => {
	const articleData: UpdateHomeArticleRequest = req.body;
	const article: HomeArticle = {
		ID: articleData.ID,
		Title: articleData.Title,
		Content: splitArticleContent(articleData.Content),
		Images: articleData.Images,
		Button: articleData.Button
			? {
					Text: articleData.Button.Text,
					Link: articleData.Button.Link,
				}
			: null,
		Order: articleData.Order,
	};

	// Check if the article exists
	const existingArticle: HomeArticle | null = await websiteService.getArticleById(ArticleType.HOME, article.ID);
	if (!existingArticle) {
		throw new NotFoundError('Home article not found');
	}

	// Check if an image has been removed and if so, delete it from storage
	const removedImages = existingArticle.Images.filter((img) => !article.Images.includes(img));
	await Promise.all(removedImages.map((img) => websiteService.removeFileFromStorage(img)));

	// Update the order of existing articles if the order has changed
	if (article.Order !== existingArticle.Order) {
		await websiteService.updateOrder(ArticleType.HOME, article.Order, existingArticle.Order);
	}

	// Update the article in the database
	await websiteService.updateArticle(ArticleType.HOME, article.ID, article);

	// Log the update of the article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Update Home Article',
			Description: `Updated home article with ID: ${article.ID}`,
			DeepInfo: { article },
		},
		req,
	);

	res.status(200).json({ message: 'Home article updated successfully', article });
};

// Remove home article
export const removeHomeArticle = async (req: Request, res: Response) => {
	const articleId: ArticleID = req.params.id as ArticleID;
	const existingArticle: HomeArticle | null = await websiteService.getArticleById(ArticleType.HOME, articleId);
	if (!existingArticle) {
		throw new NotFoundError('Home article not found');
	}

	await websiteService.removeArticle(ArticleType.HOME, articleId);
	await websiteService.resetOrder(ArticleType.HOME);

	// Remove associated images from storage
	await Promise.all(existingArticle.Images.map((img) => websiteService.removeFileFromStorage(img)));

	// Log the removal of the article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Remove Home Article',
			Description: `Removed home article with ID: ${articleId}`,
			DeepInfo: { articleId },
		},
		req,
	);

	res.status(200).json({ message: 'Home article removed successfully' });
};

// Get all sponsors
export const getSponsors = async (req: Request, res: Response) => {
	const sponsors: Sponsor[] = await websiteService.getSponsors();

	if (!sponsors) {
		throw new NotFoundError('No sponsors found');
	}

	res.status(200).json(sponsors);
};

// Add a new sponsor
export const addSponsor = async (req: Request, res: Response) => {
	const sponsorData: AddSponsorRequest = req.body;

	const sponsor: Sponsor = {
		ID: generateUniqueID(),
		...sponsorData,
	};

	// Add the new sponsor to the database
	await websiteService.addSponsor(sponsor);

	// Log the addition of the new sponsor
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Add Sponsor',
			Description: `Added new sponsor with ID: ${sponsor.ID}`,
			DeepInfo: { sponsor },
		},
		req,
	);

	res.status(201).json({ message: 'Sponsor added successfully', sponsor: sponsor });
};

// Update sponsor
export const updateSponsor = async (req: Request, res: Response) => {
	const sponsorData: Sponsor = req.body;

	// Check if the sponsor exists
	const existingSponsor: Sponsor | null = await websiteService.getSponsors().then((sponsors) => sponsors.find((s) => s.ID === sponsorData.ID) || null);

	if (!existingSponsor) {
		throw new NotFoundError('Sponsor not found');
	}

	// Update the sponsor in the database
	await websiteService.updateSponsor(sponsorData.ID, sponsorData);

	// Remove the old logo from storage if it has changed
	if (existingSponsor.Logo !== sponsorData.Logo) {
		await websiteService.removeFileFromStorage(existingSponsor.Logo);
	}

	// Log the update of the sponsor
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Update Sponsor',
			Description: `Updated sponsor with ID: ${sponsorData.ID}`,
			DeepInfo: { sponsorData },
		},
		req,
	);

	res.status(200).json({ message: 'Sponsor updated successfully', sponsor: sponsorData });
};

// Remove sponsor
export const removeSponsor = async (req: Request, res: Response) => {
	const sponsorId: SponsorID = req.params.id as SponsorID;

	// Check if the sponsor exists
	const existingSponsor: Sponsor | null = await websiteService.getSponsors().then((sponsors) => sponsors.find((s) => s.ID === sponsorId) || null);

	if (!existingSponsor) {
		throw new NotFoundError('Sponsor not found');
	}

	// Remove the sponsor from the database
	await websiteService.removeSponsor(sponsorId);

	// Remove the sponsor's logo from storage
	await websiteService.removeFileFromStorage(existingSponsor.Logo);

	// Log the removal of the sponsor
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Remove Sponsor',
			Description: `Removed sponsor with ID: ${sponsorId}`,
			DeepInfo: { sponsorId },
		},
		req,
	);

	res.status(200).json({ message: 'Sponsor removed successfully' });
};
