import { Router } from 'express';
import { getAllOrders, addOrder, getPaidOrders, deleteOrder, setOrderStatus } from '../../controllers/table-ordering/orders.controller.js';
import { asyncHandler } from '../../middleware/asyncHandler.js';
import { isAuthenticated } from '../../middleware/auth.js';
import { validate, validateParams } from '../../middleware/validator.js';
import schema from '../../validators/table-ordering.validator.js';

const router: Router = Router();

// Orders Routes
router.get('/', isAuthenticated, asyncHandler(getAllOrders));
router.post('/add', validate(schema.addOrderSchema), asyncHandler(addOrder));
router.delete('/delete/:id', isAuthenticated, validateParams(schema.orderIdSchema), asyncHandler(deleteOrder));
router.post('/set-status', isAuthenticated, validate(schema.setOrderStatusSchema), asyncHandler(setOrderStatus));
router.get('/paid', isAuthenticated, asyncHandler(getPaidOrders));

export default router;
