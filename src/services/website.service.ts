import { storage } from '../configs/firebase.js';
import repo from '../repositories/website.repository.js';
import { ArticleType, type Article, type ArticleID, type Sponsor, type SponsorID } from '../types/website.type.js';

// Update Order
const updateOrder = async (page: ArticleType, order: number, oldOrder?: number) => {
	const articles: Record<string, Article> = await repo.getArticles(page);

	if (!articles) return;

	const promises = Object.keys(articles).map(async (key) => {
		const article = articles[key] as Article;

		if (oldOrder !== undefined) {
			if (article.Order === oldOrder) {
				article.Order = order;
			} else if (article.Order > oldOrder && article.Order <= order) {
				article.Order -= 1;
			} else if (article.Order < oldOrder && article.Order >= order) {
				article.Order += 1;
			}
		} else {
			if (article.Order >= order) {
				article.Order += 1;
			}
		}

		await repo.updateArticleOrder(page, article.ID, article.Order);
	});

	await Promise.all(promises);
};

// Reset Order
const resetOrder = async (page: ArticleType) => {
	const articles: Record<string, Article> = await repo.getArticles(page);

	if (!articles) return;

	// Sort articles by order
	const sortedArticles = Object.values(articles).sort((a: Article, b: Article) => a.Order - b.Order);

	// Loop through the articles and find holes in the order
	const promises = sortedArticles.map(async (article: Article, index) => {
		if (article.Order !== index + 1) {
			await repo.updateArticleOrder(page, article.ID, index + 1);
		}
	});
	await Promise.all(promises);
};

// Remove a file from storage
const removeFileFromStorage = async (url: string) => {
	// Remove the file from Firebase Storage (parameter is the download URL)
	const filePath = (url.split('/o/')[1] as string).split('?')[0] as string; // Extract the file path from the download URL
	const decodedFilePath = decodeURIComponent(filePath); // Decode the file path
	await storage
		.bucket()
		.file(decodedFilePath)
		.delete()
		.catch((error) => {
			console.error(`Error deleting file from storage: ${error}`);
		});
};

// Get all articles
const getArticles = async (type: ArticleType) => {
	const articles = await repo.getArticles(type);
	return articles;
};

// Get article by ID
const getArticleById = async (type: ArticleType, articleId: ArticleID) => {
	const article = await repo.getArticle(type, articleId);
	if (!article) return null;
	return article;
};

// Add a new article
const addArticle = async (type: ArticleType, article: Article) => {
	await repo.addArticle(type, article);
};

// Update an existing article
const updateArticle = async (type: ArticleType, articleId: ArticleID, updatedArticle: Article) => {
	await repo.updateArticle(type, articleId, updatedArticle);
};

// Remove an existing article
const removeArticle = async (type: ArticleType, articleId: ArticleID) => {
	await repo.removeArticle(type, articleId);
};

// Get page title
const getPageTitle = async (page: ArticleType) => {
	const titleRef = await repo.getTitle(page);
	return titleRef ? titleRef.Title : null;
};

// Update page title
const updatePageTitle = async (page: ArticleType, newTitle: string) => {
	await repo.updateTitle(page, newTitle);
};

// Get all sponsors
const getSponsors = async () => {
	const sponsors: Sponsor[] = await repo.getSponsors();
	return sponsors;
};

// Add a new sponsor
const addSponsor = async (sponsor: Sponsor) => {
	await repo.addSponsor(sponsor);
};

// Update an existing sponsor
const updateSponsor = async (sponsorId: SponsorID, updatedSponsor: Sponsor) => {
	await repo.updateSponsor(sponsorId, updatedSponsor);
};

// Remove an existing sponsor
const removeSponsor = async (sponsorId: SponsorID) => {
	await repo.removeSponsor(sponsorId);
};

export default {
	updateOrder,
	resetOrder,
	removeFileFromStorage,
	getArticles,
	getArticleById,
	addArticle,
	updateArticle,
	removeArticle,
	getPageTitle,
	updatePageTitle,
	getSponsors,
	addSponsor,
	updateSponsor,
	removeSponsor,
};
