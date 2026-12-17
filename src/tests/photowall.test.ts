// src/tests/photowall.test.ts

import request from 'supertest';
import app from '../index.js';
import { server } from '../index.js';
import photowallService from '../services/photowall.service.js';
import type { Image } from '../types/photowall.type.js';

jest.mock('../services/photowall.service.js');
jest.mock('../middleware/auth.js', () => ({
	isAuthenticated: (req: any, res: any, next: any) => next(),
}));
jest.mock('../helpers/logger.helper.js', () => ({
	addLog: jest.fn().mockResolvedValue(undefined),
}));

const mockedPhotowallService = photowallService as jest.Mocked<typeof photowallService>;

// generateUniqueID is Date.now() + Math.random() under the hood; pin those primitives so the
// real implementation stays unmocked but still produces a deterministic ID.
const FIXED_ID = '0-0';

const photo = (overrides: Partial<Image> = {}): Image => ({
	ID: 'photo-1',
	URL: 'https://example.com/photo1.png',
	UploadedAt: '2026-07-01T00:00:00.000Z',
	...overrides,
});

describe('Photowall API', () => {
	beforeEach(() => {
		jest.clearAllMocks();
		jest.spyOn(console, 'error').mockImplementation(() => {});
		jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
		jest.setSystemTime(new Date(0));
		jest.spyOn(Math, 'random').mockReturnValue(0);
	});

	afterEach(() => {
		jest.useRealTimers();
		jest.restoreAllMocks();
	});

	describe('GET /api/photowall', () => {
		it('should return all photos sorted newest first', async () => {
			const older = photo({ ID: 'p-1', UploadedAt: '2026-07-01T00:00:00.000Z' });
			const newer = photo({ ID: 'p-2', UploadedAt: '2026-07-05T00:00:00.000Z' });
			const middle = photo({ ID: 'p-3', UploadedAt: '2026-07-03T00:00:00.000Z' });
			mockedPhotowallService.getAllPhotos.mockResolvedValue([older, newer, middle]);

			const response = await request(app).get('/api/photowall');

			expect(response.status).toBe(200);
			expect(response.body.map((p: Image) => p.ID)).toEqual(['p-2', 'p-3', 'p-1']);
		});

		it('should return an empty array when there are no photos yet (not a 404)', async () => {
			mockedPhotowallService.getAllPhotos.mockResolvedValue([]);

			const response = await request(app).get('/api/photowall');

			expect(response.status).toBe(200);
			expect(response.body).toEqual([]);
		});

		it('should return 404 when the service resolves null', async () => {
			mockedPhotowallService.getAllPhotos.mockResolvedValue(null as any);

			const response = await request(app).get('/api/photowall');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'No photos found' });
		});

		it('should return 500 when service throws', async () => {
			mockedPhotowallService.getAllPhotos.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).get('/api/photowall');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/photowall/upload', () => {
		it('should upload a photo with a generated ID and timestamp', async () => {
			mockedPhotowallService.uploadPhoto.mockResolvedValue(undefined as any);

			const response = await request(app).post('/api/photowall/upload').send({ URL: 'https://example.com/new.png', Filename: 'new.png' });

			expect(response.status).toBe(201);
			expect(response.body).toEqual({
				ID: FIXED_ID,
				URL: 'https://example.com/new.png',
				UploadedAt: new Date(0).toISOString(),
			});
			expect(mockedPhotowallService.uploadPhoto).toHaveBeenCalledWith(expect.objectContaining({ ID: FIXED_ID, URL: 'https://example.com/new.png' }));
		});

		it('should return 400 when URL is missing', async () => {
			const response = await request(app).post('/api/photowall/upload').send({ Filename: 'new.png' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedPhotowallService.uploadPhoto).not.toHaveBeenCalled();
		});

		it('should return 400 when Filename is missing', async () => {
			const response = await request(app).post('/api/photowall/upload').send({ URL: 'https://example.com/new.png' });

			expect(response.status).toBe(400);
			expect(response.body).toEqual({ success: false, message: 'Validation failed' });
			expect(mockedPhotowallService.uploadPhoto).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedPhotowallService.uploadPhoto.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/photowall/upload').send({ URL: 'https://example.com/new.png', Filename: 'new.png' });

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('DELETE /api/photowall/remove/:id', () => {
		it('should delete a photo that exists', async () => {
			const target = photo({ ID: 'photo-1', URL: 'https://example.com/photo1.png' });
			mockedPhotowallService.getAllPhotos.mockResolvedValue([target, photo({ ID: 'photo-2' })]);
			mockedPhotowallService.deletePhoto.mockResolvedValue(undefined);

			const response = await request(app).delete('/api/photowall/remove/photo-1');

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Photo deleted successfully' });
			expect(mockedPhotowallService.deletePhoto).toHaveBeenCalledWith('photo-1', 'https://example.com/photo1.png');
		});

		it('should return 404 when the photo ID does not exist', async () => {
			mockedPhotowallService.getAllPhotos.mockResolvedValue([photo({ ID: 'photo-2' })]);

			const response = await request(app).delete('/api/photowall/remove/unknown');

			expect(response.status).toBe(404);
			expect(response.body).toEqual({ success: false, message: 'Photo not found' });
			expect(mockedPhotowallService.deletePhoto).not.toHaveBeenCalled();
		});

		it('should return 500 when service throws', async () => {
			mockedPhotowallService.getAllPhotos.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).delete('/api/photowall/remove/photo-1');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});

	describe('POST /api/photowall/empty', () => {
		it('should empty the photowall', async () => {
			mockedPhotowallService.emptyPhotoWall.mockResolvedValue(undefined);

			const response = await request(app).post('/api/photowall/empty');

			expect(response.status).toBe(200);
			expect(response.body).toEqual({ message: 'Photowall emptied successfully' });
			expect(mockedPhotowallService.emptyPhotoWall).toHaveBeenCalledTimes(1);
		});

		it('should return 500 when service throws', async () => {
			mockedPhotowallService.emptyPhotoWall.mockRejectedValue(new Error('Database crashed'));

			const response = await request(app).post('/api/photowall/empty');

			expect(response.status).toBe(500);
			expect(response.body).toEqual({ success: false, message: 'Internal server error' });
		});
	});
});

afterAll(() => {
	jest.restoreAllMocks();
	server.close();
});
