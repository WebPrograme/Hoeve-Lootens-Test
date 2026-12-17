import express, { type Express, type Request, type Response } from 'express';
import http from 'http';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler.js';
import { setupWebSocketServer } from './websocket/websocketServer.js';

const app: Express = express();
app.use(
	cors({
		origin: [
			'http://localhost:5000',
			'http://localhost:5001',
			'http://localhost:5002',
			'http://127.0.0.1:5500',
			'http://127.0.0.1:5501',
			'http://127.0.0.1:5502',
			'https://hoevelootens.be',
			'https://www.hoevelootens.be',
			'https://hoevelootens.netlify.app',
			'https://www.hoevelootens.netlify.app',
		],
	}),
);
app.use(express.json());

app.get('/health', (req: Request, res: Response) => {
	res.status(200).send('Server is healthy');
});

// ROUTES
import eventRouter from './routes/events.route.js';
import participantRouter from './routes/participants.route.js';
import volunteerRouter from './routes/volunteers.route.js';
import websiteRouter from './routes/website/index.route.js';
import emailRouter from './routes/emails.route.js';
import photowallRouter from './routes/photowall.route.js';
import formsRouter from './routes/forms.route.js';
import bancontactRouter from './routes/bancontact.route.js';
import tableOrderingRouter from './routes/table-ordering/index.route.js';
import logsRouter from './routes/logs.route.js';
import { firebaseChannelAuthorizer } from './websocket/authorizers.js';

app.use('/api/events', eventRouter);
app.use('/api/participants', participantRouter);
app.use('/api/volunteers', volunteerRouter);
app.use('/api/website', websiteRouter);
app.use('/api/emails', emailRouter);
app.use('/api/photowall', photowallRouter);
app.use('/api/forms', formsRouter);
app.use('/api/bancontact', bancontactRouter);
app.use('/api/table-ordering', tableOrderingRouter);
app.use('/api/logs', logsRouter);

app.use(errorHandler);

const server = http.createServer(app);
setupWebSocketServer(server, { path: '/ws', authorizeChannel: firebaseChannelAuthorizer });

if (process.env.NODE_ENV !== 'test') {
	server.listen(3003, () => {
		console.log(`Server is running on port 3003`);
	});
}

export default app;
export { server };
