const { createRequire } = require('node:module')

const configRequire = createRequire(require.resolve('@mpxjs/eslint-config-ts'))
const typescriptParser = configRequire.resolve('@typescript-eslint/parser')

module.exports = {
  root: true,
  extends: ['@mpxjs/eslint-config-ts'],
  parserOptions: {
    parser: typescriptParser,
  },
  overrides: [
    {
      files: ['**/*.mpx'],
      rules: {
        indent: 'off',
        'no-multiple-empty-lines': 'off',
      },
    },
  ],
}
