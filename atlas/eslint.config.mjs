import security from 'eslint-plugin-security';
export default [{ignores:['node_modules/**','evidencias/**','data/**']},security.configs.recommended,{files:['**/*.js','**/*.mjs'],rules:{'no-eval':'error','no-implied-eval':'error','no-new-func':'error','no-unreachable':'error','no-constant-condition':'error'}}];
