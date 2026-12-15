# 初中考点复习 v0.1

静态网页原型，纯 HTML/CSS/JavaScript，无依赖和后端。

## 使用
直接打开 `docs/index.html`。部署到 GitHub Pages：Settings → Pages → Deploy from a branch → main → /docs → Save。

## 功能
按年级、学科筛选；考点练习；即时判分与解释；错题复习；浏览器本地累计答题次数及正确率。错题重新答对后移出待复习列表。

## 内容与限制
`docs/questions.js` 包含 7 道原创功能演示题，非全量题库、非中考真题；年级编排尚未对照教材。尚未接入第三方数据，不含学生信息。当前只支持单选题，尚无教师审校、账号同步、跨设备统计或真实掌握度测评。浏览器本地存储可能被清除。

候选数据：https://github.com/xiaoyang111222/cn-math-taxonomy/ （许可证及内容在正式导入前再次核验，保留来源并抽样复核）。
