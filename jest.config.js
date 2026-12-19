/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testPathIgnorePatterns: ['/node_modules/', '/tests/integration/'],
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.ts'],
};
