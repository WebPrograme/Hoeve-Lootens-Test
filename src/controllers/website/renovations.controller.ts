import type { Request, Response } from 'express';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../../errors.js';
import { type RenovationsArticle, type AddRenovationsArticleRequest, ArticleType, type UpdateRenovationsArticleRequest, type ArticleID } from '../../types/website.type.js';
import websiteService from '../../services/website.service.js';
import { splitArticleContent } from '../../helpers/website.helper.js';
import { generateUniqueID } from '../../helpers/general.helper.js';
import logger from '../../helpers/logger.helper.js';

// Get all renovations articles
export const getRenovationsArticles = async (req: Request, res: Response) => {
	const articles: RenovationsArticle[] = await websiteService.getArticles(ArticleType.RENOVATIONS);

	if (!articles) {
		throw new NotFoundError('No renovations articles found');
	}

	res.json(articles);
};

// Add a new renovations article
export const addRenovationsArticle = async (req: Request, res: Response) => {
	const articleData: AddRenovationsArticleRequest = req.body;
	const article: RenovationsArticle = {
		ID: generateUniqueID(),
		Title: articleData.Title,
		Content: splitArticleContent(articleData.Content),
		Image: articleData.Image,
		Order: articleData.Order,
	};

	// Update the order of existing articles
	await websiteService.updateOrder(ArticleType.RENOVATIONS, article.Order);

	// Add the new article to the database
	await websiteService.addArticle(ArticleType.RENOVATIONS, article);

	// Log the addition of the new article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Add Renovations Article',
			Description: `Added a new renovations article with ID: ${article.ID}`,
			DeepInfo: { article },
		},
		req,
	);

	res.status(201).json({ message: 'Renovations article added successfully', article });
};

// Update renovations article
export const updateRenovationsArticle = async (req: Request, res: Response) => {
	const articleData: UpdateRenovationsArticleRequest = req.body;
	const article: RenovationsArticle = {
		ID: articleData.ID,
		Title: articleData.Title,
		Content: splitArticleContent(articleData.Content),
		Image: articleData.Image,
		Order: articleData.Order,
	};

	// Existing article check
	const existingArticle: RenovationsArticle | null = await websiteService.getArticleById(ArticleType.RENOVATIONS, article.ID);
	if (!existingArticle) {
		throw new NotFoundError('Renovations article not found');
	}

	// Update the order of existing articles
	if (articleData.OldOrder !== article.Order) {
		await websiteService.updateOrder(ArticleType.RENOVATIONS, article.Order, articleData.OldOrder);
	}

	// Remove the old image from storage if it has changed
	if (existingArticle && existingArticle.Image !== article.Image) {
		await websiteService.removeFileFromStorage(existingArticle.Image);
	}

	// Update the article in the database
	await websiteService.updateArticle(ArticleType.RENOVATIONS, article.ID, article);

	// Log the update of the article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Update Renovations Article',
			Description: `Updated renovations article with ID: ${article.ID}`,
			DeepInfo: { article },
		},
		req,
	);

	res.status(200).json({ message: 'Renovations article updated successfully', article });
};

// Remove renovations article
export const removeRenovationsArticle = async (req: Request, res: Response) => {
	const id: ArticleID = req.params.id as ArticleID;
	const existingArticle: RenovationsArticle | null = await websiteService.getArticleById(ArticleType.RENOVATIONS, id);
	if (!existingArticle) {
		throw new NotFoundError('Renovations article not found');
	}

	// Remove the article from the database
	await websiteService.removeArticle(ArticleType.RENOVATIONS, id);
	await websiteService.removeFileFromStorage(existingArticle.Image);

	// Log the removal of the article
	logger.addLog(
		{
			Category: 'Website',
			Action: 'Remove Renovations Article',
			Description: `Removed renovations article with ID: ${id}`,
			DeepInfo: { id },
		},
		req,
	);

	res.status(200).json({ message: 'Renovations article removed successfully' });
};
