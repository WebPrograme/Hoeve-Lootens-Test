import { Router } from 'express';
import { getMenu, getAvailableMenuItems, addMenuItem, updateMenuItem, deleteMenuItem, setMenuItemAvailability } from '../../controllers/table-ordering/menu.controller.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { isAuthenticated } from '../../middleware/auth.js';
import { validate, validateParams } from '../../middleware/validator.js';
import schema from '../../validators/table-ordering.validator.js';

const router: Router = Router();

// Menu Routes
router.get('/', asyncHandler(getMenu));
router.get('/available', asyncHandler(getAvailableMenuItems));
router.post('/add', isAuthenticated, validate(schema.addMenuItemSchema), asyncHandler(addMenuItem));
router.post('/update', isAuthenticated, validate(schema.updateMenuItemSchema), asyncHandler(updateMenuItem));
router.delete('/delete/:id', isAuthenticated, validateParams(schema.menuItemIdSchema), asyncHandler(deleteMenuItem));
router.post('/set-availability', isAuthenticated, validate(schema.setMenuItemAvailabilitySchema), asyncHandler(setMenuItemAvailability));

export default router;
