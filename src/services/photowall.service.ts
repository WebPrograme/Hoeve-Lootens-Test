import repo from '../repositories/photowall.repository.js';
import type { Image, PhotoWall, SlideshowState } from '../types/photowall.type.js';

const state: SlideshowState = {
	photos: [],
	queue: [],
	lastReload: new Date(0), // Initialize to epoch time to force reload on first call
	lastPhotoSent: null,
};

// Simple shuffle function using Fisher-Yates algorithm
const shuffle = (arr: Image[]) => {
	const copy = [...arr];
	for (let i = copy.length - 1; i > 0; i--) {
		const j = Math.floor(Math.random() * (i + 1));
		[copy[i], copy[j]] = [copy[j] as Image, copy[i] as Image];
	}
	return copy;
};

// Get order of photos for slideshow
const reload = async () => {
	const TEN_MINUTES = 10 * 60 * 1000;
	if (new Date().getTime() - state.lastReload.getTime() < TEN_MINUTES) {
		return; // Skip reload if last reload was less than 10 minutes ago
	}
	const photos = await getAllPhotos();
	state.photos = photos.sort((a, b) => new Date(b.UploadedAt).getTime() - new Date(a.UploadedAt).getTime());
	state.lastReload = new Date();
};

// Forced reload of the photo wall state
const forceReload = async () => {
	const photos = await getAllPhotos();
	state.photos = photos.sort((a, b) => new Date(b.UploadedAt).getTime() - new Date(a.UploadedAt).getTime());
	state.lastReload = new Date();
};

// Get all photos for the photowall
const getAllPhotos = async (): Promise<Image[]> => {
	const photos: Image[] = await repo.getAllPhotos();
	return photos;
};

// Upload a photo to the photowall
const uploadPhoto = async (image: Image): Promise<Image> => {
	const photo: Image = await repo.uploadPhoto(image);
	forceReload(); // Force reload the state after uploading a new photo
	return photo;
};

// Delete a photo from the photowall
const deletePhoto = async (photoId: string, url: string): Promise<void> => {
	await repo.deletePhoto(photoId, url);
	forceReload(); // Force reload the state after deleting a photo
};

// Empty the photowall
const emptyPhotoWall = async (): Promise<void> => {
	const photos: Image[] = await getAllPhotos();

	const deletePromises = photos.map((photo) => repo.deletePhoto(photo.ID, photo.URL));
	await Promise.all(deletePromises);
	forceReload(); // Force reload the state after emptying the photowall
};

// Get the next photo for slideshow
const getNextPhoto = async (): Promise<Image | null> => {
	await reload();
	if (state.queue.length === 0) {
		if (state.photos.length === 0) {
			return null; // No photos available
		}

		const randomPhotos = shuffle(state.photos); // Return a random photo if queue is empty
		return randomPhotos[0] as Image; // Return the first photo from the shuffled array
	}

	return state.queue.shift() || null; // Return the next photo in the queue
};

// Authorize user
const authorize = (pin: string): boolean => {
	const correctPin = process.env.PHOTOWALL_PIN || '1234'; // Default PIN if not set in environment variables
	return pin === correctPin;
};

export default {
	getAllPhotos,
	uploadPhoto,
	deletePhoto,
	emptyPhotoWall,
	getNextPhoto,
	authorize,
};
