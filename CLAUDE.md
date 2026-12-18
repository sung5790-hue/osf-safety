# 작업 규칙

## 파일 전달 (사용자 요청, 반드시 지킬 것)
- 패키지가 여러 개면 한 답변에 한꺼번에 보내기 (SendUserFile 한 번에 files 여러 개, display "render"). 하나씩 따로 주지 않기 (2026-12-17 사용자 요청)
- 패키지는 HTML 「복사 페이지」로 전달 (2026-12-18 사용자 요청. .txt 는 앱에서 바로 안 열리고 다운로드로 바뀌어 금지)
  - 파일 이름 예 : push1218se_Push.html. SendUserFile display "render" (바로 열림)
  - 페이지 구성 : 맨 위 고정 줄에 제목 (예 「Push se (Push.gs 전체)」), 큰 「전체 복사」 버튼, 붙여 넣을 곳 + 배포 경로 한 줄 (Apps Script ○○ 전체 지우고 붙여 넣기 → 배포 관리 → 연필 → 「새 버전」 → 배포)
  - 코드는 <textarea readonly> 안에 HTML 이스케이프 (&, <, >) 해서 그대로. 버튼 : navigator.clipboard.writeText, 안 되면 전체 선택 + execCommand('copy'), 그래도 안 되면 「전체 선택됨, Ctrl+C」
  - 보내기 전 확인 : 브라우저로 열어 textarea 값이 원본 코드와 글자 하나까지 같은지, 360px 가로 넘침 없는지
  - 패키지가 여러 개면 복사 페이지 여러 개를 SendUserFile 한 번에
