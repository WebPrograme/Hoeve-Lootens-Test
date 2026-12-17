import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { getAllPhotos, uploadPhoto, deletePhoto, emptyPhotoWall, getNextPhoto, authorize } from '../controllers/photowall.controller.js';
import { validate, validateParams } from '../middleware/validator.js';
import { photoRemoveSchema, photoUploadSchema } from '../validators/photowall.validator.js';

const router: Router = Router();

// Requests
router.get('/', asyncHandler(getAllPhotos));
router.post('/upload', validate(photoUploadSchema), asyncHandler(uploadPhoto));
router.delete('/remove/:id', validateParams(photoRemoveSchema), asyncHandler(deletePhoto));
router.post('/empty', asyncHandler(emptyPhotoWall));
router.get('/order/next', asyncHandler(getNextPhoto));
router.post('/authorize', asyncHandler(authorize));

export default router;
