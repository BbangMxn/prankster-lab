// Font candidates for the type lab. css = stylesheet URL (null = installed system fonts, no download).
// Checked 2026-12-17: every URL answered 200.
window.LAB_FONTS = {
  ko: {
    wanted: { label: 'Wanted Sans (지금)', family: '"Wanted Sans Variable"', css: 'https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.3/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css' },
    pretendard: { label: 'Pretendard', family: '"Pretendard Variable"', css: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css' },
    suit: { label: 'SUIT (한 파일 610KB)', family: '"SUIT Variable"', css: 'https://cdn.jsdelivr.net/gh/sun-typeface/SUIT@2/fonts/variable/woff2/SUIT-Variable.css' },
    notokr: { label: 'Noto Sans KR', family: '"Noto Sans KR"', css: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@100..900&display=swap' },
    plexkr: { label: 'IBM Plex Sans KR', family: '"IBM Plex Sans KR"', css: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap' },
    system: { label: '시스템 글꼴 (0KB)', family: '-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", system-ui', css: null },
  },
  ja: {
    plexjp: { label: 'IBM Plex Sans JP (지금)', family: '"IBM Plex Sans JP"', css: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@400;600;700&display=swap' },
    pretendardjp: { label: 'Pretendard JP', family: '"Pretendard JP Variable"', css: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-jp-dynamic-subset.min.css' },
    notojp: { label: 'Noto Sans JP', family: '"Noto Sans JP"', css: 'https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@100..900&display=swap' },
    lineseed: { label: 'LINE Seed JP', family: '"LINE Seed JP"', css: 'https://fonts.googleapis.com/css2?family=LINE+Seed+JP:wght@400;700;800&display=swap' },
    zenkaku: { label: 'Zen Kaku Gothic New', family: '"Zen Kaku Gothic New"', css: 'https://fonts.googleapis.com/css2?family=Zen+Kaku+Gothic+New:wght@400;500;700&display=swap' },
    mplus: { label: 'M PLUS 1', family: '"M PLUS 1"', css: 'https://fonts.googleapis.com/css2?family=M+PLUS+1:wght@100..900&display=swap' },
    systemja: { label: '시스템 글꼴 (0KB)', family: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", Meiryo, "Noto Sans JP"', css: null },
  },
  // mode: mix = one stack for all text, as the current web does; lang = each language's text uses only its own font;
// latin = lang, but Latin letters and digits in Japanese text use the brand (Korean/English) font.
  presets: {
    now: { label: '지금 웹 (Wanted + Plex JP, 섞음)', ko: 'wanted', ja: 'plexjp', mode: 'mix' },
    nowlang: { label: '지금 글꼴 + 언어별 분리', ko: 'wanted', ja: 'plexjp', mode: 'lang' },
    wantedpjp: { label: 'Wanted + Pretendard JP', ko: 'wanted', ja: 'pretendardjp', mode: 'lang' },
    pretendard: { label: 'Pretendard 한 가족', ko: 'pretendard', ja: 'pretendardjp', mode: 'lang' },
    noto: { label: 'Noto 한 가족', ko: 'notokr', ja: 'notojp', mode: 'lang' },
    plex: { label: 'IBM Plex 한 가족', ko: 'plexkr', ja: 'plexjp', mode: 'lang' },
    lineseed: { label: 'Pretendard + LINE Seed JP', ko: 'pretendard', ja: 'lineseed', mode: 'lang' },
    system: { label: '시스템 글꼴만 (0KB)', ko: 'system', ja: 'systemja', mode: 'lang' },
    wantedsysja: { label: 'Wanted + 일본어 시스템 글꼴, 영문 브랜드', ko: 'wanted', ja: 'systemja', mode: 'latin' },
    pretsysja: { label: 'Pretendard + 일본어 시스템 글꼴, 영문 브랜드', ko: 'pretendard', ja: 'systemja', mode: 'latin' },
    wantedpjplatin: { label: 'Wanted + Pretendard JP, 영문 브랜드', ko: 'wanted', ja: 'pretendardjp', mode: 'latin' },
  },
};
