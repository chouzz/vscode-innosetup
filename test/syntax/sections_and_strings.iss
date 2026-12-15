; SYNTAX TEST "source.inno"

  [Setup]
; ^^^^^^^ entity.name.section.inno
AppName=My Program
;^^^^^^ keyword.inno
;      ^ keyword.operator.comparison.inno
en.DialogFontName=Tahoma
;^^^^^^^^^^^^^^^^ keyword.inno
;                ^ keyword.operator.comparison.inno

  [Files]
; ^^^^^^^ entity.name.section.inno
Source: "app.exe"; DestDir: "{app}\{userdesktop}\{commonpf64}\{autofonts}"; Flags: ignoreversion
;^^^^^ keyword.other.inno
;       ^^^^^^^^^ string.quoted.double.inno
;                  ^^^^^^^ keyword.other.inno
;                           ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ string.quoted.double.inno
;                            ^^^^^ constant.other.inno
;                                  ^^^^^^^^^^^^^ constant.other.inno
;                                                ^^^^^^^^^^^^ constant.other.inno
;                                                             ^^^^^^^^^^^ constant.other.inno
;                                                                           ^^^^^ keyword.other.inno

Source: "quote ""inside"" string"; DestDir: "{#MyVar}"; Flags: external
;       ^^^^^^^^^^^^^^^^^^^^^^^^^ string.quoted.double.inno
;              ^^ constant.character.escape.inno
;                      ^^ constant.character.escape.inno
;                                           ^^^^^^^^^^ string.quoted.double.inno
;                                            ^^ keyword.other.inno
;                                                   ^ keyword.other.inno

Source: "unclosed string on this line
;       ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^ string.quoted.double.inno
DestDir: "{app}"
;^^^^^^ keyword.other.inno - string.quoted.double.inno

  [Code]
; ^^^^^^ entity.name.section.inno
procedure Init();
begin
  MsgBox('ok', mbInformation, MB_OK);
; ^^^^^^ entity.name.function.pascal
end;

  [Files]
; ^^^^^^^ entity.name.section.inno
Source: "after_code.exe"; DestDir: "{app}"
;^^^^^ keyword.other.inno - source.pascal.embedded.inno
