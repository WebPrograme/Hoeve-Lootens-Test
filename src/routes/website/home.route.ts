import { Router } from 'express';
import {
	getHomeArticles,
	addHomeArticle,
	updateHomeArticle,
	removeHomeArticle,
	getSponsors,
	addSponsor,
	updateSponsor,
	removeSponsor,
} from '../../controllers/website/home.controller.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { isAuthenticated } from '../../middleware/auth.js';
import { validate, validateParams } from '../../middleware/validator.js';
import schema from '../../validators/website.validator.js';

const router: Router = Router();

// Home Articles Routes
router.get('/articles', asyncHandler(getHomeArticles));
router.post('/articles/add', isAuthenticated, validate(schema.addHomeArticleSchema), asyncHandler(addHomeArticle));
router.post('/articles/update', isAuthenticated, validate(schema.updateHomeArticleSchema), asyncHandler(updateHomeArticle));
router.delete('/articles/remove/:id', isAuthenticated, validateParams(schema.articleIdSchema), asyncHandler(removeHomeArticle));
router.get('/sponsors', asyncHandler(getSponsors));
router.post('/sponsors/add', isAuthenticated, validate(schema.addSponsorSchema), asyncHandler(addSponsor));
router.post('/sponsors/update', isAuthenticated, validate(schema.updateSponsorSchema), asyncHandler(updateSponsor));
router.delete('/sponsors/remove/:id', isAuthenticated, validateParams(schema.sponsorIdSchema), asyncHandler(removeSponsor));

export default router;
