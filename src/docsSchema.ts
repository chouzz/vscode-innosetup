export interface CompiledDocs {
    /** Lowercase constant key -> Markdown doc (e.g. "{app}", "{userdesktop}", "{autoappdata}", "{cm:}", "{%}") */
    constants: Record<string, string>;
    /** Lowercase section name -> (lowercase directive name -> Markdown doc), e.g. "setup", "langoptions" */
    directives: Record<string, Record<string, string>>;
    /** Lowercase section name -> (lowercase param name -> Markdown doc), e.g. "files", "run", "registry" */
    sectionParams: Record<string, Record<string, string>>;
    /** Lowercase common param name -> Markdown doc ("languages", "minversion", "onlybelowversion", "components", "tasks") */
    commonParams: Record<string, string>;
}
