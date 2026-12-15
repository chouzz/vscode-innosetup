# v1.13.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.13.0)

### Features & Improvements

- Sync Inno Setup 6.7 `[Setup]` directives, constants, and section parameters across hover docs and syntax grammar with bidirectional validation tests (#152)
- Implement context-aware, case-insensitive hover documentation for `[Setup]`, `[LangOptions]`, section parameters, common parameters, and `{constants}` (#149)
- Pre-compile `isetup.xml` into structured Markdown JSON at build time instead of parsing XML at runtime (#148)
- Deduplicate constant/variable grammar rules, add 20 missing Inno Setup 6 constants, and improve section header, `[Code]` boundary, and quoted string highlighting (#151)
- Support `innosetup.scriptPath` and custom task overrides in `BuildTaskProvider` while fixing stale task caching (#147)

### Bug Fixes

- Prevent `createTask` from overwriting existing `.vscode/tasks.json` entries (#141)
- Handle `ISCC` spawn errors cleanly, stream output without splitting lines, and fix compiled output file detection (#142)
- Fix line and column capture groups in `problemMatchers` so compiler diagnostics jump to the exact position (#143)
- Fix wildcard regex and constant typo in `inno-pascal` grammar (#144)
- Fix malformed snippet placeholders and mismatched `DisableDirPage=auto` snippet body (#145)

### Architecture & Performance

- Remove `@vscode/extension-telemetry` (zero runtime dependencies), reducing the bundled extension from 675 KiB to 13.1 KiB and VSIX package from 1.14 MB to ~256 KB (#150)
- Unify configuration reading, script path resolution, and extension lifecycle/resource disposal (#146)
- Enable TypeScript strict mode, CI type checking, and unit test suite (#140)

# v1.12.1 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.12.1)

- Fix ISPP preprocessor comments highlighting (#138)

# v1.12.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.12.0)

- Support specifying a script file to pass to the compiler via `innosetup.scriptPath` setting (#135)

# v1.11.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.11.0)

- Add three new DynamicDark directives to syntax highlighting (#132)

# v1.10.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.10.0)

- Add support for Inno Setup 6.7
- Update CI workflow: deprecated GitHub Actions and Node.js version
- Add support for UninstallLogging
- Fix typos

# v1.9.3 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.9.3)

- Fix syntax is broken when a string contains quotes after the = character
- Fix some parameters are not highlighted

# v1.9.2 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.9.2)

- Ability to run innosetup compile via vscode tasks(Terminal -> Run build task or `Ctrl+shift+B`)
- Ability to show errors in `Porblem window` if compile via tasks

# v1.9.1 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.9.1)

- Fix broken command when running create build task command

# v1.9.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.9.0)

- Support on hover feature which can get value description when hovering

# v1.8.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.8.0)

- fix wrong highlighting
- fix broken syntax if string contain `"` or `'`
- support highlighting errors and warnings after building
  
# v1.7.0 [#](https://github.com/chouzz/vscode-innosetup/releases/tag/v1.7.0)

- add icons for extension
- update readme
- update dependencies

# v1.6.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.6.1)

- fix syntax error in snippets
- update dependencies

# v1.6.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.6.0)

- add support for variable substitution when reading config
- refactor functions
- add `.editorconfig`
- update dependencies

# v1.5.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.5.0)

- add support for Tasks 2.0
- update dependencies

# v1.4.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.4.0)

- add Inno Setup 6 syntax
- add missing keywords and constants 

# v1.3.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.3.0)

- bundle with Webpack
- remove extension dependency
- move config
- update dependencies

# v1.2.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.2.0)

- add section directives
- update dependencies

# v1.0.3 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.0.3)

- update package manifest

# v1.0.2 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.0.2)

- replace linter
- update dependencies

# v1.0.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.0.1)

- support case-insensitive syntax

# v1.0.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v1.0.0)

- add menu icons
- add Run button to success message
- update devDependencies

# v0.8.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.8.1)

- make build task the default
- test against Node LTS and latest version

# v0.8.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.8.0)

- move to TypeScript

# v0.7.3 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.7.3)

- add support for single-quoted strings
- fix pattern for double-quoted strings

# v0.7.2 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.7.2)

- add support for escaped characters
- fix string pattern

# v0.7.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.7.1)

- integrate `yarn.lock` into Travis CI tests

# v0.7.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.7.0)

- merge [changes](https://github.com/idleberg/sublime-innosetup/releases/tag/vst2-7.2.0) from Sublime Text package to grammar

# v0.6.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.6.1)

- use local settings in build tasks

# v0.6.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.6.0)

- add command to create build task

# v0.5.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.5.1)

- fix: wait for document to be saved before compiling

# v0.5.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.5.0)

- add [Output Channel](https://code.visualstudio.com/Docs/extensionAPI/vscode-api#OutputChannel) support for build commands
- add new options `showNotifications` and `alwaysShowOutput`
- use `spawn` over `exec`

# v0.4.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.4.1)

- make depend on [`alefragnani.pascal`](https://marketplace.visualstudio.com/items?itemName=alefragnani.pascal)

# v0.4.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.4.0)

- add Inno Pascal language syntax
- add Inno Pascal language snippets
- modify scopes for Inno Setup language syntax
- update devDependencies

# v0.3.4 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.3.4)

- update `gulpfile.js`

# v0.3.3 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.3.3)

- add `LICENSE`

# v0.3.2 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.3.2)

- add description to install packaged extension (`.vsix`)

# v0.3.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.3.1)

- fix typo
- update dependencies

# v0.3.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.3.0)

- add build keybinding

# v0.2.3 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.2.3)

- improve warning message
- update description

# v0.2.2 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.2.2)

- fix bug caused by error message

# v0.2.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.2.1)

- add build system (that happened in the now deleted v0.2.0)
- remove stray code
- fix invalid JSON

# v0.1.2 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.1.2)

- fix `README.md`

# v0.1.1 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.1.1)

- fix `README.md`

# v0.1.0 [#](https://github.com/idleberg/vscode-innosetup/releases/tag/v0.1.0)

- first release

