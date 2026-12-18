// Revisió automàtica (12 des. 2026). Ha de donar 0 errors:
//   cd /tmp && npm i eslint@9 globals && cp <repo>/tests/eslint.config.mjs /tmp/ && /tmp/node_modules/.bin/eslint -c /tmp/eslint.config.mjs <repo>/public <repo>/functions
// Si s'afegeix un window.X nou que es fa servir des d'altres arxius, afegir-lo a «hub». No afegir-hi «P»: hub.js té el seu P (projecte obert); el de planes.js és window.P.
import globals from "globals";
const hub = "AG APPLE ART BRIEF CALP CAN CIT CMPT CONT CORREU Crono CronoAbrir DECKS DESG DEV DK DKL DOC FAC FEINES_CAMPS FIMP FWEB GT H HUB HUBP IMP LABS LLOR LOC MED NOTA NOTES NOTIF OFF PAS PDFIMG PDFV PERFIL PGEN PJ PK PRES R SB TAR TRT TRTV TRTD VCF hubShow pdfjsLib ExcelJS JSZip htmlToImage".split(" ");
const g = Object.fromEntries(hub.map(k => [k, "writable"]));
const rules = { "no-undef": "error", "no-unreachable": "error", "no-dupe-keys": "error", "no-dupe-else-if": "error", "no-duplicate-case": "error", "no-self-assign": "error", "no-self-compare": "error", "no-unsafe-finally": "error", "no-unsafe-negation": "error", "use-isnan": "error", "valid-typeof": "error", "no-const-assign": "error", "no-func-assign": "error", "no-import-assign": "error", "no-obj-calls": "error", "no-redeclare": "error", "no-shadow-restricted-names": "error", "no-sparse-arrays": "error", "no-unexpected-multiline": "error", "no-constant-binary-expression": "error", "no-loss-of-precision": "error", "no-unused-vars": ["warn", { args: "none", caughtErrors: "none", varsIgnorePattern: "^_" }], "no-cond-assign": ["error", "except-parens"], "getter-return": "error", "no-setter-return": "error", "no-async-promise-executor": "error", "for-direction": "error", "no-compare-neg-zero": "error", "no-empty-character-class": "error", "no-invalid-regexp": "error", "no-unmodified-loop-condition": "error", "array-callback-return": ["error", { allowImplicit: true }] };
export default [
  { files: ["**/public/**/*.js"], ignores: ["**/vendor/**", "**/*.gs"], languageOptions: { ecmaVersion: 2024, sourceType: "script", globals: { ...globals.browser, ...g } }, rules },
  { files: ["**/public/sw.js"], languageOptions: { globals: { ...globals.serviceworker } } },
  { files: ["**/public/trtd.js"], languageOptions: { sourceType: "module" } },
  { files: ["**/functions/**/*.js"], languageOptions: { ecmaVersion: 2024, sourceType: "module", globals: { ...globals.worker, ...g } }, rules },
];
