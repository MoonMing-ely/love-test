# 答题页字体子集

题干使用 `LoveTestQuizSans-Regular.woff2`，由 Noto Sans CJK SC Regular 2.004 裁剪而成。子集仅覆盖 `data/questions.json` 中有效题目的题干字符，缺字时由全站字体栈补齐。

源字体及授权见 [Noto Sans CJK 2.004](https://github.com/notofonts/noto-cjk/releases/tag/Sans2.004) 和随附的 [SIL Open Font License](OFL.txt)。完整原字体从系统安装目录或官方发行包读取，发布目录只存放生成的子集。

题干改动后，先更新运行题库，再在项目根目录重新生成子集。以下命令适用于 Arch 的 `noto-fonts-cjk`，使用独立的 SC Regular OTF 时可直接传入该文件并省略 `--font-number`。

```sh
uv run --no-project --with 'fonttools[woff]==4.62.1' --with 'brotli==1.2.0' \
  scripts/build-quiz-font.py /usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc --font-number 2
```

子集内容有变动时，同步更新 `css/content.css` 中的字体 URL 版本和各页面的 `content.css` 版本。
