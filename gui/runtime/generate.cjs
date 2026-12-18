const fs = require("node:fs")
const path = require("node:path")
const ts = require("typescript")

const runtimeRoot = __dirname
const projectRoot = path.resolve(runtimeRoot, "../..")
const modules = [
  ["scheduled-prompts/main.ts", "scheduled-prompts/main.js"],
  ["scheduled-prompts/core.ts", "scheduled-prompts/core.js"],
  ["scheduled-prompts/types.ts", "scheduled-prompts/types.js"],
  ["reusable-prompts/core.ts", "reusable-prompts/core.js"],
  ["provider-usage/rpc.ts", "provider-usage/rpc.js"],
]
const platformEntrypoints = new Set([
  "loadScheduledPromptLibrary",
  "safePromptLibraryError",
  "scheduledPromptsMain",
])

for (const [sourceRelativePath, outputRelativePath] of modules) {
  const sourcePath = path.join(projectRoot, "src", sourceRelativePath)
  const sourceText = fs.readFileSync(sourcePath, "utf8")
  let inputText = sourceText

  if (sourceRelativePath === "scheduled-prompts/main.ts") {
    const sourceFile = ts.createSourceFile(
      sourcePath,
      sourceText,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    )
    const retained = sourceFile.statements.filter((statement) =>
      !ts.isFunctionDeclaration(statement) ||
      !statement.name ||
      !platformEntrypoints.has(statement.name.text))
    inputText = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed }).printFile(
      ts.factory.updateSourceFile(sourceFile, retained),
    )
  }

  const result = ts.transpileModule(inputText, {
    fileName: sourcePath,
    reportDiagnostics: true,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  })
  const errors = (result.diagnostics ?? []).filter(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  )
  if (errors.length > 0) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext(errors, {
      getCurrentDirectory: () => projectRoot,
      getCanonicalFileName: (fileName) => fileName,
      getNewLine: () => "\n",
    }))
  }

  const outputPath = path.join(runtimeRoot, outputRelativePath)
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, result.outputText)
  process.stdout.write(`${sourceRelativePath} -> ${outputRelativePath}\n`)
}
