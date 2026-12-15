; SYNTAX TEST "source.inno"

; Standard semicolon comment at start of line
; <--- comment.line.semicolon.inno

  ; Indented semicolon comment
; ^ punctuation.definition.comment.inno
;   ^^^^^^^^^^^^^^^^^^^^^^^^^^ comment.line.semicolon.inno

// Preprocessor double-slash comment at start of line
; <--- comment.line.double-slash.inno
;^ punctuation.definition.comment.inno

  // Indented double-slash comment with = "str" {app} 123
; ^^ punctuation.definition.comment.inno
;    ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ comment.line.double-slash.inno

// Line-spanning double-slash comment \
  continues on the next line
; ^^^^^^^^^^^^^^^^^^^^^^^^^^ comment.line.double-slash.inno
AppName=NormalLineAfterLineSpanningComment
;^^^^^^ keyword.inno
;      ^ keyword.operator.comparison.inno
;       ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ - comment.line.double-slash.inno

#emit Var1 /* this is a comment */ + Var2 /* this is also a comment */
;^^^^ keyword.other.inno
;          ^^^^^^^^^^^^^^^^^^^^^^^ comment.block.inno
;                                    ^^^^ - comment.block.inno
;                                           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^ comment.block.inno

#emit Var1 + Var2 ; this is a comment
;^^^^ keyword.other.inno
;                 ^^^^^^^^^^^^^^^^^^^ comment.line.semicolon.inno

#emit Var1 + Var2 ; this is \
  still a comment
; ^^^^^^^^^^^^^^^ comment.line.semicolon.inno
AppVersion=1.0
;^^^^^^^^^ keyword.inno
;         ^ keyword.operator.comparison.inno
;          ^^^ constant.numeric.inno - comment.line.semicolon.inno

#emit Var1 /* multi-line block \
  comment */ + Var2
; ^^^^^^^^^^ comment.block.inno
;            ^^^^^^ - comment.block.inno

#emit Var1 /* unclosed block comment without line continuation
AppId=MustNotBeSwallowedByComment
;^^^^ keyword.inno - comment.block.inno

#define Dir = "C:\App\ /* not comment */ ; not comment" ; real comment
;^^^^^^ keyword.other.inno
;           ^ keyword.operator.comparison.inno
;             ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ string.quoted.double.inno
;                      ^^^^^^^^^^^^^^^^^ - comment.block.inno
;                                        ^^^^^^^^^^^^^ - comment.line.semicolon.inno
;                                                         ^^^^^^^^^^^^^^ comment.line.semicolon.inno

#define Single = 'a /* not comment */ ; not comment' ; real comment
;                ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ string.quoted.single.inno
;                   ^^^^^^^^^^^^^^^^^ - comment.block.inno
;                                     ^^^^^^^^^^^^^ - comment.line.semicolon.inno
;                                                    ^^^^^^^^^^^^^^ comment.line.semicolon.inno

# define Flag = 123 ; spaced hash directive
; ^^^^^^ keyword.other.inno
;             ^ keyword.operator.comparison.inno
;               ^^^ constant.numeric.inno
;                   ^^^^^^^^^^^^^^^^^^^^^^^ comment.line.semicolon.inno

[Setup]
AppName={#MyApp /* inline comment */}
;       ^^ keyword.other.inno
;               ^^^^^^^^^^^^^^^^^^ comment.block.inno
;                                   ^ keyword.other.inno
AppPublisherURL=https://example.com
;               ^^^^^^^^^^^^^^^^^^^ - comment.line.double-slash.inno
;                     ^^^^^^^^^^^^^ - comment.line.double-slash.inno
SomeText=keep /* literal */ outside preprocessor
;             ^^^^^^^^^^^^^ - comment.block.inno

[Files]
Source: "app.exe"; DestDir: "{#DestDir /* inline comment */}"; Flags: ignoreversion
;                ^ - comment.line.semicolon.inno
;                            ^^ keyword.other.inno
;                                      ^^^^^^^^^^^^^^^^^^ comment.block.inno
;                                                          ^ keyword.other.inno
;                                                            ^ - comment.line.semicolon.inno
