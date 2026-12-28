/**
 * SVGR options shared by Next.js (`next.config.js`) and Storybook (`.storybook/main.ts`).
 * `exportType: 'named'` keeps the `import { ReactComponent as X } from './x.svg'`
 * convention used across the app.
 *
 * @type {NonNullable<NonNullable<Parameters<typeof import('vite-plugin-svgr').default>[0]>['svgrOptions']>}
 */
export const svgrOptions = {
  exportType: 'named',
  namedExport: 'ReactComponent',
  memo: true,
  replaceAttrValues: {
    '#000000': 'currentColor',
    '#000': 'currentColor',
  },
  svgoConfig: {
    multipass: true,
    plugins: [
      { name: 'removeViewBox', active: false },
      'removeDimensions',
      { name: 'cleanupNumericValues', params: { floatPrecision: 2 } },
      {
        name: 'addAttributesToSVGElement',
        params: {
          attributes: [{ preserveAspectRatio: 'xMinYMid meet' }, { height: '1em' }],
        },
      },
    ],
  },
}
