import type { ShopImageType } from '../types/website.type.js';

// Helper function to split article content into paragraphs and return an object with paragraph indices as keys and paragraph text as values.
export const splitArticleContent = (content: string) => {
	const paragraphs = content.split('\n').filter((paragraph) => paragraph.trim() !== '');
	const contentObject: Record<string, string> = {};
	paragraphs.forEach((paragraph, index) => {
		contentObject[index] = paragraph;
	});
	return contentObject;
};

// Helper function to get the corresponding image URL for a given shop day (Vrijdag, Zaterdag, Zondag).
export const getShopImageURL = (day: ShopImageType) => {
	const images = {
		Vrijdag:
			'https://firebasestorage.googleapis.com/v0/b/hoeve-lootens-497f9.appspot.com/o/Articles%2Fprogramma_vrijdag.png?alt=media&token=932ca001-7530-44ab-a2ef-d48c05583e94',
		Zaterdag:
			'https://firebasestorage.googleapis.com/v0/b/hoeve-lootens-497f9.appspot.com/o/Articles%2Fprogramma_zaterdag.png?alt=media&token=bf70db19-2a39-46a1-b990-34e5d93668cd',
		Zondag: 'https://firebasestorage.googleapis.com/v0/b/hoeve-lootens-497f9.appspot.com/o/Articles%2Fprogramma_zondag.png?alt=media&token=3674e90e-2bf2-4a47-9939-3c29e3e1486c',
	};
	return images[day];
};
