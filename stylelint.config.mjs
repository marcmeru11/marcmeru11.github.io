export default {
    extends: ['stylelint-config-standard'],
    rules: {
        // Keep the standard rules while allowing legacy vendor prefixes and
        // existing naming conventions in the current stylesheet.
        'custom-property-pattern': null,
        'selector-class-pattern': null,
        'selector-id-pattern': null,
        'property-no-vendor-prefix': null,
        'value-no-vendor-prefix': null,
        'font-family-name-quotes': null,
        'color-function-notation': null,
        'alpha-value-notation': null,
        'media-feature-range-notation': null,
        'no-descending-specificity': null,
        'declaration-block-no-redundant-longhand-properties': null
    }
};
