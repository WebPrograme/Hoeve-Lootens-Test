import { db } from '../configs/firebase.js';
import { ArticleType, type HomeArticle, type ShopArticle, type RenovationsArticle, type Article, type ArticleID, type Sponsor, type SponsorID } from '../types/website.type.js';

// Update article order
const updateArticleOrder = async (type: ArticleType, articleId: ArticleID, order: number) => {
	await db.ref(`Website/${type}/Articles/${articleId}/Order`).set(order);
};

// Get articles
const getArticles = async (type: ArticleType) => {
	const articles = await db.ref(`Website/${type}/Articles`).get();
	return articles.val() || [];
};

// Get article by ID
const getArticle = async (type: ArticleType, articleId: ArticleID) => {
	const article = await db.ref(`Website/${type}/Articles/${articleId}`).get();
	return article.val() || null;
};

// Add a new article
const addArticle = async (type: ArticleType, article: Article) => {
	await db.ref(`Website/${type}/Articles/${article.ID}`).set(article);
};

// Update an existing article
const updateArticle = async (type: ArticleType, articleId: ArticleID, updatedArticle: Article) => {
	await db.ref(`Website/${type}/Articles/${articleId}`).set(updatedArticle);
};

// Remove an existing article
const removeArticle = async (type: ArticleType, articleId: ArticleID) => {
	await db.ref(`Website/${type}/Articles/${articleId}`).remove();
};

// Get page title
const getTitle = async (type: ArticleType) => {
	const titleRef = await db.ref(`Website/${type}/Title`).get();
	return titleRef.val() || null;
};

// Update page title
const updateTitle = async (type: ArticleType, newTitle: string) => {
	await db.ref(`Website/${type}/Title`).set({ Title: newTitle });
};

// Get all sponsors
const getSponsors = async () => {
	const sponsors = await db.ref(`Website/${ArticleType.HOME}/Sponsors`).get();
	return sponsors.val() || [];
};

// Add a new sponsor
const addSponsor = async (sponsor: Sponsor) => {
	await db.ref(`Website/${ArticleType.HOME}/Sponsors/${sponsor.ID}`).set(sponsor);
};

// Update an existing sponsor
const updateSponsor = async (sponsorId: SponsorID, updatedSponsor: Sponsor) => {
	await db.ref(`Website/${ArticleType.HOME}/Sponsors/${sponsorId}`).set(updatedSponsor);
};

// Remove an existing sponsor
const removeSponsor = async (sponsorId: SponsorID) => {
	await db.ref(`Website/${ArticleType.HOME}/Sponsors/${sponsorId}`).remove();
};

export default {
	updateArticleOrder,
	getArticles,
	getArticle,
	addArticle,
	updateArticle,
	removeArticle,
	getTitle,
	updateTitle,
	getSponsors,
	addSponsor,
	updateSponsor,
	removeSponsor,
};
