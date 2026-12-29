// Позволяет подключать исходники .ts прямо в Node: переводит их в JavaScript на лету.
// Отдельная библиотека для тестов не нужна, хватает TypeScript, который уже есть в проекте.
const fs = require('fs');
const path = require('path');
const Module = require('module');
const ts = require('typescript');

const SRC = path.join(__dirname, '..', 'src');

const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  const file = request.startsWith('@/') ? path.join(SRC, request.slice(2)) : request;
  return resolve.call(this, file, ...rest);
};

require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    fileName: filename,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019, esModuleInterop: true },
  });
  module._compile(outputText, filename);
};
