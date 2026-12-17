/** @type {import('jest').Config} */
export default {
	testEnvironment: 'node',
	testMatch: ['**/src/tests/**/*.test.ts', '**/src/tests/**/*.spec.ts'],
	clearMocks: true,
	extensionsToTreatAsEsm: ['.ts'],
	setupFilesAfterEnv: ['./jest.setup.js'],
	moduleNameMapper: {
		'^(\\.\\.?\\/.+)\\.js$': '$1',
	},
	transform: {
		'^.+\\.tsx?$': 'babel-jest',
	},
};
