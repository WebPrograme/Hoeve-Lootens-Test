import { Router } from 'express';
import { getShopArticles, addShopArticle, updateShopArticle, removeShopArticle, updateShopTitle, getShopTitle } from '../../controllers/website/shop.controller.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { isAuthenticated } from '../../middleware/auth.js';
import { validate, validateParams } from '../../middleware/validator.js';
import schema from '../../validators/website.validator.js';

const router: Router = Router();

// Shop Articles Routes
router.get('/articles', asyncHandler(getShopArticles));
router.post('/articles/add', isAuthenticated, validate(schema.addShopArticleSchema), asyncHandler(addShopArticle));
router.post('/articles/update', isAuthenticated, validate(schema.updateShopArticleSchema), asyncHandler(updateShopArticle));
router.delete('/articles/remove/:id', isAuthenticated, validateParams(schema.articleIdSchema), asyncHandler(removeShopArticle));

router.get('/title', asyncHandler(getShopTitle));
router.post('/title/update', isAuthenticated, validate(schema.shopTitleSchema), asyncHandler(updateShopTitle));

export default router;
