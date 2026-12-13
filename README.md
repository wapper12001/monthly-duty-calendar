# 월간 근무표 캘린더

CU 점포 등에서 사용할 수 있는 간단한 월간 근무표 웹앱입니다.

## 기능

- 연도/월 선택하여 캘린더 보기
- 날짜 클릭 시 P1 ~ P4 근무자 입력 (예: 사랑방, IC, 소사 등)
- 데이터는 브라우저 localStorage에 자동 저장
- 인쇄 / PDF 저장 지원
- 주말 색상 구분

## 사용 방법

1. 아래 링크에서 바로 사용하거나, 이 저장소를 clone하여 로컬에서 여세요.
2. 원하는 연도와 월을 선택합니다.
3. 캘린더의 날짜를 클릭하여 근무자를 입력합니다.
4. 입력한 내용은 자동으로 저장되며, 새로고침해도 유지됩니다.
5. 인쇄 버튼을 눌러 출력하거나 PDF로 저장할 수 있습니다.

## 배포

GitHub Pages를 활성화하면 아래 주소에서 바로 사용할 수 있습니다:

https://wapper12001.github.io/monthly-duty-calendar/

(Settings → Pages → Branch: main → / (root) 로 설정)

## 기술

- 순수 HTML + Tailwind CSS + Vanilla JavaScript
- 서버 없이 동작 (Static)
- 데이터는 사용자 브라우저에만 저장됩니다.
