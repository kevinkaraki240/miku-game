import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = defineConfig([
  ...nextVitals,
  {
    rules: {
      // Các component tải dữ liệu khi mở trang (fetch trong useEffect) là mẫu hợp lệ.
      // Giữ ở mức cảnh báo thay vì lỗi; sẽ chuyển dần sang Server Components / SWR.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;