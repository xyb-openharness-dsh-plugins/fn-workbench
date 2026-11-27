/**
 * 身份常量：插件 id、API 前缀、数据根目录名、UI 入口（发热性中性粒细胞减少 FN · 小粒护宝 FnPal · CX-006）。
 * `PLUGIN_ID` 必须与 cordis.patch.yml 的 insert id 一致（fn-main）。
 * `API_PREFIX` 必须为包名 slug（fn-workbench）子串，保证路由同源不碰撞。
 */
export const PLUGIN_ID = 'fn-main'
export const PACKAGE_NAME = '@xyb-community/fn-workbench'
export const API_PREFIX = 'fn'
export const HOME_DIR = 'fn'
export const DB_FILE = 'fn_workbench.sqlite'
export const UI_ENTRY = 'index.html'
export const DEV_PORT = 7876
