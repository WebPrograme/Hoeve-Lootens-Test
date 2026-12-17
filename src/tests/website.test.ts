// src/tests/website.test.ts

import request from 'supertest';
import app from '../index.js';
import { server } from '../index.js';
import websiteService from '../services/website.service.js';
import { ArticleType } from '../types/website.type.js';
import logger from '../helpers/logger.helper.js';

jest.mock('../services/website.service.js');
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));
// `website.helper.ts` is left completely unmocked — splitArticleContent and getShopImageURL
// are pure and worth testing for real. generateUniqueID is `Date.now()` + `Math.random()`
// under the hood, so instead of mocking the module (which runs into ESM/CJS export-interop
// issues in some environments), we mock the underlying primitives to make its output
// deterministic: Date.now() -> 0 and Math.random() -> 0 produces the fixed ID '0-0'.

const mockedWebsiteService = websiteService as jest.Mocked<typeof websiteService>;
const mockedLogger = logger as unknown as { addLog: jest.Mock };
const FIXED_ID = '0-0';

describe('Website API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
		jest.spyOn(Date, 'now').mockReturnValue(0);
		jest.spyOn(Math, 'random').mockReturnValue(0);
	});

	afterEach(() => {
		jest.restoreAllMocks();
	});

	// ---------------------------------------------------------------------
	// HOME
	// ---------------------------------------------------------------------
	describe('Home articles', () => {
		const addPayload = {
			Title: 'Welcome',
			Content: 'First paragraph\nSecond paragraph',
			Images: ['https://example.com/img1.png'],
			Button: { Text: 'Learn more', Link: 'https://example.com/learn-more' },
			Order: 1,
		};

		describe('GET /api/website/home/articles', () => {
			it('should return all home articles', async () => {
				const articles = [{ ID: 'a-1', Title: 'Welcome', Content: {}, Images: [], Order: 1 }];
				mockedWebsiteService.getArticles.mockResolvedValue(articles as any);

				const response = await request(app).get('/api/website/home/articles');

				expect(response.status).toBe(200);
				expect(response.body).toEqual(articles);
				expect(mockedWebsiteService.getArticles).toHaveBeenCalledWith(ArticleType.HOME);
			});

			it('should return 404 when no home articles exist', async () => {
				mockedWebsiteService.getArticles.mockResolvedValue(null as any);

				const response = await request(app).get('/api/website/home/articles');

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'No home articles found' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticles.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).get('/api/website/home/articles');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/home/articles/add', () => {
			it('should add a home article with a generated ID and split content', async () => {
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.addArticle.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/home/articles/add').send(addPayload);

				expect(response.status).toBe(201);
				expect(response.body).toEqual({
					message: 'Home article added successfully',
					article: {
						ID: FIXED_ID,
						Title: 'Welcome',
						Content: { '0': 'First paragraph', '1': 'Second paragraph' },
						Images: ['https://example.com/img1.png'],
						Button: { Text: 'Learn more', Link: 'https://example.com/learn-more' },
						Order: 1,
					},
				});
				expect(mockedWebsiteService.updateOrder).toHaveBeenCalledWith(ArticleType.HOME, 1);
				expect(mockedWebsiteService.addArticle).toHaveBeenCalledWith(ArticleType.HOME, expect.objectContaining({ ID: FIXED_ID }));
				expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
			});

			it('should default Button to null when not provided', async () => {
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.addArticle.mockResolvedValue(undefined as any);
				const { Button, ...withoutButton } = addPayload;

				const response = await request(app).post('/api/website/home/articles/add').send(withoutButton);

				expect(response.status).toBe(201);
				expect(response.body.article.Button).toBeNull();
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/home/articles/add').send({ Title: 'Welcome' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
				expect(mockedWebsiteService.addArticle).not.toHaveBeenCalled();
			});

			it('should reject a Button with a non-URL Link', async () => {
				const response = await request(app)
					.post('/api/website/home/articles/add')
					.send({ ...addPayload, Button: { Text: 'Learn more', Link: 'not-a-url' } });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.updateOrder.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/home/articles/add').send(addPayload);

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/home/articles/update', () => {
			const updatePayload = {
				ID: 'a-1',
				Title: 'Welcome (updated)',
				Content: 'Updated paragraph',
				Images: ['https://example.com/img1.png'],
				Button: null,
				Order: 2,
				OldOrder: 1,
			};

			it('should update an existing home article', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 'a-1',
					Title: 'Welcome',
					Content: {},
					Images: ['https://example.com/img1.png'],
					Order: 1,
				} as any);
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.updateArticle.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/home/articles/update').send(updatePayload);

				expect(response.status).toBe(200);
				expect(response.body.message).toBe('Home article updated successfully');
				expect(mockedWebsiteService.updateOrder).toHaveBeenCalledWith(ArticleType.HOME, 2, 1);
				expect(mockedWebsiteService.updateArticle).toHaveBeenCalledWith('Home', 'a-1', expect.any(Object));
				expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
			});

			it('should delete images that were removed from the article, but keep ones still present', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 'a-1',
					Title: 'Welcome',
					Content: {},
					Images: ['https://example.com/keep.png', 'https://example.com/remove.png'],
					Order: 2, // same as new Order so updateOrder is skipped
				} as any);
				mockedWebsiteService.updateArticle.mockResolvedValue(undefined as any);
				mockedWebsiteService.removeFileFromStorage.mockResolvedValue(undefined as any);

				await request(app)
					.post('/api/website/home/articles/update')
					.send({ ...updatePayload, Images: ['https://example.com/keep.png'], OldOrder: 2 });

				expect(mockedWebsiteService.removeFileFromStorage).toHaveBeenCalledTimes(1);
				expect(mockedWebsiteService.removeFileFromStorage).toHaveBeenCalledWith('https://example.com/remove.png');
				expect(mockedWebsiteService.updateOrder).not.toHaveBeenCalled();
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/home/articles/update').send({ ID: 'a-1' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
				expect(mockedWebsiteService.getArticleById).not.toHaveBeenCalled();
			});

			it('should return 404 when the article does not exist', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue(null as any);

				const response = await request(app).post('/api/website/home/articles/update').send(updatePayload);

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'Home article not found' });
				expect(mockedWebsiteService.updateArticle).not.toHaveBeenCalled();
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticleById.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/home/articles/update').send(updatePayload);

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('DELETE /api/website/home/articles/remove/:id', () => {
			it('should remove a home article, reset ordering, and clean up its images', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 'a-1',
					Title: 'Welcome',
					Content: {},
					Images: ['https://example.com/img1.png', 'https://example.com/img2.png'],
					Order: 1,
				} as any);
				mockedWebsiteService.removeArticle.mockResolvedValue(undefined as any);
				mockedWebsiteService.resetOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.removeFileFromStorage.mockResolvedValue(undefined as any);

				const response = await request(app).delete('/api/website/home/articles/remove/a-1');

				expect(response.status).toBe(200);
				expect(response.body).toEqual({ message: 'Home article removed successfully' });
				expect(mockedWebsiteService.removeArticle).toHaveBeenCalledWith(ArticleType.HOME, 'a-1');
				expect(mockedWebsiteService.resetOrder).toHaveBeenCalledWith(ArticleType.HOME);
				expect(mockedWebsiteService.removeFileFromStorage).toHaveBeenCalledTimes(2);
				expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
			});

			it('should return 404 when the article does not exist', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue(null as any);

				const response = await request(app).delete('/api/website/home/articles/remove/unknown');

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'Home article not found' });
				expect(mockedWebsiteService.removeArticle).not.toHaveBeenCalled();
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticleById.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).delete('/api/website/home/articles/remove/a-1');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});
	});

	// ---------------------------------------------------------------------
	// RENOVATIONS
	// ---------------------------------------------------------------------
	describe('Renovations articles', () => {
		const addPayload = {
			Title: 'Roof repair',
			Content: 'We are renovating the roof.',
			Image: 'https://example.com/roof.png',
			Order: 1,
		};

		describe('GET /api/website/renovations/articles', () => {
			it('should return all renovations articles', async () => {
				const articles = [{ ID: 'r-1', Title: 'Roof repair', Content: {}, Image: '', Order: 1 }];
				mockedWebsiteService.getArticles.mockResolvedValue(articles as any);

				const response = await request(app).get('/api/website/renovations/articles');

				expect(response.status).toBe(200);
				expect(response.body).toEqual(articles);
				expect(mockedWebsiteService.getArticles).toHaveBeenCalledWith(ArticleType.RENOVATIONS);
			});

			it('should return 404 when no renovations articles exist', async () => {
				mockedWebsiteService.getArticles.mockResolvedValue(null as any);

				const response = await request(app).get('/api/website/renovations/articles');

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'No renovations articles found' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticles.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).get('/api/website/renovations/articles');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/renovations/articles/add', () => {
			it('should add a renovations article', async () => {
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.addArticle.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/renovations/articles/add').send(addPayload);

				expect(response.status).toBe(201);
				expect(response.body).toEqual({
					message: 'Renovations article added successfully',
					article: {
						ID: FIXED_ID,
						Title: 'Roof repair',
						Content: { '0': 'We are renovating the roof.' },
						Image: 'https://example.com/roof.png',
						Order: 1,
					},
				});
				expect(mockedWebsiteService.updateOrder).toHaveBeenCalledWith(ArticleType.RENOVATIONS, 1);
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/renovations/articles/add').send({ Title: 'Roof' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.updateOrder.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/renovations/articles/add').send(addPayload);

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/renovations/articles/update', () => {
			const updatePayload = {
				ID: 'r-1',
				Title: 'Roof repair (updated)',
				Content: 'Update.',
				Image: 'https://example.com/new-roof.png',
				Order: 2,
				OldOrder: 1,
			};

			it('should update a renovations article and remove the old image when it changed', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 'r-1',
					Title: 'Roof repair',
					Content: {},
					Image: 'https://example.com/old-roof.png',
					Order: 1,
				} as any);
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.updateArticle.mockResolvedValue(undefined as any);
				mockedWebsiteService.removeFileFromStorage.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/renovations/articles/update').send(updatePayload);

				expect(response.status).toBe(200);
				expect(response.body.message).toBe('Renovations article updated successfully');
				expect(mockedWebsiteService.removeFileFromStorage).toHaveBeenCalledWith('https://example.com/old-roof.png');
				expect(mockedWebsiteService.updateOrder).toHaveBeenCalledWith(ArticleType.RENOVATIONS, 2, 1);
			});

			it('should NOT remove the old image when the image did not change', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 'r-1',
					Title: 'Roof repair',
					Content: {},
					Image: 'https://example.com/new-roof.png',
					Order: 1,
				} as any);
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.updateArticle.mockResolvedValue(undefined as any);

				await request(app).post('/api/website/renovations/articles/update').send(updatePayload);

				expect(mockedWebsiteService.removeFileFromStorage).not.toHaveBeenCalled();
			});

			it('should return 404 when the article does not exist', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue(null as any);

				const response = await request(app).post('/api/website/renovations/articles/update').send(updatePayload);

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'Renovations article not found' });
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/renovations/articles/update').send({ ID: 'r-1' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticleById.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/renovations/articles/update').send(updatePayload);

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('DELETE /api/website/renovations/articles/remove/:id', () => {
			it('should remove a renovations article and its image', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 'r-1',
					Title: 'Roof repair',
					Content: {},
					Image: 'https://example.com/roof.png',
					Order: 1,
				} as any);
				mockedWebsiteService.removeArticle.mockResolvedValue(undefined as any);
				mockedWebsiteService.removeFileFromStorage.mockResolvedValue(undefined as any);

				const response = await request(app).delete('/api/website/renovations/articles/remove/r-1');

				expect(response.status).toBe(200);
				expect(response.body).toEqual({ message: 'Renovations article removed successfully' });
				expect(mockedWebsiteService.removeArticle).toHaveBeenCalledWith(ArticleType.RENOVATIONS, 'r-1');
				expect(mockedWebsiteService.removeFileFromStorage).toHaveBeenCalledWith('https://example.com/roof.png');
				// Unlike home articles, removing a renovations article does not reset ordering
				expect(mockedWebsiteService.resetOrder).not.toHaveBeenCalled();
			});

			it('should return 404 when the article does not exist', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue(null as any);

				const response = await request(app).delete('/api/website/renovations/articles/remove/unknown');

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'Renovations article not found' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticleById.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).delete('/api/website/renovations/articles/remove/r-1');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});
	});

	// ---------------------------------------------------------------------
	// SHOP
	// ---------------------------------------------------------------------
	describe('Shop articles', () => {
		const addPayload = {
			Title: 'Friday program',
			Content: 'Doors open at 18:00.',
			Image: 'Vrijdag',
			Order: 1,
		};

		describe('GET /api/website/shop/articles', () => {
			it('should return all shop articles', async () => {
				const articles = [{ ID: 's-1', Title: 'Friday program', Content: {}, Image: '', Order: 1 }];
				mockedWebsiteService.getArticles.mockResolvedValue(articles as any);

				const response = await request(app).get('/api/website/shop/articles');

				expect(response.status).toBe(200);
				expect(response.body).toEqual(articles);
				expect(mockedWebsiteService.getArticles).toHaveBeenCalledWith(ArticleType.SHOP);
			});

			it('should return 404 when no shop articles exist', async () => {
				mockedWebsiteService.getArticles.mockResolvedValue(null as any);

				const response = await request(app).get('/api/website/shop/articles');

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'No shop articles found' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticles.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).get('/api/website/shop/articles');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/shop/articles/add', () => {
			it('should add a shop article, resolving Image to the matching Firebase URL', async () => {
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.addArticle.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/shop/articles/add').send(addPayload);

				expect(response.status).toBe(201);
				expect(response.body.article.Image.URL).toBe(
					'https://firebasestorage.googleapis.com/v0/b/hoeve-lootens-497f9.appspot.com/o/Articles%2Fprogramma_vrijdag.png?alt=media&token=932ca001-7530-44ab-a2ef-d48c05583e94',
				);
				expect(response.body.article.Content).toEqual({ '0': 'Doors open at 18:00.' });
			});

			it('should return 400 when Image is an empty string (fails min-length, not enum checking)', async () => {
				const response = await request(app)
					.post('/api/website/shop/articles/add')
					.send({ ...addPayload, Image: '' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			});

			// NOTE: `addShopArticleSchema` only checks `Image: z.string().min(1).max(100)` — it does NOT
			// restrict the value to 'Vrijdag' | 'Zaterdag' | 'Zondag'. Any non-empty string under 100 chars
			// passes validation, even though `getShopImageURL` only recognizes those three keys. An unrecognized
			// value silently resolves to `undefined` instead of a real image URL, with no error surfaced anywhere.
			it('lets an invalid Image value through validation, silently resolving to undefined', async () => {
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.addArticle.mockResolvedValue(undefined as any);

				const response = await request(app)
					.post('/api/website/shop/articles/add')
					.send({ ...addPayload, Image: 'NotARealDay' });

				expect(response.status).toBe(201);
				expect(response.body.article.Image.URL).toBeUndefined();
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/shop/articles/add').send({ Title: 'Friday' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.updateOrder.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/shop/articles/add').send(addPayload);

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/shop/articles/update', () => {
			const updatePayload = {
				ID: 's-1',
				Title: 'Saturday program',
				Content: 'Doors open at 10:00.',
				Image: 'Zaterdag',
				Order: 2,
				OldOrder: 1,
			};

			it('should update a shop article and resolve the new Image URL', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 's-1',
					Title: 'Friday program',
					Content: {},
					Image: 'https://firebasestorage.googleapis.com/.../programma_vrijdag.png',
					Order: 1,
				} as any);
				mockedWebsiteService.updateOrder.mockResolvedValue(undefined as any);
				mockedWebsiteService.updateArticle.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/shop/articles/update').send(updatePayload);

				expect(response.status).toBe(200);
				expect(response.body.message).toBe('Shop article updated successfully');
				expect(response.body.article.Image.URL).toContain('programma_zaterdag.png');
				expect(mockedWebsiteService.updateOrder).toHaveBeenCalledWith(ArticleType.SHOP, 2, 1);
				// Unlike renovations, the shop controller never calls removeFileFromStorage
				expect(mockedWebsiteService.removeFileFromStorage).not.toHaveBeenCalled();
			});

			it('should return 404 when the article does not exist', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue(null as any);

				const response = await request(app).post('/api/website/shop/articles/update').send(updatePayload);

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'Shop article not found' });
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/shop/articles/update').send({ ID: 's-1' });

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticleById.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/shop/articles/update').send(updatePayload);

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('DELETE /api/website/shop/articles/remove/:id', () => {
			it('should remove a shop article', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue({
					ID: 's-1',
					Title: 'Friday program',
					Content: {},
					Image: 'https://example.com/friday.png',
					Order: 1,
				} as any);
				mockedWebsiteService.removeArticle.mockResolvedValue(undefined as any);

				const response = await request(app).delete('/api/website/shop/articles/remove/s-1');

				expect(response.status).toBe(200);
				expect(response.body).toEqual({ message: 'Shop article removed successfully' });
				expect(mockedWebsiteService.removeArticle).toHaveBeenCalledWith(ArticleType.SHOP, 's-1');
				// Shop removal never touches storage or resets ordering
				expect(mockedWebsiteService.removeFileFromStorage).not.toHaveBeenCalled();
				expect(mockedWebsiteService.resetOrder).not.toHaveBeenCalled();
			});

			it('should return 404 when the article does not exist', async () => {
				mockedWebsiteService.getArticleById.mockResolvedValue(null as any);

				const response = await request(app).delete('/api/website/shop/articles/remove/unknown');

				expect(response.status).toBe(404);
				expect(response.body).toEqual({ success: false, message: 'Shop article not found' });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getArticleById.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).delete('/api/website/shop/articles/remove/s-1');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('GET /api/website/shop/title', () => {
			it('should return the shop title', async () => {
				mockedWebsiteService.getPageTitle.mockResolvedValue('Our Shop' as any);

				const response = await request(app).get('/api/website/shop/title');

				expect(response.status).toBe(200);
				expect(response.body).toEqual({ title: 'Our Shop' });
				expect(mockedWebsiteService.getPageTitle).toHaveBeenCalledWith(ArticleType.SHOP);
			});

			it('should return a null title when none is set, without erroring', async () => {
				mockedWebsiteService.getPageTitle.mockResolvedValue(null as any);

				const response = await request(app).get('/api/website/shop/title');

				expect(response.status).toBe(200);
				expect(response.body).toEqual({ title: null });
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.getPageTitle.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).get('/api/website/shop/title');

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});

		describe('POST /api/website/shop/title/update', () => {
			it('should update the shop title', async () => {
				mockedWebsiteService.updatePageTitle.mockResolvedValue(undefined as any);

				const response = await request(app).post('/api/website/shop/title/update').send({ Title: 'New Shop Title' });

				expect(response.status).toBe(200);
				expect(response.body).toEqual({ message: 'Shop title updated successfully' });
				expect(mockedWebsiteService.updatePageTitle).toHaveBeenCalledWith(ArticleType.SHOP, 'New Shop Title');
				expect(mockedLogger.addLog).toHaveBeenCalledTimes(1);
			});

			it('should return 400 when the payload fails validation', async () => {
				const response = await request(app).post('/api/website/shop/title/update').send({});

				expect(response.status).toBe(400);
				expect(response.body).toEqual({ success: false, message: 'Validation failed' });
				expect(mockedWebsiteService.updatePageTitle).not.toHaveBeenCalled();
			});

			it('should return 500 when service throws', async () => {
				mockedWebsiteService.updatePageTitle.mockRejectedValue(new Error('Database crashed'));

				const response = await request(app).post('/api/website/shop/title/update').send({ Title: 'New Shop Title' });

				expect(response.status).toBe(500);
				expect(response.body).toEqual({ success: false, message: 'Internal server error' });
			});
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
