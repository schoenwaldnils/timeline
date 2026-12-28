/**
 * Turbopack processes each CSS file separately, so `postcss-global-data` hands
 * the breakpoints to every file. It must run before `postcss-custom-media`.
 */
export default {
  plugins: {
    '@csstools/postcss-global-data': {
      files: ['./src/components/GlobalStyles/viewports.css'],
    },
    'postcss-custom-media': {},
  },
}
