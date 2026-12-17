import type { Request, Response } from 'express';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../../errors.js';
import { type ShopArticle, type AddShopArticleRequest, ArticleType, type UpdateShopArticleRequest, type ArticleID } from '../../types/website.type.js';
import websiteService from '../../services/website.service.js';
import { splitArticleContent, getShopImageURL } from '../../helpers/website.helper.js';
import { generateUniqueID } from '../../helpers/general.helper.js';
import logger from '../../helpers/logger.helper.js';

// Get all shop articles
export const getShopArticles = async (req: Request, res: Response) => {
	const articles: ShopArticle[] = await websiteService.getArticles(ArticleType.SHOP);

	if (!articles) {
		throw new NotFoundError('No shop articles found');
	}

	res.status(200).json(articles);
};

// Add a new shop article
export const addShopArticle = async (req: Request, res: Response) => {
	const articleData: AddShopArticleRequest = req.body;
	const article: ShopArticle = {
		ID: generateUniqueID(),
		Title: articleData.Title,
		Content: splitArticleContent(articleData.Content),
		Image: {
			Day: articleData.Image,
			URL: getShopImageURL(articleData.Image),
		},
		Order: articleData.Order,
	};

	// Update the order of existing articles
	await websiteService.updateOrder(ArticleType.SHOP, article.Order);

	// Add the new article to the database
	await websiteService.addArticle(ArticleType.SHOP, article);

	// Log the addition of the new article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Add Shop Article',
			Description: `Added a new shop article with ID: ${article.ID}`,
			DeepInfo: { article },
		},
		req,
	);

	res.status(201).json({ message: 'Shop article added successfully', article });
};

// Update shop article
export const updateShopArticle = async (req: Request, res: Response) => {
	const articleData: UpdateShopArticleRequest = req.body;
	const article: ShopArticle = {
		ID: articleData.ID,
		Title: articleData.Title,
		Content: splitArticleContent(articleData.Content),
		Image: {
			Day: articleData.Image,
			URL: getShopImageURL(articleData.Image),
		},
		Order: articleData.Order,
	};

	// Existing article check
	const existingArticle: ShopArticle | null = await websiteService.getArticleById(ArticleType.SHOP, article.ID);
	if (!existingArticle) {
		throw new NotFoundError('Shop article not found');
	}

	// Update the order of existing articles
	if (articleData.OldOrder !== article.Order) {
		await websiteService.updateOrder(ArticleType.SHOP, article.Order, articleData.OldOrder);
	}

	// Update the article in the database
	await websiteService.updateArticle(ArticleType.SHOP, article.ID, article);

	// Log the update of the article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Update Shop Article',
			Description: `Updated shop article with ID: ${article.ID}`,
			DeepInfo: { article },
		},
		req,
	);

	res.status(200).json({ message: 'Shop article updated successfully', article });
};

// Remove shop article
export const removeShopArticle = async (req: Request, res: Response) => {
	const id: ArticleID = req.params.id as ArticleID;

	// Check if the article exists
	const existingArticle: ShopArticle | null = await websiteService.getArticleById(ArticleType.SHOP, id);

	if (!existingArticle) {
		throw new NotFoundError('Shop article not found');
	}

	// Remove the article from the database
	await websiteService.removeArticle(ArticleType.SHOP, id);

	// Log the removal of the article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Remove Shop Article',
			Description: `Removed shop article with ID: ${id}`,
			DeepInfo: { id },
		},
		req,
	);

	res.status(200).json({ message: 'Shop article removed successfully' });
};

// Get shop title
export const getShopTitle = async (req: Request, res: Response) => {
	const title = await websiteService.getPageTitle(ArticleType.SHOP);
	res.status(200).json({ title });
};

// Update shop title
export const updateShopTitle = async (req: Request, res: Response) => {
	const title: string = req.body.Title;
	await websiteService.updatePageTitle(ArticleType.SHOP, title);

	// Log the update of the shop title
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Update Shop Title',
			Description: `Updated shop title to: ${title}`,
			DeepInfo: { title },
		},
		req,
	);

	res.status(200).json({ message: 'Shop title updated successfully' });
};
