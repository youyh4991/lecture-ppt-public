# 바깥에서 가져온 부품

| 폴더 | 무엇 | 판 | 이용 허락 |
|---|---|---|---|
| `rhwp/` | 한글 hwp · hwpx 를 쪽 그대로 그림 (npm `@rhwp/core`) | 0.8.7 | MIT |
| `pdfjs/` | PDF 를 그림 (npm `pdfjs-dist`, legacy 판. 글자표는 한국어만) | 6.5.438 | Apache-2.0 |
| `docx/` | 워드 docx 를 그림 (npm `docx-preview`, `jszip`) | 0.4.1, 3.10.2 | Apache-2.0, MIT |
| `mediabunny.min.js` | 찍은 화면을 MP4 로 묶음 (npm `mediabunny`). [내보내기] 의 동영상 · PowerPoint 영상 효과(`app/rec.js`) | 1.66.8 | MPL-2.0 (`mediabunny-LICENSE.txt`) |

`mediabunny` 를 뺀 나머지는 모두 Fire box 미리보기(`app/box-view.js`, `app/box-doc.js`)가 누를 때만 받음. 파일은 고치지 않고 그대로 둠(`pdf.min.mjs` 의 이름만 `.js` 로).
