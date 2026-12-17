import { Router } from 'express';

import menuRouter from './menu.route.js';
import ordersRouter from './orders.route.js';

const router: Router = Router();

// Table Ordering Routes
router.use('/menu', menuRouter);
router.use('/orders', ordersRouter);

export default router;
