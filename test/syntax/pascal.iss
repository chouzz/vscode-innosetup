; SYNTAX TEST "source.inno"

[Code]
;^^^^^ entity.name.section.inno
procedure TestProc();
begin
  MsgBox('hello', mbInformation, MB_OK);
; ^^^^^^ entity.name.function.pascal
;       ^ - entity.name.function.pascal invalid.deprecated.pascal
;                 ^^^^^^^^^^^^^ constant.language.pascal
;                                ^^^^^ constant.language.pascal
  MyCustomFunc(123);
; ^^^^^^^^^^^^ - entity.name.function.pascal invalid.deprecated.pascal
;             ^ - entity.name.function.pascal invalid.deprecated.pascal
  if (X = 1) then
;    ^ - entity.name.function.pascal invalid.deprecated.pascal
    LoadDLL('foo.dll', Err);
;   ^^^^^^^ invalid.deprecated.pascal
;          ^ - entity.name.function.pascal invalid.deprecated.pascal
  RegKeyExists(HKEY_AUTO_64, 'Software\Test');
; ^^^^^^^^^^^^ entity.name.function.pascal
;              ^^^^^^^^^^^^ constant.language.pascal
  RegKeyExists(HKCC32, 'Software\Test');
;              ^^^^^^ constant.language.pascal
end;
