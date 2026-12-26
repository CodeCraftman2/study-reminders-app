const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['dist/*', 'android/*', 'ios/*', '.expo/*', 'src/prompts.js', 'src/widget/icons.js']),
  expo,
  {
    rules: {
      // The app does not use the React Compiler. These rules only matter for it, and flag working code:
      // sheets that reset when opened, animation refs, and widgets, which are drawn once and never re-render.
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
      'react-hooks/static-components': 'off',
      // `npm run typecheck` checks imported names, and it understands Expo's type files.
      'import/namespace': 'off',
    },
  },
]);
