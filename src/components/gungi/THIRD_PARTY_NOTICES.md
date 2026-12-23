# Third-party notices

The interface ships with these third-party components. All are permissively licensed.

| Component | Where | Licence |
|---|---|---|
| onnxruntime-web (Microsoft) | npm dependency; `public/gungi/ort/ort-wasm-simd-threaded.wasm` is its WebAssembly binary, copied unchanged | MIT |
| React, React DOM (Meta) | npm dependencies | MIT |
| Vite, @vitejs/plugin-react, TypeScript, tsx | development only (demo and checks), not shipped | MIT / Apache-2.0 |

No code from any other Gungi project is included. In particular nothing from ligungi (AGPL) was read, run or copied.
The rules engine is a port of our own Python engine; the classic bot and the search are our own code.

## onnxruntime-web: MIT License

Copyright (c) Microsoft Corporation

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## React: MIT License

Copyright (c) Meta Platforms, Inc. and affiliates. (Full text: node_modules/react/LICENSE, same MIT terms as above.)
