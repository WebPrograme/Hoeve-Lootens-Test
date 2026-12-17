import { Router } from 'express';

import homeRouter from './home.route.js';
import shopRouter from './shop.route.js';
import renovationsRouter from './renovations.route.js';

const router: Router = Router();

// Website Routes
router.use('/home', homeRouter);
router.use('/shop', shopRouter);
router.use('/renovations', renovationsRouter);

export default router;
