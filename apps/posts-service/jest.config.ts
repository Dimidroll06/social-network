import type { Config } from 'jest';
import { pathsToModuleNameMapper } from 'ts-jest';
import ts from 'typescript';

// Path aliases (e.g. the ones added by `nest g library`) live in tsconfig.json.
// Read them from there instead of duplicating them here.
const readResult = ts.readConfigFile('./tsconfig.json', (path) => ts.sys.readFile(path));

if (readResult.error) {
  throw new Error(ts.flattenDiagnosticMessageText(readResult.error.messageText, '\n'));
}

const parsed = ts.parseJsonConfigFileContent(readResult.config, ts.sys, '.');
const paths = parsed.options.paths ?? {};

const config: Config = {
  collectCoverageFrom: ['src/**/*.(t|j)s', 'libs/**/*.(t|j)s', 'apps/**/*.(t|j)s'],
  coverageDirectory: './coverage',
  moduleFileExtensions: ['js', 'json', 'ts'],
  moduleNameMapper: {
    ...pathsToModuleNameMapper(paths, { prefix: '<rootDir>/' }),
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  rootDir: '.',
  setupFilesAfterEnv: ['<rootDir>/test/setup-nest-logs.ts'],
  testEnvironment: 'node',
  testRegex: String.raw`.*\.spec\.ts$`,
  transform: {
    [String.raw`^.+\.(t|j)s$`]: 'ts-jest',
  },
};

export default config;
