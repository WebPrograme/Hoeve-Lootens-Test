import type { ArticleID } from '../types/website.type.js';

// Helper function to generate a unique ID for articles based on the current timestamp and a random number.
export const generateUniqueID = (): ArticleID | `${string}-${string}` => {
	const timestamp = Date.now().toString(36); // Convert timestamp to base36
	const randomNum = Math.floor(Math.random() * 1000000).toString(36); // Generate a random number and convert to base36
	return `${timestamp}-${randomNum}`; // Combine timestamp and random number to create a unique ID
};
