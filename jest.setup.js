jest.mock('firebase-admin', () => ({
	default: {
		initializeApp: jest.fn(),
		credential: { cert: jest.fn(() => ({})) },
	},
}));

jest.mock('firebase-admin/app', () => ({
	initializeApp: jest.fn(),
	cert: jest.fn(() => ({})),
}));

jest.mock('firebase-admin/storage', () => ({ getStorage: jest.fn(), getDownloadURL: jest.fn() }));
jest.mock('firebase-admin/firestore', () => ({ getFirestore: jest.fn() }));
jest.mock('firebase-admin/auth', () => ({ getAuth: jest.fn() }));
jest.mock('firebase-admin/database', () => {
	const mockDataSnapshot = {
		exists: () => global.mockDbValue !== null,
		val: () => global.mockDbValue,
	};

	const mockDbRef = jest.fn(() => ({
		set: global.mockDbSet.mockResolvedValue(true),
		update: global.mockDbUpdate.mockResolvedValue(true),
		once: jest.fn().mockResolvedValue(mockDataSnapshot),
		get: jest.fn().mockResolvedValue(mockDataSnapshot),
	}));

	return {
		getDatabase: jest.fn(() => ({
			ref: mockDbRef,
		})),
	};
});

jest.mock('postmark', () => {
	return {
		ServerClient: jest.fn().mockImplementation(() => {
			return {
				// Mock the common Postmark methods you call in your services
				sendEmail: jest.fn().mockResolvedValue({ MessageID: 'mock-id' }),
				sendEmailWithTemplate: jest.fn().mockResolvedValue({ MessageID: 'mock-id' }),
			};
		}),
	};
});
