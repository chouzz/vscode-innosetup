export interface SupplementalDocs {
    constants: Record<string, string>;
    setupDirectives: Record<string, string>;
    commonParams: Record<string, string>;
}

export const SUPPLEMENTAL_DOCS: SupplementalDocs = {
    constants: {
        '{fonts}': [
            '`{fonts}`',
            '',
            'Legacy alias for `{commonfonts}` (the system Fonts folder). In Inno Setup 6+, prefer `{autofonts}` for administrative and non-administrative install mode compatibility.',
        ].join('\n'),
        '{pf}': [
            '`{pf}`',
            '',
            'Legacy alias for `{commonpf}` (the Program Files directory). In Inno Setup 6+, prefer `{autopf}` for administrative and non-administrative install mode compatibility.',
        ].join('\n'),
        '{pf32}': [
            '`{pf32}`',
            '',
            'Legacy alias for `{commonpf32}` (the 32-bit Program Files directory). In Inno Setup 6+, prefer `{autopf32}`.',
        ].join('\n'),
        '{pf64}': [
            '`{pf64}`',
            '',
            'Legacy alias for `{commonpf64}` (the 64-bit Program Files directory). In Inno Setup 6+, prefer `{autopf64}`.',
        ].join('\n'),
        '{sendto}': [
            '`{sendto}`',
            '',
            'Legacy alias for `{usersendto}` (the current user\'s Send To folder).',
        ].join('\n'),
    },
    setupDirectives: {
        showundisplayablelanguages: [
            '**`ShowUndisplayableLanguages`** (`[Setup]` directive)',
            '',
            '- **Valid values:** `yes` or `no`',
            '- **Default:** `no`',
            '',
            'Legacy directive (ignored by Unicode Inno Setup) that controlled whether the *Select Language* dialog listed languages whose code page could not be displayed on the current non-Unicode system.',
        ].join('\n'),
        wizardbackcolor: [
            '**`WizardBackColor`** (`[Setup]` directive)',
            '',
            'Sets the background color of wizard pages (accepts standard color names such as `clWindow` or custom `$BBGGRR` hex values) when customizing wizard appearance.',
        ].join('\n'),
        wizardbackimagefile: [
            '**`WizardBackImageFile`** (`[Setup]` directive)',
            '',
            'Specifies one or more background image files (`.bmp` or `.png`, including transparency support) to display across wizard pages in Inno Setup 6.7+.',
        ].join('\n'),
        wizardbackimagefiledynamicdark: [
            '**`WizardBackImageFileDynamicDark`** (`[Setup]` directive)',
            '',
            'Overrides `WizardBackImageFile` when `WizardStyle` is set to `modern dynamic` and Windows is using dark mode.',
        ].join('\n'),
        wizardbackimageopacity: [
            '**`WizardBackImageOpacity`** (`[Setup]` directive)',
            '',
            '- **Valid values:** `0` to `255`',
            '',
            'Controls the opacity level of the background image specified by `WizardBackImageFile`.',
        ].join('\n'),
        wizardimagebackcolordynamicdark: [
            '**`WizardImageBackColorDynamicDark`** (`[Setup]` directive)',
            '',
            'Overrides `WizardImageBackColor` when `WizardStyle` is set to `modern dynamic` and Windows is using dark mode.',
        ].join('\n'),
        wizardimagefiledynamicdark: [
            '**`WizardImageFileDynamicDark`** (`[Setup]` directive)',
            '',
            'Overrides `WizardImageFile` when `WizardStyle` is set to `modern dynamic` and Windows is using dark mode.',
        ].join('\n'),
        wizardimageopacity: [
            '**`WizardImageOpacity`** (`[Setup]` directive)',
            '',
            '- **Valid values:** `0` to `255`',
            '',
            'Controls the opacity level of the wizard image specified by `WizardImageFile`.',
        ].join('\n'),
        wizardsmallimagefiledynamicdark: [
            '**`WizardSmallImageFileDynamicDark`** (`[Setup]` directive)',
            '',
            'Overrides `WizardSmallImageFile` when `WizardStyle` is set to `modern dynamic` and Windows is using dark mode.',
        ].join('\n'),
    },
    commonParams: {
        afterinstall: [
            '**`AfterInstall`**',
            '',
            'Specifies the name of a `[Code]` Pascal Scripting procedure (or support function without a return value) to invoke once immediately after the entry is successfully installed or processed.',
            '',
            'Not called if the entry is skipped due to `Check`, `Components`, or `Tasks`.',
        ].join('\n'),
        beforeinstall: [
            '**`BeforeInstall`**',
            '',
            'Specifies the name of a `[Code]` Pascal Scripting procedure (or support function without a return value) to invoke immediately before the entry is processed or installed.',
            '',
            'Not called if the entry is skipped due to `Check`, `Components`, or `Tasks`.',
        ].join('\n'),
        check: [
            '**`Check`**',
            '',
            'Specifies a boolean `[Code]` Pascal Scripting function or boolean expression evaluated before processing the entry. If it evaluates to `False`, the entry is skipped.',
        ].join('\n'),
    },
};
