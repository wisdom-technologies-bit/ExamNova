import nextVitals from "eslint-config-next/core-web-vitals"
import nextTypescript from "eslint-config-next/typescript"

export default [
  { ignores: [".next/**", "out/**", "build/**", "next-env.d.ts"] },
  ...nextVitals,
  ...nextTypescript,
]
