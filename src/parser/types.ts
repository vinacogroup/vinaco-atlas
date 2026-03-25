export interface Symbol {
  id: string;
  type:
    | "Function"
    | "Class"
    | "Module"
    | "Interface"
    | "Variable"
    | "TypeAlias"
    | "Enum";
  name: string;
  filePath: string;
  lineStart: number;
  lineEnd: number;
  signature?: string;
  params?: string[];
  returnType?: string;
  extends?: string[];
  implements?: string[];
}

export interface ImportStatement {
  source: string;
  specifiers: string[];
  filePath: string;
  line: number;
}

export interface ExportStatement {
  name: string;
  type: "named" | "default";
  filePath: string;
  line: number;
}

export interface ParsedFile {
  filePath: string;
  symbols: Symbol[];
  imports: ImportStatement[];
  exports: ExportStatement[];
}
