import { db, storage } from '../configs/firebase.js';
import type { Image, PhotoWall } from '../types/photowall.type.js';

// Get all photos for the photowall
const getAllPhotos = async (): Promise<Image[]> => {
	const snap = await db.ref(`PhotoWall/Images`).get();
	const data = snap.exists() ? snap.val() : {};

	return Object.values(data) as Image[];
};

// Upload a photo to the photowall
const uploadPhoto = async (image: Image): Promise<Image> => {
	const ref = await db.ref(`PhotoWall/Images/${image.ID}`).set(image);
	return image;
};

// Delete a photo from the photowall
const deletePhoto = async (photoId: string, url: string): Promise<void> => {
	await db.ref(`PhotoWall/Images/${photoId}`).remove();
	await deletePhotoFromStorage(url);
};

// Delete a photo from storage
const deletePhotoFromStorage = async (url: string): Promise<void> => {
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

export default {
	getAllPhotos,
	uploadPhoto,
	deletePhoto,
	deletePhotoFromStorage,
};
