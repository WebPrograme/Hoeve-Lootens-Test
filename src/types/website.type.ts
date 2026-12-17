export enum ArticleType {
	HOME = 'Home',
	RENOVATIONS = 'Renovations',
	SHOP = 'Shop',
}

export type Article = HomeArticle | RenovationsArticle | ShopArticle;

export type ArticleID = `${string}-${string}`;

export type SponsorID = `${string}-${string}`;

export interface HomeArticle {
	ID: ArticleID;
	Title: string;
	Content: Record<string, string>;
	Images: string[];
	Button?: {
		Text: string;
		Link: string;
	} | null;
	Order: number;
}

export interface AddHomeArticleRequest {
	Title: string;
	Content: string;
	Images: string[];
	Button?: {
		Text: string;
		Link: string;
	} | null;
	Order: number;
}

export interface UpdateHomeArticleRequest extends AddHomeArticleRequest {
	OldOrder: number;
	ID: ArticleID;
}

export type SponsorTier = 'Gold' | 'Silver' | 'Bronze';

export interface Sponsor {
	ID: SponsorID;
	Name: string;
	Logo: string;
	Link: string;
	Tier: SponsorTier;
}

export interface AddSponsorRequest {
	Name: string;
	Logo: string;
	Link: string;
	Tier: SponsorTier;
}

export interface RenovationsArticle {
	ID: ArticleID;
	Title: string;
	Content: Record<string, string>;
	Image: string;
	Order: number;
}

export interface AddRenovationsArticleRequest {
	Title: string;
	Content: string;
	Image: string;
	Order: number;
}

export interface UpdateRenovationsArticleRequest extends AddRenovationsArticleRequest {
	OldOrder: number;
	ID: ArticleID;
}

export interface ShopArticle {
	ID: ArticleID;
	Title: string;
	Content: Record<string, string>;
	Image: {
		Day: ShopImageType;
		URL: string;
	};
	Order: number;
}

export enum ShopImageType {
	VRIJDAG = 'Vrijdag',
	ZATERDAG = 'Zaterdag',
	ZONDAG = 'Zondag',
}

export interface AddShopArticleRequest {
	Title: string;
	Content: string;
	Image: ShopImageType;
	Order: number;
}

export interface UpdateShopArticleRequest extends AddShopArticleRequest {
	OldOrder: number;
	ID: ArticleID;
}

export interface ShopTitle {
	Title: string;
}
