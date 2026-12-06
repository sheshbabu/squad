export default [
    {
        files: ["index.jsx", "commons/**/*.{js,jsx}", "features/**/*.{js,jsx}"],
        ignores: ["**/*.test.js"],
        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            parserOptions: { ecmaFeatures: { jsx: true } }
        },
        rules: {
            "func-style": ["error", "declaration"],
            "no-restricted-syntax": ["error",
                {
                    selector: ":matches(JSXElement, JSXFragment) > JSXExpressionContainer > ConditionalExpression",
                    message: "Build conditional content with if/else before the return, not a ternary inside JSX. Ternaries are fine for className and style."
                },
                {
                    selector: "JSXAttribute[name.name!=/^(className|style)$/] > JSXExpressionContainer > ConditionalExpression",
                    message: "Ternaries in JSX attributes are only for className and style. Work the value out before the return."
                },
                {
                    selector: ":matches(JSXElement, JSXFragment) > JSXExpressionContainer > LogicalExpression[operator='&&']",
                    message: "Build conditional content with if/else before the return, not && inside JSX."
                },
                {
                    selector: ":matches(JSXElement, JSXFragment) > JSXExpressionContainer > CallExpression[callee.property.name='map']",
                    message: "Build the list in a variable before the return, not with .map() inside JSX."
                },
                {
                    selector: "BinaryExpression[operator=/^[!=]==?$/][right.type='Literal'][right.raw=/^(true|false)$/]",
                    message: "Test booleans directly, like if (isOpen) or if (!isOpen), not with === true or === false."
                }
            ],
            "no-restricted-globals": ["error",
                { name: "fetch", message: "Call the API through a named method in commons/http/ApiClient.js." },
                { name: "EventSource", message: "features/threads/useThreadStream.js owns the thread's EventSource." }
            ]
        }
    },
    {
        files: ["commons/http/ApiClient.js", "features/threads/useThreadStream.js"],
        rules: { "no-restricted-globals": "off" }
    }
];
