import type { Request, Response } from 'express';
import { AppError, NotFoundError, ForbiddenError, UnauthorizedError, ValidationError } from '../errors.js';
import photowallService from '../services/photowall.service.js';
import { generateUniqueID } from '../helpers/general.helper.js';
import type { Image, PhotoWall } from '../types/photowall.type.js';
import logger from '../helpers/logger.helper.js';

// Get all photos
export const getAllPhotos = async (req: Request, res: Response) => {
	const photos: Image[] = await photowallService.getAllPhotos();
	if (!photos) {
		throw new NotFoundError('No photos found');
	}

	const sortedPhotos = photos.sort((a, b) => new Date(b.UploadedAt).getTime() - new Date(a.UploadedAt).getTime());

	res.status(200).json(sortedPhotos);
};

// Upload a photo
export const uploadPhoto = async (req: Request, res: Response) => {
	const image: Image = {
		ID: generateUniqueID(),
		URL: req.body.URL,
		UploadedAt: new Date().toISOString(),
	};

	await photowallService.uploadPhoto(image);

	res.status(201).json(image);
};

// Delete a photo
export const deletePhoto = async (req: Request, res: Response) => {
	const photoId = req.params.id as string;
	const photos: Image[] = await photowallService.getAllPhotos();
	const photoToDelete = photos.find((photo) => photo.ID === photoId);

	if (!photoToDelete) {
		throw new NotFoundError('Photo not found');
	}

	await photowallService.deletePhoto(photoId, photoToDelete.URL);

	res.status(200).json({ message: 'Photo deleted successfully' });
};

// Empty the photowall
export const emptyPhotoWall = async (req: Request, res: Response) => {
	await photowallService.emptyPhotoWall();

	res.status(200).json({ message: 'Photowall emptied successfully' });
};

// Get the next photo for slideshow
export const getNextPhoto = async (req: Request, res: Response) => {
	const nextPhoto: Image | null = await photowallService.getNextPhoto();

	if (!nextPhoto) {
		throw new NotFoundError('No photos available for slideshow');
	}

	res.status(200).json(nextPhoto);
};

// Authorize user
export const authorize = async (req: Request, res: Response) => {
	const pin = req.body.pin as string;
	if (!pin) {
		throw new ValidationError('PIN is required');
	}

	const isAuthorized = photowallService.authorize(pin);
	if (!isAuthorized) {
		throw new UnauthorizedError('Invalid PIN');
	}

	res.status(200).json({ message: 'Authorized successfully' });
};
