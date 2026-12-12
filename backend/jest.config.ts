import fs from 'fs';
import path from 'path';
import type { Config } from 'jest';

const hasServicesDir = fs.existsSync(path.resolve(__dirname, 'src/services'));

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  maxWorkers: 1,
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          types: ['node', 'jest'],
        },
      },
    ],
  },
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.ts'],
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/index.ts'],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'json-summary'],
  coverageThreshold: {
    global: {
      statements: 85,
      lines: 85,
    },
    ...(hasServicesDir
      ? {
          './src/services/': {
            statements: 90,
            lines: 90,
          },
        }
      : {}),
  },
};

export = config;
