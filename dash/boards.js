/* 대시보드 목록. 첫 화면의 「대시보드」 단추와 dashboard.html 이 읽는다. 둘째 대시보드를 넣으면 화면 위에 고르는 단추가 저절로 생긴다.
   새 대시보드 더하기: 1) dash/ 에 자료 파일을 만들고 RyuDash.data('<id>', {…}) 로 적는다  2) 아래에 한 줄 더한다  3) sw.js 의 CORE 에 파일을 적는다
   type 은 그리는 모양: yearly = 연도별 실적(전국 · 인천). 다른 모양이 필요하면 app/dashboard.js 의 TYPES 에 더한다.
   이미 따로 만든 화면을 붙일 때는 { id: '…', name: '…', href: '폴더/화면.html' } 한 줄이면 된다(그 화면에는 돌아오는 단추를 스스로 두어야 함). */
window.RYU_BOARDS = [
  { id: 'fire-ems', name: '화재·구조·구급 실적', type: 'yearly', file: 'dash/fire-ems.js' }
];
