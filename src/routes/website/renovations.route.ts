import { Router } from 'express';
import { getRenovationsArticles, addRenovationsArticle, updateRenovationsArticle, removeRenovationsArticle } from '../../controllers/website/renovations.controller.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { isAuthenticated } from '../../middleware/auth.js';
import { validate, validateParams } from '../../middleware/validator.js';
import schema from '../../validators/website.validator.js';

const router: Router = Router();

// Renovations Articles Routes
router.get('/articles', asyncHandler(getRenovationsArticles));
router.post('/articles/add', isAuthenticated, validate(schema.addRenovationsArticleSchema), asyncHandler(addRenovationsArticle));
router.post('/articles/update', isAuthenticated, validate(schema.updateRenovationsArticleSchema), asyncHandler(updateRenovationsArticle));
router.delete('/articles/remove/:id', isAuthenticated, validateParams(schema.articleIdSchema), asyncHandler(removeRenovationsArticle));

export default router;
